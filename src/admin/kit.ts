// Shared pieces of the admin dashboard: DOM helpers, formatting, toasts, settings types and
// small SVG charts (bars, stacked bars, lines, budget meters) with hover tooltips.
import { api, ApiError } from '../net/api';
import { esc } from '../ui/html';

export { esc };
export type Provider = 'anthropic' | 'openai';
export type Effort = 'default' | 'low' | 'medium' | 'high';
export interface Price { input: number; output: number }
export const FEATURES = ['tutor', 'case', 'shift', 'moderation', 'admin', 'guide', 'meds'] as const;
export type Feature = (typeof FEATURES)[number];
export const FEATURE_LABEL: Record<Feature, string> = { tutor: 'Ask Nova', case: 'Live cases', shift: 'Shift director', moderation: 'Chat moderation', admin: 'Admin tests', guide: 'Illustrated guides', meds: 'Med Squad drafts' };
/** Categorical slots (validated for the dark card surface #171e52), in fixed order per feature. */
export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#8f6ff0', '#2fb7c9'];
export const FEATURE_COLOR: Record<Feature, string> = Object.fromEntries(FEATURES.map((f, i) => [f, SERIES[i]])) as Record<Feature, string>;
export const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d' };

export interface Settings {
  tutorEnabled: boolean; provider: Provider; model: string; effort: Effort; maxTokens: number;
  perMinute: number; guestPerDay: number; userPerDay: number; prices: Record<string, Price>; updatedAt?: string; updatedBy?: string;
  simEnabled: boolean; simModel: string; simEffort: Effort; simMaxTokens: number; simGuestPerDay: number; simUserPerDay: number;
  budgetDailyUsd: number; budgetMonthlyUsd: number; budgetWarnPct: number; saverModel: string; featureDailyUsd: Record<Feature, number>;
  userDailyUsd: number; guestDailyUsd: number; shiftModel: string; modModel: string;
  coopEnabled: boolean; chatEnabled: boolean; voiceEnabled: boolean; flagsEnabled: boolean; maxRoomSize: number; maxRooms: number;
  modMode: 'ai' | 'words' | 'off'; strikesToBan: number; strikeDays: number; muteMinutes: number; banDisablesAccount: boolean; blockWords: string[];
  maintenance: boolean; announcement: string; logRetentionDays: number; logRequests: 'errors' | 'all'; grafanaUrl: string;
  contentCache: boolean; cacheDays: number;
}
export interface Overview { settings: Settings; keys: Record<Provider, boolean>; today: UsageRow[]; me: string }
export interface UsageRow { date: string; provider: string; model: string; questions: number; input: number; output: number; cost: number | null }
export interface LogEntry { id?: string; at: string; level: 'info' | 'warn' | 'error'; kind: string; msg: string; who?: string; route?: string; ms?: number; data?: Record<string, unknown> }
export interface SpendRow { date: string; key: string; usd: number; calls: number; input: number; output: number; fail: number; ms: number }
export interface MetricRow { date: string; hour: string; route: string; n: number; e4: number; e5: number; slow: number; ms: number }

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
export const money = (n: number | null | undefined) => (n == null ? '—' : n < 0.01 && n > 0 ? '<$0.01' : '$' + n.toFixed(n && n < 1 ? 3 : 2));
export const num = (n: number) => Math.round(n).toLocaleString();
export const pct = (n: number) => (n * 100).toFixed(n < 0.1 ? 1 : 0) + '%';
export const msTxt = (ms: number) => (ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : ms && ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms');
export const day = (d = new Date()) => d.toISOString().slice(0, 10);
export function ago(iso: string | number) {
  const s = (Date.now() - (typeof iso === 'number' ? iso : Date.parse(iso))) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
export const when = (iso: string | number) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function toast(msg: string, bad = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : '');
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
}
export const errText = (e: unknown) => e instanceof ApiError ? (e.detail || e.code) : String(e);

/** Saves part of the settings; toasts the outcome. */
export async function saveSettings(body: Partial<Settings>, ok = 'Saved') {
  try { await api('/admin/settings', { method: 'PUT', body }); toast(ok); return true; } catch (e) { toast(errText(e), true); return false; }
}

/** A switch row: label, help text and a toggle wired to one boolean setting. */
export const switchRow = (key: keyof Settings, on: boolean, label: string, help: string, danger = false) =>
  `<label class="sw${danger ? ' danger' : ''}"><span><b>${label}</b><small>${help}</small></span><input type="checkbox" role="switch" data-key="${key}" ${on ? 'checked' : ''}/><i></i></label>`;

/** Wires every [data-key] switch under root to save on change. */
export function wireSwitches(root: HTMLElement, after?: () => void) {
  $$<HTMLInputElement>('input[data-key]', root).forEach((x) => x.onchange = async () => {
    const k = x.dataset.key as keyof Settings;
    x.disabled = true;
    const ok = await saveSettings({ [k]: x.checked } as Partial<Settings>, `${x.closest('.sw')?.querySelector('b')?.textContent || k}: ${x.checked ? 'on' : 'off'}`);
    if (!ok) x.checked = !x.checked;
    x.disabled = false;
    after?.();
  });
}

export function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const json = (x: unknown) => `<pre class="json">${esc(JSON.stringify(x, null, 2))}</pre>`;

// ── Charts ─────────────────────────────────────────────────────────────

export interface Series { name: string; color: string; values: number[] }
interface ChartOpts {
  labels: string[];
  fmt?: (n: number) => string;
  height?: number;
  /** A horizontal reference line (a cap). */
  line?: { value: number; label: string };
  /** Short tick labels: every nth label is shown. */
  every?: number;
}

const W = 720;
const PAD = { l: 52, r: 12, t: 14, b: 26 };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function axes(max: number, h: number, fmt: (n: number) => string, labels: string[], every: number, x: (i: number) => number) {
  const ticks = [0, max / 2, max];
  const y = (v: number) => PAD.t + (h - PAD.t - PAD.b) * (1 - v / max);
  return ticks.map((t) => `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${PAD.l - 8}" y="${y(t) + 4}" text-anchor="end">${esc(fmt(t))}</text>`).join('')
    + labels.map((l, i) => (i % every === 0 || i === labels.length - 1 ? `<text class="tick" x="${x(i)}" y="${h - 6}" text-anchor="middle">${esc(l)}</text>` : '')).join('');
}

function legend(series: Series[]) {
  return series.length < 2 ? '' : `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}

/** Stacked (or single) bars per label, with a tooltip per column. */
export function bars(series: Series[], o: ChartOpts) {
  const h = o.height || 200;
  const fmt = o.fmt || ((n: number) => num(n));
  const n = o.labels.length;
  const totals = o.labels.map((_, i) => series.reduce((a, s) => a + (s.values[i] || 0), 0));
  const max = niceMax(Math.max(...totals, o.line?.value || 0));
  const slot = (W - PAD.l - PAD.r) / Math.max(1, n);
  const bw = Math.max(3, Math.min(28, slot * 0.62));
  const x = (i: number) => PAD.l + slot * (i + 0.5);
  const y = (v: number) => PAD.t + (h - PAD.t - PAD.b) * (1 - v / max);
  let marks = '';
  o.labels.forEach((_, i) => {
    let base = 0;
    const segs = series.map((s) => ({ s, v: s.values[i] || 0 })).filter((z) => z.v > 0);
    segs.forEach((z, k) => {
      const y0 = y(base), y1 = y(base + z.v);
      const top = k === segs.length - 1;
      const hgt = Math.max(1, y0 - y1 - (k ? 2 : 0));
      // Rounded data end on top only; a 2px surface gap between stacked segments.
      marks += top
        ? `<path d="M${x(i) - bw / 2},${y0 - (k ? 2 : 0)} v${-Math.max(0, hgt - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, hgt - 4)} z" fill="${z.s.color}"/>`
        : `<rect x="${x(i) - bw / 2}" y="${y1}" width="${bw}" height="${hgt}" fill="${z.s.color}"/>`;
      base += z.v;
    });
  });
  const cap = o.line && o.line.value > 0 ? `<line class="cap" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(o.line.value)}" y2="${y(o.line.value)}"/><text class="cap-t" x="${W - PAD.r}" y="${y(o.line.value) - 5}" text-anchor="end">${esc(o.line.label)}</text>` : '';
  const hits = o.labels.map((_, i) => `<rect class="hit" x="${x(i) - slot / 2}" y="${PAD.t}" width="${slot}" height="${h - PAD.t - PAD.b}" data-i="${i}"/>`).join('');
  const tips = o.labels.map((l, i) => `<b>${esc(l)}</b>${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}<em>${esc(fmt(s.values[i] || 0))}</em></span>`).join('')}${series.length > 1 ? `<span class="tot">Total<em>${esc(fmt(totals[i]))}</em></span>` : ''}`);
  return chartBox(`<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Bar chart">${axes(max, h, fmt, o.labels, o.every || 1, x)}${marks}${cap}${hits}</svg>`, tips, series);
}

