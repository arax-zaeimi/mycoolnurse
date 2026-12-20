// The pictures and diagrams of the learning screens: textbook photos with their credit, cause-and-
// effect chains, range charts, tables, worked pump calculations and vital-sign trends. All are
// drawn from data (a guide, a live case), so they can never show more than the data says.
import { esc } from './html';
import type { Picture, Row, Calc, Video } from '../net/learn';

const n = (x: number) => String(Number(x.toPrecision(6)));

/** A textbook picture. Tapping it opens it full size (wireVisuals). */
export function photoHTML(p: Picture, o: { caption?: boolean } = {}) {
  return `<figure class="photo"><button data-zoom="${esc(p.id)}" data-cap="${esc(p.caption)}" data-from="${esc(`${p.title} · ${p.book}, BCcampus`)}" data-url="${esc(p.url)}" aria-label="Enlarge: ${esc(p.caption)}"><img src="atlas/img/${esc(p.id)}.webp" width="${p.w}" height="${p.h}" alt="${esc(p.caption)}" loading="lazy" /></button>
    <figcaption>${o.caption === false ? '' : `<span>${esc(p.caption)}</span>`}<a href="${esc(p.url)}" target="_blank" rel="noopener">BCcampus, CC BY 4.0 ↗</a></figcaption></figure>`;
}

/** Cause → effect. */
export function flowHTML(links: { label: string; text: string; extra?: string }[]) {
  return `<ol class="chain">${links.map((l, i) => `<li style="--i:${i}"><span class="ch-n">${i + 1}</span><div>${l.label ? `<b>${esc(l.label)}</b>` : ''}${l.text ? `<p>${esc(l.text)}</p>` : ''}${l.extra || ''}</div></li>`).join('')}</ol>`;
}

/** Values or ranges on one shared scale from zero. Ranges too far apart for one scale get a log scale, and it says so. */
export function rangeChart(rows: Pick<Row, 'label' | 'low' | 'high' | 'text'>[], unit: string) {
  const all = rows.flatMap((r) => [r.low!, r.high!]);
  const max = Math.max(...all), least = Math.min(...all.filter((v) => v > 0));
  const log = all.every((v) => v > 0) && max / least > 60;
  const lo = Math.floor(Math.log10(least)), hi = Math.ceil(Math.log10(max) + 1e-9);
  const at = (v: number) => (log ? ((Math.log10(v) - lo) / Math.max(1, hi - lo)) * 100 : (v / max) * 100);
  const val = (r: { low?: number; high?: number }) => (r.low === r.high ? n(r.low!) : `${n(r.low!)} to ${n(r.high!)}`);
  return `<div class="rchart" role="table" aria-label="Values in ${esc(unit)}">
    ${rows.map((r, i) => {
      const a = r.low === r.high ? 0 : at(r.low!), b = at(r.high!);
      return `<div class="rc" role="row" title="${esc(`${r.label}: ${val(r)} ${unit}`)}"><span role="cell">${esc(r.label)}</span><div class="rc-t"><i style="left:${a.toFixed(1)}%;width:${Math.max(1.5, b - a).toFixed(1)}%;--i:${i}"></i></div><b role="cell">${val(r)} <em>${esc(unit)}</em></b>${r.text ? `<small>${esc(r.text)}</small>` : ''}</div>`;
    }).join('')}
    ${log ? '<p class="rc-note">Each step along the scale is ten times more (log scale).</p>' : ''}</div>`;
}

