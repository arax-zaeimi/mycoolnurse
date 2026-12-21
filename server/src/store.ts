// Storage: one DynamoDB table in AWS, or memory for local development and tests.
// Table layout (pk / sk):
//   CONFIG / SETTINGS                 engine choice, limits, prices
//   USER#<sub> / PROGRESS             a signed-in nurse's saved game
//   CONTENT / <id>                    admin-added lessons and units
//   MED / <id>                        a Med Squad card made or changed by the admin or the AI (meds.ts)
//   USAGE#<yyyy-mm-dd> / <prov>#<model>   tokens and questions per day per model
//   RL#<key> / <window>               rate-limit counters (expire through TTL)
//   SIM#<id> / S                      a simulated case in progress (expires through TTL)
// and, through the generic item and counter calls below (see each module for its keys):
//   LOG#<yyyy-mm-dd> / <iso>#<rand>   the app's log: errors, AI calls, moderation, admin actions (obs.ts)
//   METRIC#<yyyy-mm-dd> / <hh>#<route>   requests, errors and time per route per hour (obs.ts)
//   SPEND#<yyyy-mm-dd | yyyy-mm> / <feature | u:who>   AI spend in micro-dollars (budget.ts)
//   ROOM#<id> / S | E#<seq> | C#<conn>   a co-op shift: state, events, live connections (rooms.ts)
//   MOD#<sub> / S                      a nurse's moderation record: strikes, mutes, bans (moderation.ts)
//   FLAG / <iso>#<id>                  content a nurse reported as wrong (flags.ts)
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { Settings } from './settings.js';

export interface Progress { save: Record<string, unknown>; updatedAt: string }
export interface ContentItem {
  id: string; kind: 'lesson' | 'track'; trackId?: string; published: boolean;
  data: Record<string, unknown>; updatedAt: string; updatedBy: string;
}
export interface UsageRow { date: string; provider: string; model: string; questions: number; input: number; output: number }

export interface Item<T> { sk: string; data: T }
export interface QueryOpts { prefix?: string; limit?: number; desc?: boolean; after?: string }
export type Counters = { sk: string } & Record<string, number>;

export interface Store {
  getSettings(): Promise<Settings | null>;
  putSettings(s: Settings): Promise<void>;
  getProgress(sub: string): Promise<Progress | null>;
  putProgress(sub: string, p: Progress): Promise<void>;
  deleteProgress(sub: string): Promise<void>;
  listContent(): Promise<ContentItem[]>;
  putContent(c: ContentItem): Promise<void>;
  deleteContent(id: string): Promise<void>;
  /** Adds one to a counter that expires after ttlSec, and returns the new count. */
  hit(key: string, ttlSec: number): Promise<number>;
  addUsage(date: string, provider: string, model: string, input: number, output: number): Promise<void>;
  usage(dates: string[]): Promise<UsageRow[]>;
  /** A simulated case, kept for ttlSec after its last change. */
  getSim<T>(id: string): Promise<T | null>;
  putSim(id: string, data: unknown, ttlSec: number): Promise<void>;

  // ── Generic items and counters, for the newer modules ──
  getItem<T>(pk: string, sk: string): Promise<T | null>;
  /** ttlSec: the item expires on its own after this long. */
  putItem(pk: string, sk: string, data: unknown, ttlSec?: number): Promise<void>;
  /**
   * Writes only if the stored item's data.v is still `v` (0: only if there is none), so two
   * writers can't overwrite each other. Returns false when someone else wrote first.
   */
  putItemIf(pk: string, sk: string, data: { v: number }, v: number, ttlSec?: number): Promise<boolean>;
  delItem(pk: string, sk: string): Promise<void>;
  /** Items under pk, by sort key (optionally only those starting with prefix, or after a key). */
  query<T>(pk: string, o?: QueryOpts): Promise<Item<T>[]>;
  /** Adds to named counters on one row and returns their new values. */
  bump(pk: string, sk: string, add: Record<string, number>, ttlSec?: number): Promise<Record<string, number>>;
  /** Every counter row under pk. */
  counters(pk: string): Promise<Counters[]>;
}