/** Lines (2px) with a crosshair tooltip. */
export function lines(series: Series[], o: ChartOpts) {
  const h = o.height || 200;
  const fmt = o.fmt || ((n: number) => num(n));
  const n = o.labels.length;
  const max = niceMax(Math.max(...series.flatMap((s) => s.values), o.line?.value || 0));
  const x = (i: number) => PAD.l + ((W - PAD.l - PAD.r) * i) / Math.max(1, n - 1);
  const y = (v: number) => PAD.t + (h - PAD.t - PAD.b) * (1 - v / max);
  const paths = series.map((s) => {
    const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const area = series.length === 1 ? `<path d="${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}z" fill="${s.color}" opacity=".14"/>` : '';
    return `${area}<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');
  const cap = o.line && o.line.value > 0 ? `<line class="cap" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(o.line.value)}" y2="${y(o.line.value)}"/><text class="cap-t" x="${W - PAD.r}" y="${y(o.line.value) - 5}" text-anchor="end">${esc(o.line.label)}</text>` : '';
  const slot = (W - PAD.l - PAD.r) / Math.max(1, n - 1);
  const hits = o.labels.map((_, i) => `<g class="hitg" data-i="${i}"><line class="xh" x1="${x(i)}" x2="${x(i)}" y1="${PAD.t}" y2="${h - PAD.b}"/>${series.map((s) => `<circle class="dotm" cx="${x(i)}" cy="${y(s.values[i] || 0)}" r="4" fill="${s.color}"/>`).join('')}<rect class="hit" x="${x(i) - slot / 2}" y="${PAD.t}" width="${slot}" height="${h - PAD.t - PAD.b}" data-i="${i}"/></g>`).join('');
  const tips = o.labels.map((l, i) => `<b>${esc(l)}</b>${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}<em>${esc(fmt(s.values[i] || 0))}</em></span>`).join('')}`);
  return chartBox(`<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Line chart">${axes(max, h, fmt, o.labels, o.every || 1, x)}${paths}${cap}${hits}</svg>`, tips, series);
}