export function tableHTML(columns: string[], rows: { label: string; cells?: string[]; text?: string; extra?: string }[]) {
  return `<div class="vtable"><table style="min-width:${columns.length * 140}px"><thead><tr>${columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.label)}${r.extra || ''}</th>${(r.cells || []).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>${r.text ? `<tr class="vt-x"><td colspan="${columns.length}">${esc(r.text)}</td></tr>` : ''}`).join('')}</tbody></table></div>`;
}

/** Bag → pump (or vial → syringe), with the arithmetic step by step. */
export function calcHTML(c: Calc) {
  const bag = `${n(c.amount)} ${esc(c.amountUnit)}`, vol = `${n(c.volumeMl)} mL`, ans = `${n(c.answer)} ${esc(c.answerUnit)}`;
  const pump = c.answerUnit === 'mL/h';
  const art = pump
    ? `<svg viewBox="0 0 320 170" role="img" aria-label="${bag} in ${vol}, pump set to ${ans}">
        <path class="pole" d="M62 6V166M40 10H84"/><path class="bag" d="M36 18h52a6 6 0 0 1 6 6v62a16 16 0 0 1-16 16H46a16 16 0 0 1-16-16V24a6 6 0 0 1 6-6Z"/><path class="fluid" d="M30 46h64v40a16 16 0 0 1-16 16H46a16 16 0 0 1-16-16Z"/>
        <text x="62" y="66" class="t1">${bag}</text><text x="62" y="84" class="t2">in ${vol}</text>
        <path class="line" d="M62 102v14c0 16 10 22 34 22h44"/><rect class="pump" x="140" y="92" width="150" height="70" rx="12"/><rect class="scr" x="152" y="103" width="126" height="34" rx="6"/>
        <text x="215" y="127" class="t3">${ans}</text><circle class="led" cx="164" cy="149" r="4"/><text x="222" y="153" class="t2">RATE</text></svg>`
    : `<svg viewBox="0 0 320 120" role="img" aria-label="${bag} in ${vol}, draw up ${ans}">
        <rect class="cap" x="36" y="14" width="40" height="14" rx="3"/><path class="bag" d="M30 40c0-6 8-6 8-12h36c0 6 8 6 8 12v62a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8Z"/><path class="fluid" d="M30 62h52v40a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8Z"/>
        <text x="56" y="80" class="t1">${bag}</text><text x="56" y="96" class="t2">in ${vol}</text>
        <path class="line" d="M96 70h26M114 62l10 8-10 8"/><rect class="bag" x="150" y="54" width="116" height="32" rx="4"/><rect class="fluid" x="150" y="54" width="70" height="32" rx="4"/><path class="pole" d="M220 50v40M220 70h62M282 56v28M150 70h-18"/>
        <text x="206" y="40" class="t3">${ans}</text></svg>`;
  return `<div class="calcx"><div class="calc-art">${art}</div><ol class="calc-l">${c.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>
    <p class="calc-note">${c.weightKg ? `The ${n(c.weightKg)} kg patient is an example. ` : ''}Calculated by the app. Use your own order, label and patient, and have it independently checked.</p></div>`;
}

export function videosHTML(list: Video[]) {
  return `<div class="vids">${list.map((v) => `<button class="vid" data-video="${esc(v.url)}" data-cap="${esc(v.title)}"><i>▶</i><span><b>${esc(v.title)}</b><small>${esc(v.by)}</small></span></button>`).join('')}</div>
    <p class="rc-note">Videos stream from their makers' sites and can use a lot of data.</p>`;
}