export class MemoryStore implements Store {
  private m = new Map<string, unknown>();
  private hits = new Map<string, { n: number; exp: number }>();
  async getSettings() { return (this.m.get('settings') as Settings) ?? null; }
  async putSettings(s: Settings) { this.m.set('settings', s); }
  async getProgress(sub: string) { return (this.m.get('p:' + sub) as Progress) ?? null; }
  async putProgress(sub: string, p: Progress) { this.m.set('p:' + sub, p); }
  async deleteProgress(sub: string) { this.m.delete('p:' + sub); }
  async listContent() { return [...this.m.entries()].filter(([k]) => k.startsWith('c:')).map(([, v]) => v as ContentItem); }
  async putContent(c: ContentItem) { this.m.set('c:' + c.id, c); }
  async deleteContent(id: string) { this.m.delete('c:' + id); }
  async hit(key: string, ttlSec: number) {
    const now = Date.now(), c = this.hits.get(key);
    const next = c && c.exp > now ? { n: c.n + 1, exp: c.exp } : { n: 1, exp: now + ttlSec * 1000 };
    this.hits.set(key, next);
    return next.n;
  }
  async addUsage(date: string, provider: string, model: string, input: number, output: number) {
    const k = `u:${date}:${provider}#${model}`;
    const r = (this.m.get(k) as UsageRow) || { date, provider, model, questions: 0, input: 0, output: 0 };
    this.m.set(k, { ...r, questions: r.questions + 1, input: r.input + input, output: r.output + output });
  }
  async getSim<T>(id: string) {
    const v = this.m.get('sim:' + id) as { exp: number; data: T } | undefined;
    return v && v.exp > Date.now() ? structuredClone(v.data) : null;
  }
  async putSim(id: string, data: unknown, ttlSec: number) { this.m.set('sim:' + id, { exp: Date.now() + ttlSec * 1000, data: structuredClone(data) }); }
  async usage(dates: string[]) {
    return [...this.m.entries()].filter(([k]) => dates.some((d) => k.startsWith(`u:${d}:`))).map(([, v]) => v as UsageRow);
  }

  // Generic items: one sorted map per pk.
  private g = new Map<string, Map<string, { data: unknown; exp: number }>>();
  private live(pk: string) {
    const now = Date.now(), m = this.g.get(pk);
    if (!m) return new Map<string, { data: unknown; exp: number }>();
    for (const [k, v] of m) if (v.exp && v.exp < now) m.delete(k);
    return m;
  }
  private part(pk: string) { let m = this.g.get(pk); if (!m) this.g.set(pk, (m = new Map())); return m; }
  async getItem<T>(pk: string, sk: string) { const v = this.live(pk).get(sk); return v ? (structuredClone(v.data) as T) : null; }
  async putItem(pk: string, sk: string, data: unknown, ttlSec?: number) { this.part(pk).set(sk, { data: structuredClone(data), exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }); }
  async putItemIf(pk: string, sk: string, data: { v: number }, v: number, ttlSec?: number) {
    const cur = this.live(pk).get(sk)?.data as { v?: number } | undefined;
    if (v === 0 ? !!cur : (cur?.v ?? -1) !== v) return false;
    await this.putItem(pk, sk, data, ttlSec);
    return true;
  }
  async delItem(pk: string, sk: string) { this.g.get(pk)?.delete(sk); }
  async query<T>(pk: string, o: QueryOpts = {}) {
    let rows = [...this.live(pk).entries()].filter(([k, v]) => (!o.prefix || k.startsWith(o.prefix)) && v.data !== undefined);
    rows.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    if (o.desc) rows.reverse();
    if (o.after) rows = rows.filter(([k]) => (o.desc ? k < o.after! : k > o.after!));
    return rows.slice(0, o.limit || 1000).map(([sk, v]) => ({ sk, data: structuredClone(v.data) as T }));
  }
  private ctr = new Map<string, Map<string, { n: Record<string, number>; exp: number }>>();
  async bump(pk: string, sk: string, add: Record<string, number>, ttlSec?: number) {
    let m = this.ctr.get(pk);
    if (!m) this.ctr.set(pk, (m = new Map()));
    const now = Date.now();
    let row = m.get(sk);
    if (!row || (row.exp && row.exp < now)) m.set(sk, (row = { n: {}, exp: ttlSec ? now + ttlSec * 1000 : 0 }));
    for (const [k, v] of Object.entries(add)) row.n[k] = (row.n[k] || 0) + v;
    return { ...row.n };
  }
  async counters(pk: string) {
    const now = Date.now();
    return [...(this.ctr.get(pk) || new Map()).entries()].filter(([, r]) => !r.exp || r.exp > now).map(([sk, r]) => ({ ...r.n, sk }) as Counters);
  }
}

