// Storage: one DynamoDB table in AWS, or memory for local development and tests.
// Table layout (pk / sk):
//   CONFIG / SETTINGS                 engine choice, limits, prices
//   USER#<sub> / PROGRESS             a signed-in nurse's saved game
//   CONTENT / <id>                    admin-added lessons and units
//   USAGE#<yyyy-mm-dd> / <prov>#<model>   tokens and questions per day per model
//   RL#<key> / <window>               rate-limit counters (expire through TTL)
//   SIM#<id> / S                      a simulated case in progress (expires through TTL)
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { Settings } from './settings.js';

export interface Progress { save: Record<string, unknown>; updatedAt: string }
export interface ContentItem {
  id: string; kind: 'lesson' | 'track'; trackId?: string; published: boolean;
  data: Record<string, unknown>; updatedAt: string; updatedBy: string;
}
export interface UsageRow { date: string; provider: string; model: string; questions: number; input: number; output: number }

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
}

export class MemoryStore implements Store {
  private m = new Map<string, unknown>();
  private counters = new Map<string, { n: number; exp: number }>();
  async getSettings() { return (this.m.get('settings') as Settings) ?? null; }
  async putSettings(s: Settings) { this.m.set('settings', s); }
  async getProgress(sub: string) { return (this.m.get('p:' + sub) as Progress) ?? null; }
  async putProgress(sub: string, p: Progress) { this.m.set('p:' + sub, p); }
  async deleteProgress(sub: string) { this.m.delete('p:' + sub); }
  async listContent() { return [...this.m.entries()].filter(([k]) => k.startsWith('c:')).map(([, v]) => v as ContentItem); }
  async putContent(c: ContentItem) { this.m.set('c:' + c.id, c); }
  async deleteContent(id: string) { this.m.delete('c:' + id); }
  async hit(key: string, ttlSec: number) {
    const now = Date.now(), c = this.counters.get(key);
    const next = c && c.exp > now ? { n: c.n + 1, exp: c.exp } : { n: 1, exp: now + ttlSec * 1000 };
    this.counters.set(key, next);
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
}