// ── Vital-sign trends of a live case ──
const FIRST: [string, RegExp, RegExp?][] = [
  ['HR', /^(hr|heart rate|pulse)\b/i], ['BP systolic', /^(bp|blood pressure|nibp|abp)\b/i], ['MAP', /^map\b/i], ['SpO2', /^spo2|^sp.?o.?2|^o2 sat/i],
  ['RR', /^(rr|resp)/i], ['Temp', /^temp/i],
];
/** One small chart per vital sign with at least two readings. Each has its own scale: units never share an axis. */
export function trendsHTML(history: { time: string; rows: { label: string; value: string; flag?: string }[] }[]) {
  const charts = FIRST.flatMap(([name, re]) => {
    const pts = history.flatMap((h) => { const r = h.rows.find((x) => re.test(x.label.trim())); const v = r && Number(r.value.match(/\d+(?:\.\d+)?/)?.[0]); return r && v !== undefined && Number.isFinite(v) ? [{ t: h.time, v, flag: r.flag }] : []; });
    if (pts.length < 2) return [];
    const lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v)), span = hi - lo || 1;
    const x = (i: number) => 8 + (i * 124) / (pts.length - 1), y = (v: number) => 34 - ((v - lo) / span) * 24;
    const last = pts[pts.length - 1], d = last.v - pts[0].v;
    return [`<div class="trend"><div><small>${name}</small><b>${n(last.v)}</b><em>${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${d ? n(Math.abs(d)) : 'same'}</em></div>
      <svg viewBox="0 0 140 44" role="img" aria-label="${name}: ${pts.map((p) => `${p.t} ${n(p.v)}`).join(', ')}"><path d="M${pts.map((p, i) => `${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join('L')}"/>${pts.map((p, i) => `<circle class="f-${esc(p.flag || 'info')}" cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4"><title>${esc(p.t)}: ${n(p.v)}</title></circle>`).join('')}</svg>
      <div class="tr-x"><span>${esc(pts[0].t)}: ${n(pts[0].v)}</span><span>${esc(last.t)}</span></div></div>`];
  });
  return charts.length ? `<div class="trends">${charts.join('')}</div>` : '';
}

// ── Full size pictures and videos ──

/** The address to play a video at inside the app, or null when it can only be opened on its own site. */
export function embedUrl(url: string): string | null {
  const u = new URL(url);
  const yt = /(^|\.)youtube\.com$/.test(u.hostname) ? u.searchParams.get('v') : u.hostname === 'youtu.be' ? u.pathname.slice(1) : null;
  if (yt) return /^[\w-]{11}$/.test(yt) ? `https://www.youtube-nocookie.com/embed/${yt}` : null;
  return u.protocol === 'https:' && u.hostname === 'barabus.tru.ca' ? url : null;
}

function lightbox(html: string, label: string) {
  const ov = document.createElement('div');
  ov.className = 'lightbox';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', label);
  ov.innerHTML = `<button class="lb-x" aria-label="Close">✕</button>${html}`;
  const close = () => { ov.remove(); removeEventListener('keydown', key, true); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ov.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target as HTMLElement;
    if (t.matches('img')) ov.classList.toggle('big');
    else if (!t.closest('a, iframe, figcaption')) close();
  });
  addEventListener('keydown', key, true);
  document.body.appendChild(ov);
  ov.querySelector<HTMLElement>('.lb-x')!.focus();
}

/** Makes the pictures and videos inside `root` open full size. Once per root. */
export function wireVisuals(root: HTMLElement) {
  // Some label files are tiny logos: they teach nothing and blur when enlarged.
  root.addEventListener('load', (e) => {
    const i = e.target as HTMLImageElement;
    if (i.matches?.('.pgrid img') && i.naturalWidth < 150) i.closest('figure')!.remove();
  }, true);
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const z = t.closest<HTMLElement>('[data-zoom]');
    if (z) {
      const { zoom, cap = '', from = '', url = '' } = z.dataset;
      return lightbox(`<div class="lb-img"><img src="${/^https:/.test(zoom!) ? esc(zoom) : `atlas/img/${esc(zoom)}.webp`}" alt="${esc(cap)}" /></div><figcaption><b>${esc(cap)}</b><a href="${esc(url)}" target="_blank" rel="noopener">${esc(from)} ↗</a><small>Tap the picture to zoom</small></figcaption>`, cap);
    }
    const v = t.closest<HTMLElement>('[data-video]');
    if (v) {
      const { video, cap = '' } = v.dataset;
      const src = embedUrl(video!);
      if (!src) return void window.open(video, '_blank', 'noopener');
      lightbox(`<iframe src="${esc(src)}" title="${esc(cap)}" allow="fullscreen; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><figcaption><b>${esc(cap)}</b><a href="${esc(video)}" target="_blank" rel="noopener">Open on its own site ↗</a></figcaption>`, cap);
    }
  });
}