export class DynamoStore implements Store {
  private db: DynamoDBDocumentClient;
  constructor(private table: string) {
    this.db = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
  }
  private async get<T>(pk: string, sk: string): Promise<T | null> {
    const r = await this.db.send(new GetCommand({ TableName: this.table, Key: { pk, sk } }));
    return (r.Item?.data as T) ?? null;
  }
  private async put(pk: string, sk: string, data: unknown) {
    await this.db.send(new PutCommand({ TableName: this.table, Item: { pk, sk, data } }));
  }
  getSettings() { return this.get<Settings>('CONFIG', 'SETTINGS'); }
  putSettings(s: Settings) { return this.put('CONFIG', 'SETTINGS', s); }
  getProgress(sub: string) { return this.get<Progress>('USER#' + sub, 'PROGRESS'); }
  putProgress(sub: string, p: Progress) { return this.put('USER#' + sub, 'PROGRESS', p); }
  async deleteProgress(sub: string) { await this.db.send(new DeleteCommand({ TableName: this.table, Key: { pk: 'USER#' + sub, sk: 'PROGRESS' } })); }
  async listContent() {
    const out: ContentItem[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const r = await this.db.send(new QueryCommand({ TableName: this.table, KeyConditionExpression: 'pk = :p', ExpressionAttributeValues: { ':p': 'CONTENT' }, ExclusiveStartKey: start }));
      for (const i of r.Items || []) out.push(i.data as ContentItem);
      start = r.LastEvaluatedKey;
    } while (start);
    return out;
  }
  putContent(c: ContentItem) { return this.put('CONTENT', c.id, c); }
  async deleteContent(id: string) { await this.db.send(new DeleteCommand({ TableName: this.table, Key: { pk: 'CONTENT', sk: id } })); }
  async hit(key: string, ttlSec: number) {
    const r = await this.db.send(new UpdateCommand({
      TableName: this.table, Key: { pk: 'RL#' + key, sk: 'N' },
      UpdateExpression: 'ADD n :one SET #ttl = if_not_exists(#ttl, :exp)',
      ExpressionAttributeNames: { '#ttl': 'ttl' },
      ExpressionAttributeValues: { ':one': 1, ':exp': Math.floor(Date.now() / 1000) + ttlSec },
      ReturnValues: 'UPDATED_NEW',
    }));
    return Number(r.Attributes?.n ?? 1);
  }
  async addUsage(date: string, provider: string, model: string, input: number, output: number) {
    await this.db.send(new UpdateCommand({
      TableName: this.table, Key: { pk: 'USAGE#' + date, sk: `${provider}#${model}` },
      UpdateExpression: 'ADD questions :one, inputTokens :i, outputTokens :o',
      ExpressionAttributeValues: { ':one': 1, ':i': input, ':o': output },
    }));
  }
  async getSim<T>(id: string) {
    const r = await this.db.send(new GetCommand({ TableName: this.table, Key: { pk: 'SIM#' + id, sk: 'S' } }));
    // TTL deletion can lag by hours: an expired item counts as gone.
    if (!r.Item || Number(r.Item.ttl) < Date.now() / 1000) return null;
    return (r.Item.data as T) ?? null;
  }
  async putSim(id: string, data: unknown, ttlSec: number) {
    await this.db.send(new PutCommand({ TableName: this.table, Item: { pk: 'SIM#' + id, sk: 'S', data, ttl: Math.floor(Date.now() / 1000) + ttlSec } }));
  }
  async usage(dates: string[]) {
    const rows = await Promise.all(dates.map(async (date) => {
      const r = await this.db.send(new QueryCommand({ TableName: this.table, KeyConditionExpression: 'pk = :p', ExpressionAttributeValues: { ':p': 'USAGE#' + date } }));
      return (r.Items || []).map((i) => {
        const [provider, ...rest] = String(i.sk).split('#');
        return { date, provider, model: rest.join('#'), questions: Number(i.questions || 0), input: Number(i.inputTokens || 0), output: Number(i.outputTokens || 0) };
      });
    }));
    return rows.flat();
  }