// Tooltips: the chart's HTML carries them; one delegated listener shows them.
const tipStore = new Map<string, string[]>();
let tipSeq = 0;
function chartBox(svg: string, tips: string[], series: Series[]) {
  const id = 'c' + ++tipSeq;
  tipStore.set(id, tips);
  if (tipStore.size > 60) tipStore.delete(tipStore.keys().next().value!);
  return `<figure class="chart" data-chart="${id}">${legend(series)}${svg}<div class="tip" hidden></div></figure>`;
}
document.addEventListener('pointermove', (e) => {
  const t = e.target as Element;
  const fig = t.closest?.('.chart') as HTMLElement | null;
  document.querySelectorAll<HTMLElement>('.chart .tip:not([hidden])').forEach((tp) => { if (!fig || !fig.contains(tp)) tp.hidden = true; });
  document.querySelectorAll('.chart .hitg.on').forEach((g) => { if (!g.contains(t)) g.classList.remove('on'); });
  if (!fig || !t.classList.contains('hit')) { if (fig) $('.tip', fig).hidden = true; return; }
  const i = Number((t as HTMLElement).dataset.i);
  const tips = tipStore.get(fig.dataset.chart!);
  if (!tips) return;
  t.closest('.hitg')?.classList.add('on');
  const tip = $('.tip', fig);
  tip.innerHTML = tips[i];
  tip.hidden = false;
  const r = fig.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  tip.style.left = `${Math.min(x + 14, r.width - tip.offsetWidth - 4)}px`;
  tip.style.top = `${Math.max(4, y - tip.offsetHeight - 10)}px`;
});

/** A spend-vs-cap meter with the warning line, coloured by status (with a text label). */
export function meter(value: number, cap: number, warnPct: number, label: string) {
  if (!cap) return `<div class="meter"><div class="m-top"><b>${money(value)}</b><small>${esc(label)} · no cap</small></div><div class="m-bar"><i style="width:0"></i></div></div>`;
  const f = value / cap;
  const st = f >= 1 ? ['critical', '⛔ Cap reached: AI paused'] : f >= warnPct / 100 ? ['warning', '⚠️ Past the warning line'] : ['good', '✓ Within budget'];
  return `<div class="meter ${st[0]}"><div class="m-top"><b>${money(value)}</b><small>of ${money(cap)} ${esc(label)}</small><em>${st[1]}</em></div>
    <div class="m-bar"><i style="width:${Math.min(100, f * 100)}%"></i><u style="left:${warnPct}%"></u></div></div>`;
}

/** Horizontal bars, one row per item, sharing one scale: name, bar, value. */
export function hbars(rows: { name: string; color: string; value: number; note?: string }[], fmt: (n: number) => string = (n) => num(n)) {
  const max = Math.max(...rows.map((r) => r.value), 1e-9);
  return `<div class="hbars">${rows.map((r) => `<div class="hb"><span>${esc(r.name)}</span><div class="hb-bar"><i style="width:${(r.value / max) * 100}%;background:${r.color}"></i></div><b>${esc(fmt(r.value))}</b>${r.note ? `<small>${esc(r.note)}</small>` : ''}</div>`).join('')}</div>`;
}

/** A tiny trend line for a tile. */
export function spark(values: number[], color = SERIES[0]) {
  if (values.length < 2) return '';
  const max = Math.max(...values, 1e-9);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * 100).toFixed(1)},${(28 - (v / max) * 26).toFixed(1)}`).join('');
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