  // ── Generic items (the value in `data`) and counters (numbers named c_<name>) ──
  private exp = (ttlSec?: number) => (ttlSec ? { ttl: Math.floor(Date.now() / 1000) + ttlSec } : {});
  private fresh = (i: Record<string, unknown> | undefined) => !!i && !(i.ttl && Number(i.ttl) < Date.now() / 1000);
  async getItem<T>(pk: string, sk: string) {
    const r = await this.db.send(new GetCommand({ TableName: this.table, Key: { pk, sk } }));
    return this.fresh(r.Item) ? ((r.Item!.data as T) ?? null) : null;
  }
  async putItem(pk: string, sk: string, data: unknown, ttlSec?: number) {
    await this.db.send(new PutCommand({ TableName: this.table, Item: { pk, sk, data, ...this.exp(ttlSec) } }));
  }
  async putItemIf(pk: string, sk: string, data: { v: number }, v: number, ttlSec?: number) {
    try {
      await this.db.send(new PutCommand({
        TableName: this.table, Item: { pk, sk, data, ...this.exp(ttlSec) },
        ...(v === 0
          ? { ConditionExpression: 'attribute_not_exists(pk)' }
          : { ConditionExpression: '#d.#v = :v', ExpressionAttributeNames: { '#d': 'data', '#v': 'v' }, ExpressionAttributeValues: { ':v': v } }),
      }));
      return true;
    } catch (e) {
      if ((e as Error).name === 'ConditionalCheckFailedException') return false;
      throw e;
    }
  }
  async delItem(pk: string, sk: string) { await this.db.send(new DeleteCommand({ TableName: this.table, Key: { pk, sk } })); }
  async query<T>(pk: string, o: QueryOpts = {}) {
    const out: Item<T>[] = [];
    const limit = o.limit || 1000;
    let start: Record<string, unknown> | undefined;
    const names: Record<string, string> = { '#p': 'pk' };
    const values: Record<string, unknown> = { ':p': pk };
    let cond = '#p = :p';
    if (o.after) { names['#s'] = 'sk'; values[':a'] = o.after; cond += o.desc ? ' AND #s < :a' : ' AND #s > :a'; }
    else if (o.prefix) { names['#s'] = 'sk'; values[':x'] = o.prefix; cond += ' AND begins_with(#s, :x)'; }
    do {
      const r = await this.db.send(new QueryCommand({
        TableName: this.table, KeyConditionExpression: cond, ExpressionAttributeNames: names, ExpressionAttributeValues: values,
        ScanIndexForward: !o.desc, ExclusiveStartKey: start, Limit: Math.min(limit - out.length + 20, 500),
      }));
      for (const i of r.Items || []) {
        if (!this.fresh(i) || i.data === undefined) continue;
        if (o.after && o.prefix && !String(i.sk).startsWith(o.prefix)) continue;
        out.push({ sk: String(i.sk), data: i.data as T });
        if (out.length >= limit) return out;
      }
      start = r.LastEvaluatedKey;
    } while (start);
    return out;
  }
  async bump(pk: string, sk: string, add: Record<string, number>, ttlSec?: number) {
    // Nothing to add: just read the row.
    if (!Object.keys(add).length) {
      const r = await this.db.send(new GetCommand({ TableName: this.table, Key: { pk, sk } }));
      return this.fresh(r.Item) ? countersOf(r.Item!) : {};
    }
    const names: Record<string, string> = {};
    const values: Record<string, unknown> = {};
    const parts = Object.entries(add).map(([k, v], i) => { names[`#c${i}`] = 'c_' + k; values[`:c${i}`] = v; return `#c${i} :c${i}`; });
    let expr = 'ADD ' + parts.join(', ');
    if (ttlSec) { names['#ttl'] = 'ttl'; values[':exp'] = Math.floor(Date.now() / 1000) + ttlSec; expr += ' SET #ttl = if_not_exists(#ttl, :exp)'; }
    const r = await this.db.send(new UpdateCommand({
      TableName: this.table, Key: { pk, sk }, UpdateExpression: expr,
      ExpressionAttributeNames: names, ExpressionAttributeValues: values, ReturnValues: 'ALL_NEW',
    }));
    return countersOf(r.Attributes || {});
  }
  async counters(pk: string) {
    const out: Counters[] = [];
    let start: Record<string, unknown> | undefined;
    do {
      const r = await this.db.send(new QueryCommand({ TableName: this.table, KeyConditionExpression: 'pk = :p', ExpressionAttributeValues: { ':p': pk }, ExclusiveStartKey: start }));
      for (const i of r.Items || []) if (this.fresh(i)) out.push({ ...countersOf(i), sk: String(i.sk) } as Counters);
      start = r.LastEvaluatedKey;
    } while (start);
    return out;
  }
}

function countersOf(i: Record<string, unknown>): Record<string, number> {
  const o: Record<string, number> = {};
  for (const [k, v] of Object.entries(i)) if (k.startsWith('c_')) o[k.slice(2)] = Number(v);
  return o;
}
