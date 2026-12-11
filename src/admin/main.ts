// MyCoolNurse admin dashboard: AI engine, model comparison, content, nurses and usage.
// Every call goes to the server's /admin routes, which check the caller is in the Cognito
// "admin" group. The AI keys never reach this page; it only sees whether each one is set.
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import './admin.css';
import { api, config, me, signIn, signOut, completeSignIn, ApiError } from '../net/api';
import { TRACKS, ACAD_SOURCES, type Step } from '../data/academy';
import { esc } from '../ui/html';

type Provider = 'anthropic' | 'openai';
type Effort = 'default' | 'low' | 'medium' | 'high';
interface Price { input: number; output: number }
interface Settings {
  tutorEnabled: boolean; provider: Provider; model: string; effort: Effort; maxTokens: number;
  perMinute: number; guestPerDay: number; userPerDay: number; prices: Record<string, Price>; updatedAt?: string; updatedBy?: string;
  simEnabled: boolean; simModel: string; simEffort: Effort; simMaxTokens: number; simGuestPerDay: number; simUserPerDay: number;
}
interface UsageRow { date: string; provider: string; model: string; questions: number; input: number; output: number; cost: number | null }
interface Overview { settings: Settings; keys: Record<Provider, boolean>; today: UsageRow[]; me: string }
interface UserRow { sub: string; username: string; email: string; status: string; enabled: boolean; created: string; admin: boolean; progress: null | { xp: number; shifts: number; lessons: number; name: string; updatedAt: string } }
interface ContentItem { id: string; kind: 'lesson' | 'track'; trackId?: string; published: boolean; data: Record<string, unknown>; updatedAt: string; updatedBy: string }
interface AnswerOut { provider: string; model: string; parts?: { text: string; cites: number[] }[]; sources?: { title: string; url: string; quotes: string[] }[]; usage?: { input: number; output: number }; ms?: number; cost?: number | null; error?: string; refused?: boolean; truncated?: boolean }

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const money = (n: number | null | undefined) => (n == null ? '—' : n < 0.01 && n > 0 ? '<$0.01' : '$' + n.toFixed(n < 10 ? 3 : 2));
const num = (n: number) => n.toLocaleString();
const PROVIDERS: Record<Provider, string> = { anthropic: 'Claude (Anthropic)', openai: 'OpenAI' };

function toast(msg: string, bad = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
}
const errText = (e: unknown) => e instanceof ApiError ? (e.detail || e.code) : String(e);

// ── Shell ──────────────────────────────────────────────────────────────
const SECTIONS = [
  ['overview', '📊', 'Overview'], ['engine', '🧠', 'AI engine'], ['compare', '⚖️', 'Compare models'],
  ['content', '📚', 'Content'], ['users', '👩‍⚕️', 'Nurses'], ['usage', '💳', 'Usage & cost'],
] as const;
type Section = typeof SECTIONS[number][0];

const root = $('#admin');

async function boot() {
  await completeSignIn().catch(() => false);
  const c = await config();
  if (!c) { root.innerHTML = gate('🔌', 'No server configured', 'This build has no MyCoolNurse server address (config.json or VITE_API_URL).'); return; }
  const u = me();
  if (!u) {
    root.innerHTML = gate('🔐', 'MyCoolNurse Admin', 'Sign in with an admin account.', '<button class="b primary" id="signin">Sign in</button>');
    $('#signin').onclick = () => signIn();
    return;
  }
  if (!u.admin) {
    root.innerHTML = gate('⛔', 'Not an admin', `${esc(u.email)} isn't in the admin group. Ask an admin to add you, then sign in again.`, '<button class="b" id="out">Sign out</button>');
    $('#out').onclick = () => signOut();
    return;
  }
  root.innerHTML = `
    <aside class="side">
      <div class="brand"><span>✚</span><b>MyCoolNurse</b><small>Admin</small></div>
      <nav>${SECTIONS.map(([k, i, l]) => `<a href="#${k}" data-s="${k}"><span>${i}</span>${l}</a>`).join('')}</nav>
      <div class="who"><small>Signed in as</small><b>${esc(u.email)}</b><button class="b small" id="out">Sign out</button><a class="b small" href="./">Open the game ↗</a></div>
    </aside>
    <main class="main"><div id="view"></div></main>`;
  $('#out').onclick = () => signOut();
  window.addEventListener('hashchange', route);
  route();
}

const gate = (icon: string, title: string, text: string, extra = '') =>
  `<div class="gate"><div class="gate-card"><div class="gate-ic">${icon}</div><h1>${title}</h1><p>${text}</p>${extra}</div></div>`;

function route() {
  const s = (location.hash.slice(1) || 'overview') as Section;
  $$('.side nav a').forEach((a) => a.classList.toggle('on', a.dataset.s === s));
  const view = $('#view');
  view.innerHTML = '<div class="loading"><i></i><i></i><i></i></div>';
  const r = { overview, engine, compare, content, users, usage }[s] || overview;
  r(view).catch((e) => { view.innerHTML = `<div class="card bad"><b>Couldn't load this page</b><p>${esc(errText(e))}</p></div>`; });
}

// ── Overview ───────────────────────────────────────────────────────────
async function overview(v: HTMLElement) {
  const o = await api<Overview>('/admin/overview');
  const s = o.settings;
  const tq = o.today.reduce((n, r) => n + r.questions, 0);
  const tc = o.today.reduce((n, r) => n + (r.cost || 0), 0);
  v.innerHTML = `
    <header class="ph"><h1>Overview</h1><p>How Nova, the AI tutor, is set up right now.</p></header>
    <div class="tiles">
      <div class="tile"><small>Tutor</small><b>${s.tutorEnabled ? '<span class="dot on"></span>On' : '<span class="dot"></span>Off'}</b><button class="b small" id="tog">${s.tutorEnabled ? 'Switch off' : 'Switch on'}</button></div>
      <div class="tile"><small>Live cases</small><b>${s.simEnabled ? '<span class="dot on"></span>On' : '<span class="dot"></span>Off'}</b><button class="b small" id="togsim">${s.simEnabled ? 'Switch off' : 'Switch on'}</button></div>
      <div class="tile"><small>Engine</small><b>${esc(PROVIDERS[s.provider])}</b><code>${esc(s.model)}</code>${s.simModel ? `<code>cases: ${esc(s.simModel)}</code>` : ''}</div>
      <div class="tile"><small>Questions today</small><b>${num(tq)}</b></div>
      <div class="tile"><small>Cost today (estimate)</small><b>${money(tc)}</b></div>
    </div>
    <div class="card">
      <h3>API keys</h3>
      <p class="muted">Keys are stored encrypted in AWS (SSM Parameter Store) and only the server can read them. This page only shows whether each is set.</p>
      <div class="keys">${(Object.keys(PROVIDERS) as Provider[]).map((p) => `<div class="key ${o.keys[p] ? 'ok' : ''}"><span>${o.keys[p] ? '✓' : '✗'}</span><b>${PROVIDERS[p]}</b><small>${o.keys[p] ? 'Key set' : 'No key yet: see the README, "Set the AI keys"'}</small></div>`).join('')}</div>
    </div>
    <div class="card"><h3>Limits</h3>
      <div class="kv"><span>Questions per minute per device</span><b>${s.perMinute}</b><span>Questions per day, guest</span><b>${s.guestPerDay}</b><span>Questions per day, signed-in nurse</span><b>${s.userPerDay}</b><span>Max answer length</span><b>${num(s.maxTokens)} tokens</b><span>Live-case AI calls per day, guest</span><b>${s.simGuestPerDay}</b><span>Live-case AI calls per day, signed-in nurse</span><b>${s.simUserPerDay}</b></div>
      ${s.updatedAt ? `<p class="muted small">Last changed ${new Date(s.updatedAt).toLocaleString()} by ${esc(s.updatedBy)}</p>` : ''}
    </div>`;
  $('#tog', v).onclick = async () => {
    try { await api('/admin/settings', { method: 'PUT', body: { tutorEnabled: !s.tutorEnabled } }); toast(s.tutorEnabled ? 'Tutor switched off' : 'Tutor switched on'); route(); }
    catch (e) { toast(errText(e), true); }
  };
  $('#togsim', v).onclick = async () => {
    try { await api('/admin/settings', { method: 'PUT', body: { simEnabled: !s.simEnabled } }); toast(s.simEnabled ? 'Live cases switched off' : 'Live cases switched on'); route(); }
    catch (e) { toast(errText(e), true); }
  };
}

// ── AI engine ──────────────────────────────────────────────────────────
const modelCache: Partial<Record<Provider, string[]>> = {};
async function loadModels(p: Provider, list: HTMLDataListElement, note?: HTMLElement) {
  if (!modelCache[p]) {
    if (note) note.textContent = 'Loading models…';
    try { modelCache[p] = (await api<{ models: string[] }>(`/admin/models?provider=${p}`)).models; }
    catch (e) { if (note) note.textContent = 'Couldn\'t list models: ' + errText(e); return; }
  }
  list.innerHTML = (modelCache[p] || []).map((m) => `<option value="${esc(m)}">`).join('');
  if (note) note.textContent = modelCache[p]!.length ? `${modelCache[p]!.length} models available with this key` : 'No key for this provider yet';
}

async function engine(v: HTMLElement) {
  const o = await api<Overview>('/admin/overview');
  const s = o.settings;
  v.innerHTML = `
    <header class="ph"><h1>AI engine</h1><p>Choose which provider and model answers nurses' questions and writes the live cases. Changes apply within 30 seconds.</p></header>
    <form class="card form" id="f">
      <h3>Model</h3>
      <div class="seg2">${(Object.keys(PROVIDERS) as Provider[]).map((p) => `<label class="${s.provider === p ? 'on' : ''}"><input type="radio" name="provider" value="${p}" ${s.provider === p ? 'checked' : ''}/><b>${PROVIDERS[p]}</b><small>${o.keys[p] ? 'Key set' : 'No key'}</small></label>`).join('')}</div>
      <label>Model id<input name="model" list="models" value="${esc(s.model)}" required autocomplete="off" /><small id="mnote" class="muted"></small></label>
      <datalist id="models"></datalist>
      <label>Reasoning effort<select name="effort">${(['default', 'low', 'medium', 'high'] as Effort[]).map((e) => `<option ${s.effort === e ? 'selected' : ''}>${e}</option>`).join('')}</select><small class="muted">"default" sends no effort setting. Lower effort answers faster and costs less.</small></label>
      <label>Max answer length (tokens)<input name="maxTokens" type="number" min="256" max="16000" value="${s.maxTokens}" /></label>
      <h3>Limits</h3>
      <div class="grid3">
        <label>Per minute per device<input name="perMinute" type="number" min="0" value="${s.perMinute}" /></label>
        <label>Per day, guest<input name="guestPerDay" type="number" min="0" value="${s.guestPerDay}" /></label>
        <label>Per day, signed in<input name="userPerDay" type="number" min="0" value="${s.userPerDay}" /></label>
      </div>
      <h3>Live cases <small class="muted">The shift's AI-written patient cases. They use the provider above. A case takes about 6 to 10 AI calls.</small></h3>
      <label>Model for cases<input name="simModel" list="models" value="${esc(s.simModel)}" placeholder="same as Nova: ${esc(s.model)}" autocomplete="off" /><small class="muted">Leave empty to use Nova's model. A larger model writes harder, more realistic expert cases, but slower and at a higher cost.</small></label>
      <div class="grid3">
        <label>Effort<select name="simEffort">${(['default', 'low', 'medium', 'high'] as Effort[]).map((e) => `<option ${s.simEffort === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        <label>Max stage length (tokens)<input name="simMaxTokens" type="number" min="2000" max="32000" value="${s.simMaxTokens}" /></label>
        <label>Calls per day, guest<input name="simGuestPerDay" type="number" min="0" value="${s.simGuestPerDay}" /></label>
        <label>Calls per day, signed in<input name="simUserPerDay" type="number" min="0" value="${s.simUserPerDay}" /></label>
      </div>
      <h3>Prices <small class="muted">US$ per million tokens, for the cost estimates. Check them against your provider's price list.</small></h3>
      <table class="tbl prices"><thead><tr><th>Model id</th><th>Input</th><th>Output</th><th></th></tr></thead>
        <tbody>${Object.entries(s.prices).map(([m, p]) => priceRow(m, p)).join('')}</tbody></table>
      <button type="button" class="b small" id="addp">+ Add a price</button>
      <div class="actions"><button class="b primary">Save engine settings</button></div>
    </form>`;
  const f = $<HTMLFormElement>('#f', v);
  const list = $<HTMLDataListElement>('#models', v);
  const provider = () => (new FormData(f).get('provider') as Provider);
  loadModels(provider(), list, $('#mnote', v));
  $$<HTMLInputElement>('input[name=provider]', f).forEach((r) => r.onchange = () => {
    $$('.seg2 label', f).forEach((l) => l.classList.toggle('on', l.contains(r) && r.checked));
    $<HTMLInputElement>('input[name=model]', f).value = '';
    loadModels(provider(), list, $('#mnote', v));
  });
  $('#addp', v).onclick = () => $('tbody', f).insertAdjacentHTML('beforeend', priceRow('', { input: 0, output: 0 }));
  f.addEventListener('click', (e) => { const x = (e.target as HTMLElement).closest('.rm'); if (x) x.closest('tr')!.remove(); });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const prices: Record<string, Price> = {};
    $$('tbody tr', f).forEach((tr) => {
      const [m, i, o2] = $$<HTMLInputElement>('input', tr).map((x) => x.value.trim());
      if (m) prices[m] = { input: Number(i), output: Number(o2) };
    });
    const body = {
      provider: d.get('provider'), model: String(d.get('model')).trim(), effort: d.get('effort'),
      maxTokens: Number(d.get('maxTokens')), perMinute: Number(d.get('perMinute')), guestPerDay: Number(d.get('guestPerDay')), userPerDay: Number(d.get('userPerDay')), prices,
      simModel: String(d.get('simModel') || '').trim(), simEffort: d.get('simEffort'), simMaxTokens: Number(d.get('simMaxTokens')),
      simGuestPerDay: Number(d.get('simGuestPerDay')), simUserPerDay: Number(d.get('simUserPerDay')),
    };
    try { await api('/admin/settings', { method: 'PUT', body }); toast('Saved. Nova uses ' + body.model + ' now.'); }
    catch (x) { toast(errText(x), true); }
  };
}
const priceRow = (m: string, p: Price) => `<tr><td><input value="${esc(m)}" placeholder="model id" /></td><td><input type="number" step="0.01" min="0" value="${p.input}" /></td><td><input type="number" step="0.01" min="0" value="${p.output}" /></td><td><button type="button" class="b small rm">✕</button></td></tr>`;

// ── Compare ────────────────────────────────────────────────────────────
async function compare(v: HTMLElement) {
  const o = await api<Overview>('/admin/overview');
  const lessonUrls = [...new Set(Object.values(ACAD_SOURCES).map((s) => s.url).filter((u) => !u.endsWith('.pdf')))];
  v.innerHTML = `
    <header class="ph"><h1>Compare models</h1><p>Ask the same question to up to four models, with the same official pages, and compare answers, quotes, speed and cost side by side. Each run is billed by the providers.</p></header>
    <form class="card form" id="f">
      <label>Question<input name="q" required maxlength="500" value="What are the risks of being on a ventilator?" /></label>
      <div class="grid2">
        <label>Official pages (one per line)<textarea name="urls" rows="3">https://www.nhlbi.nih.gov/health/ventilator/risks</textarea>
          <small class="muted">Pick from lesson sources: <select id="pick"><option value="">add a page…</option>${lessonUrls.map((u) => `<option>${esc(u)}</option>`).join('')}</select></small></label>
        <label>…or a drug (FDA label)<input name="drug" placeholder="e.g. amiodarone" /></label>
      </div>
      <h3>Models</h3>
      <div id="eng"></div>
      <datalist id="m-anthropic"></datalist><datalist id="m-openai"></datalist>
      <button type="button" class="b small" id="adde">+ Add a model</button>
      <div class="actions"><button class="b primary" id="run">▶ Run comparison</button></div>
    </form>
    <div id="out" class="cmp"></div>`;
  const eng = $('#eng', v);
  const row = (p: Provider, m: string, e: Effort) => `<div class="erow">
    <select class="p">${(Object.keys(PROVIDERS) as Provider[]).map((x) => `<option value="${x}" ${x === p ? 'selected' : ''}>${PROVIDERS[x]}${o.keys[x] ? '' : ' (no key)'}</option>`).join('')}</select>
    <input class="m" list="m-${p}" value="${esc(m)}" placeholder="model id" />
    <select class="e">${(['default', 'low', 'medium', 'high'] as Effort[]).map((x) => `<option ${x === e ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <button type="button" class="b small rm">✕</button></div>`;
  eng.innerHTML = row(o.settings.provider, o.settings.model, o.settings.effort) + row(o.settings.provider === 'anthropic' ? 'openai' : 'anthropic', '', 'low');
  (['anthropic', 'openai'] as Provider[]).forEach((p) => o.keys[p] && loadModels(p, $<HTMLDataListElement>(`#m-${p}`, v)));
  eng.addEventListener('change', (e) => { const s = e.target as HTMLSelectElement; if (s.classList.contains('p')) $<HTMLInputElement>('.m', s.parentElement!).setAttribute('list', 'm-' + s.value); });
  eng.addEventListener('click', (e) => { const x = (e.target as HTMLElement).closest('.rm'); if (x && $$('.erow', eng).length > 1) x.parentElement!.remove(); });
  $('#adde', v).onclick = () => { if ($$('.erow', eng).length < 4) eng.insertAdjacentHTML('beforeend', row('anthropic', '', 'low')); };
  $<HTMLSelectElement>('#pick', v).onchange = (e) => { const s = e.target as HTMLSelectElement; if (s.value) { const t = $<HTMLTextAreaElement>('textarea', v); t.value = (t.value.trim() + '\n' + s.value).trim(); s.value = ''; } };
  $<HTMLFormElement>('#f', v).onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(e.target as HTMLFormElement);
    const engines = $$('.erow', eng).map((r) => ({ provider: $<HTMLSelectElement>('.p', r).value as Provider, model: $<HTMLInputElement>('.m', r).value.trim(), effort: $<HTMLSelectElement>('.e', r).value as Effort })).filter((x) => x.model);
    if (!engines.length) { toast('Add at least one model id', true); return; }
    const out = $('#out', v);
    out.innerHTML = engines.map((x) => `<div class="ans card"><header><b>${esc(x.model)}</b><small>${PROVIDERS[x.provider]}</small></header><div class="loading"><i></i><i></i><i></i></div></div>`).join('');
    $<HTMLButtonElement>('#run', v).disabled = true;
    try {
      const r = await api<{ docs: { title: string; url: string }[]; results: AnswerOut[] }>('/admin/compare', {
        method: 'POST', timeout: 120000,
        body: { q: d.get('q'), urls: String(d.get('urls') || '').split(/\s+/).filter(Boolean), drug: String(d.get('drug') || '').trim() || undefined, engines },
      });
      const fastest = Math.min(...r.results.map((x) => x.ms ?? Infinity));
      const cheapest = Math.min(...r.results.map((x) => x.cost ?? Infinity));
      out.innerHTML = r.results.map((a) => answerCard(a, a.ms === fastest && r.results.length > 1, a.cost === cheapest && r.results.length > 1)).join('');
      $$('[data-use]', out).forEach((b) => b.onclick = async () => {
        const [provider, model, effort] = b.dataset.use!.split('|');
        try { await api('/admin/settings', { method: 'PUT', body: { provider, model, effort: engines.find((x) => x.model === model)?.effort || effort } }); toast(`Nova now uses ${model}`); }
        catch (x) { toast(errText(x), true); }
      });
    } catch (x) { out.innerHTML = `<div class="card bad"><b>Comparison failed</b><p>${esc(errText(x))}</p></div>`; }
    finally { $<HTMLButtonElement>('#run', v).disabled = false; }
  };
}

function answerCard(a: AnswerOut, fastest: boolean, cheapest: boolean) {
  if (a.error) return `<div class="ans card bad"><header><b>${esc(a.model)}</b><small>${esc(a.provider)}</small></header><p>${esc(a.error)}</p></div>`;
  const text = (a.parts || []).map((p) => esc(p.text) + p.cites.map((c) => `<sup>${c + 1}</sup>`).join('')).join('').split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const quoted = (a.sources || []).reduce((n, s) => n + s.quotes.length, 0);
  return `<div class="ans card">
    <header><b>${esc(a.model)}</b><small>${PROVIDERS[a.provider as Provider] || esc(a.provider)}</small>${fastest ? '<em class="tag">⚡ fastest</em>' : ''}${cheapest ? '<em class="tag g">💲 cheapest</em>' : ''}</header>
    <div class="stats"><span><small>Time</small><b>${((a.ms || 0) / 1000).toFixed(1)} s</b></span><span><small>Tokens in / out</small><b>${num(a.usage?.input || 0)} / ${num(a.usage?.output || 0)}</b></span><span><small>Cost</small><b>${money(a.cost)}</b></span><span><small>Verified quotes</small><b>${quoted}</b></span></div>
    <div class="txt">${a.refused ? '<p class="muted">Declined to answer.</p>' : text}${a.truncated ? '<p class="muted">(cut off at the length limit)</p>' : ''}</div>
    <details><summary>Sources and quotes</summary><ol>${(a.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>${s.quotes.map((q) => `<blockquote>${esc(q)}</blockquote>`).join('')}</li>`).join('')}</ol></details>
    <button class="b small" data-use="${esc(a.provider)}|${esc(a.model)}|low">Use this model for Nova</button>
  </div>`;
}

// ── Content ────────────────────────────────────────────────────────────
async function content(v: HTMLElement) {
  const r = await api<{ items: ContentItem[] }>('/admin/content');
  const customTracks = r.items.filter((i) => i.kind === 'track');
  v.innerHTML = `
    <header class="ph"><h1>Content</h1><p>Add Unit Academy lessons and whole new units. Every step must cite a page on an official site (NIH, CDC, FDA, Health Canada, NCSBN, CACCN, Heart &amp; Stroke, ISMP Canada, CNA or a Canadian nursing regulator). Drafts stay hidden until you publish.</p>
      <div class="ph-actions"><button class="b primary" id="nl">+ New lesson</button><button class="b" id="nt">+ New unit</button></div></header>
    <div class="card"><h3>Added content</h3>
      ${r.items.length ? `<table class="tbl"><thead><tr><th>Item</th><th>Type</th><th>Unit</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>
      ${r.items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((i) => `<tr><td><b>${esc(i.data.icon)} ${esc(i.data.title || i.data.full)}</b><br><small class="muted">${esc(i.id)}</small></td><td>${i.kind === 'track' ? 'Unit' : 'Lesson'}</td><td>${esc(i.trackId || '—')}</td>
        <td>${i.published ? '<span class="pill g">Published</span>' : '<span class="pill">Draft</span>'}</td><td><small>${new Date(i.updatedAt).toLocaleString()}<br>${esc(i.updatedBy)}</small></td>
        <td class="nowrap"><button class="b small" data-edit="${esc(i.id)}">Edit</button> <button class="b small danger" data-del="${esc(i.id)}">Delete</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Nothing added yet. The built-in lessons are below.</p>'}
    </div>
    <div class="card"><h3>Built-in units</h3><p class="muted">These ship with the app (src/data/academy.ts). Added lessons appear after them.</p>
      <div class="chips">${TRACKS.map((t) => `<span class="chip">${t.icon} ${esc(t.full)} · ${t.lessons.length} lessons</span>`).join('')}${customTracks.map((t) => `<span class="chip">${esc(t.data.icon)} ${esc(t.data.full)} · added</span>`).join('')}</div></div>`;
  const tracks = [...TRACKS.map((t) => ({ id: t.id, name: t.full })), ...customTracks.map((t) => ({ id: String(t.data.id), name: String(t.data.full) }))];
  $('#nl', v).onclick = () => lessonEditor(v, tracks, null);
  $('#nt', v).onclick = () => trackEditor(v, null);
  $$('[data-edit]', v).forEach((b) => b.onclick = () => {
    const it = r.items.find((i) => i.id === b.dataset.edit)!;
    if (it.kind === 'lesson') lessonEditor(v, tracks, it); else trackEditor(v, it);
  });
  $$('[data-del]', v).forEach((b) => b.onclick = async () => {
    if (!confirm('Delete this item? Nurses will stop seeing it.')) return;
    try { await api('/admin/content/' + encodeURIComponent(b.dataset.del!), { method: 'DELETE' }); toast('Deleted'); route(); } catch (e) { toast(errText(e), true); }
  });
}

const STEP_KINDS: Record<Step['k'], string> = { card: '📄 Learn card', mcq: '🩺 Question', order: '🔢 Put in order', sort: '🗂️ Sort it' };
const blankStep = (k: Step['k']): Step => ({
  card: { k: 'card', icon: '💡', title: '', body: '', src: '' },
  mcq: { k: 'mcq', q: '', opts: ['', '', '', ''], a: 0, why: '', src: '' },
  order: { k: 'order', q: '', items: ['', '', ''], why: '', src: '' },
  sort: { k: 'sort', q: '', bins: ['', ''], items: [['', 0], ['', 1], ['', 0]], why: '', src: '' },
} as Record<Step['k'], Step>)[k];

function stepForm(s: Step, i: number) {
  const src = `<label>Official source link<input data-f="src" value="${esc(s.src)}" placeholder="https://www.nhlbi.nih.gov/health/…" /></label>`;
  const head = `<header><b>${i + 1}. ${STEP_KINDS[s.k]}</b><span><button type="button" class="b small" data-up="${i}">↑</button><button type="button" class="b small" data-down="${i}">↓</button><button type="button" class="b small danger" data-rm="${i}">✕</button></span></header>`;
  let body = '';
  if (s.k === 'card') body = `<div class="grid-icon"><label>Icon<input data-f="icon" value="${esc(s.icon)}" maxlength="8" /></label><label>Title<input data-f="title" value="${esc(s.title)}" maxlength="80" /></label></div>
    <label>Text<textarea data-f="body" rows="3" maxlength="900">${esc(s.body)}</textarea></label>
    <label>Bullet points (one per line, optional)<textarea data-f="points" rows="3">${esc((s.points || []).join('\n'))}</textarea></label>`;
  if (s.k === 'mcq') body = `<label>Question<textarea data-f="q" rows="2">${esc(s.q)}</textarea></label>
    <div class="opts">${s.opts.map((o, k) => `<label class="opt"><input type="radio" name="a${i}" value="${k}" ${s.a === k ? 'checked' : ''} data-f="a" title="Right answer" /><input data-f="opt" data-k="${k}" value="${esc(o)}" placeholder="Option ${'ABCD'[k]}${k > 1 ? ' (optional)' : ''}" /></label>`).join('')}</div>
    <small class="muted">Tick the right answer.</small>
    <label>Why (shown after answering)<textarea data-f="why" rows="2">${esc(s.why)}</textarea></label>`;
  if (s.k === 'order') body = `<label>Instruction<input data-f="q" value="${esc(s.q)}" /></label>
    <label>Steps in the correct order (one per line; the app shuffles them)<textarea data-f="items" rows="5">${esc(s.items.join('\n'))}</textarea></label>
    <label>Why<textarea data-f="why" rows="2">${esc(s.why)}</textarea></label>`;
  if (s.k === 'sort') body = `<label>Instruction<input data-f="q" value="${esc(s.q)}" /></label>
    <div class="grid2"><label>Bin A<input data-f="bin0" value="${esc(s.bins[0])}" /></label><label>Bin B<input data-f="bin1" value="${esc(s.bins[1])}" /></label></div>
    <label>Items: one per line, ending in " | A" or " | B"<textarea data-f="sitems" rows="5">${esc(s.items.map(([t, b]) => `${t} | ${b ? 'B' : 'A'}`).join('\n'))}</textarea></label>
    <label>Why<textarea data-f="why" rows="2">${esc(s.why)}</textarea></label>`;
  return `<div class="step k-${s.k}" data-i="${i}">${head}${body}${src}</div>`;
}

function readStep(el: HTMLElement, k: Step['k']): Step {
  const f = (n: string) => ($<HTMLInputElement>(`[data-f="${n}"]`, el)?.value ?? '').trim();
  const lines = (n: string) => f(n).split('\n').map((x) => x.trim()).filter(Boolean);
  const src = f('src');
  if (k === 'card') { const points = lines('points'); return { k, icon: f('icon'), title: f('title'), body: f('body'), ...(points.length ? { points } : {}), src }; }
  if (k === 'mcq') {
    const all = $$<HTMLInputElement>('[data-f="opt"]', el).map((x) => x.value.trim());
    const checked = Number($<HTMLInputElement>('[data-f="a"]:checked', el)?.value ?? 0);
    const kept = all.map((t, i) => ({ t, i })).filter((x) => x.t);
    return { k, q: f('q'), opts: kept.map((x) => x.t), a: Math.max(0, kept.findIndex((x) => x.i === checked)), why: f('why'), src };
  }
  if (k === 'order') return { k, q: f('q'), items: lines('items'), why: f('why'), src };
  const items = lines('sitems').map((l) => { const m = l.match(/^(.*?)\s*\|\s*([AB])$/i); return [m ? m[1] : l, m && m[2].toUpperCase() === 'B' ? 1 : 0] as [string, 0 | 1]; });
  return { k: 'sort', q: f('q'), bins: [f('bin0'), f('bin1')], items, why: f('why'), src };
}

function lessonEditor(v: HTMLElement, tracks: { id: string; name: string }[], it: ContentItem | null) {
  const d = (it?.data || { id: '', title: '', icon: '📘', blurb: '', steps: [blankStep('card')] }) as { id: string; title: string; icon: string; blurb: string; steps: Step[] };
  let steps: Step[] = JSON.parse(JSON.stringify(d.steps));
  v.innerHTML = `
    <header class="ph"><h1>${it ? 'Edit lesson' : 'New lesson'}</h1><p>Write in plain words for a tired nurse. Each step cites the official page it came from.</p>
      <div class="ph-actions"><button class="b" id="back">← Back</button></div></header>
    <form class="card form" id="f">
      <div class="grid2">
        <label>Unit<select name="trackId">${tracks.map((t) => `<option value="${esc(t.id)}" ${it?.trackId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        <label>Lesson id<input name="id" value="${esc(d.id)}" ${it ? 'readonly' : ''} pattern="[a-z0-9][a-z0-9\\-]{1,40}" placeholder="e.g. icu-chest-tubes" required /></label>
      </div>
      <div class="grid-icon"><label>Icon<input name="icon" value="${esc(d.icon)}" maxlength="8" /></label><label>Title<input name="title" value="${esc(d.title)}" maxlength="60" required /></label></div>
      <label>Short description<input name="blurb" value="${esc(d.blurb)}" maxlength="120" required /></label>
      <h3>Steps</h3>
      <div id="steps"></div>
      <div class="addsteps">${(Object.keys(STEP_KINDS) as Step['k'][]).map((k) => `<button type="button" class="b small" data-add="${k}">+ ${STEP_KINDS[k]}</button>`).join('')}</div>
      <div class="actions"><label class="check"><input type="checkbox" name="published" ${it?.published ? 'checked' : ''}/> Published (visible to nurses)</label><button class="b primary">Save lesson</button></div>
      <p id="err" class="errline"></p>
    </form>`;
  const host = $('#steps', v);
  const sync = () => { steps = $$('.step', host).map((el, i) => readStep(el, steps[i].k)); };
  const draw = () => { host.innerHTML = steps.map(stepForm).join(''); };
  draw();
  $('#back', v).onclick = () => route();
  $$('[data-add]', v).forEach((b) => b.onclick = () => { sync(); steps.push(blankStep(b.dataset.add as Step['k'])); draw(); host.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  host.onclick = (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-up],[data-down],[data-rm]');
    if (!t) return;
    sync();
    const i = Number(t.dataset.up ?? t.dataset.down ?? t.dataset.rm);
    if (t.dataset.rm !== undefined) steps.splice(i, 1);
    else { const j = t.dataset.up !== undefined ? i - 1 : i + 1; if (j >= 0 && j < steps.length) [steps[i], steps[j]] = [steps[j], steps[i]]; }
    draw();
  };
  $<HTMLFormElement>('#f', v).onsubmit = async (e) => {
    e.preventDefault(); sync();
    const fd = new FormData(e.target as HTMLFormElement);
    const id = String(fd.get('id')).trim();
    const data = { id, title: String(fd.get('title')).trim(), icon: String(fd.get('icon')).trim(), blurb: String(fd.get('blurb')).trim(), steps };
    try {
      await api('/admin/content/' + encodeURIComponent('lesson:' + id), { method: 'PUT', body: { kind: 'lesson', trackId: fd.get('trackId'), published: fd.get('published') === 'on', data } });
      toast('Lesson saved'); location.hash = 'content'; route();
    } catch (x) { $('#err', v).textContent = '⚠️ ' + errText(x); }
  };
}

function trackEditor(v: HTMLElement, it: ContentItem | null) {
  const d = (it?.data || { id: '', name: '', full: '', icon: '🏥', color: '#2ee6c5', tagline: '', bridge: { title: 'Coming from another unit?', points: [] }, meds: [], lessons: [] }) as {
    id: string; name: string; full: string; icon: string; color: string; tagline: string; bridge: { title: string; points: string[] }; meds: { name: string; icon: string; ids: string[] }[]; lessons: unknown[];
  };
  v.innerHTML = `
    <header class="ph"><h1>${it ? 'Edit unit' : 'New unit'}</h1><p>A new Academy unit (for example Hemodialysis or Emergency). Save it, then add lessons to it with "New lesson".</p>
      <div class="ph-actions"><button class="b" id="back">← Back</button></div></header>
    <form class="card form" id="f">
      <div class="grid2"><label>Unit id<input name="id" value="${esc(d.id)}" ${it ? 'readonly' : ''} pattern="[a-z0-9][a-z0-9\\-]{1,40}" placeholder="e.g. er" required /></label>
        <label>Short name<input name="name" value="${esc(d.name)}" maxlength="30" placeholder="ER" required /></label></div>
      <div class="grid-icon"><label>Icon<input name="icon" value="${esc(d.icon)}" maxlength="8" /></label><label>Full name<input name="full" value="${esc(d.full)}" maxlength="60" placeholder="Emergency Department" required /></label></div>
      <div class="grid2"><label>Tagline<input name="tagline" value="${esc(d.tagline)}" maxlength="140" required /></label><label>Colour<input name="color" type="color" value="${esc(d.color)}" /></label></div>
      <label>"Coming from another unit?" points (one per line)<textarea name="bridge" rows="4">${esc(d.bridge.points.join('\n'))}</textarea></label>
      <label>Drug groups: one per line as "icon Name: drug-id, drug-id" (ids from the Drug Library)<textarea name="meds" rows="4" placeholder="💉 Pressors: norepinephrine, epinephrine">${esc(d.meds.map((g) => `${g.icon} ${g.name}: ${g.ids.join(', ')}`).join('\n'))}</textarea></label>
      <div class="actions"><label class="check"><input type="checkbox" name="published" ${it?.published ? 'checked' : ''}/> Published</label><button class="b primary">Save unit</button></div>
      <p id="err" class="errline"></p>
    </form>`;
  $('#back', v).onclick = () => route();
  $<HTMLFormElement>('#f', v).onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const g = (k: string) => String(fd.get(k) || '').trim();
    const meds = g('meds').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^(\S+)\s+([^:]+):\s*(.*)$/);
      return m ? { icon: m[1], name: m[2].trim(), ids: m[3].split(',').map((x) => x.trim()).filter(Boolean) } : { icon: '💊', name: l, ids: [] };
    });
    const data = { id: g('id'), name: g('name'), full: g('full'), icon: g('icon'), color: g('color'), tagline: g('tagline'), bridge: { title: 'Coming from another unit?', points: g('bridge').split('\n').map((x) => x.trim()).filter(Boolean) }, meds, lessons: d.lessons };
    try {
      await api('/admin/content/' + encodeURIComponent('track:' + data.id), { method: 'PUT', body: { kind: 'track', published: fd.get('published') === 'on', data } });
      toast('Unit saved'); location.hash = 'content'; route();
    } catch (x) { $('#err', v).textContent = '⚠️ ' + errText(x); }
  };
}

// ── Users ──────────────────────────────────────────────────────────────
async function users(v: HTMLElement, q = '', next?: string) {
  const r = await api<{ users: UserRow[]; next?: string }>(`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(next ? { next } : {}) })}`);
  const self = me()?.sub;
  v.innerHTML = `
    <header class="ph"><h1>Nurses</h1><p>Accounts of nurses who signed in. Guests play without an account and aren't listed.</p></header>
    <div class="card">
      <form id="s" class="search"><input name="q" value="${esc(q)}" placeholder="Search by email (starts with…)" /><button class="b">Search</button></form>
      <table class="tbl"><thead><tr><th>Nurse</th><th>Joined</th><th>Progress</th><th>Status</th><th></th></tr></thead><tbody>
      ${r.users.map((u) => `<tr class="${u.enabled ? '' : 'off'}">
        <td><b>${esc(u.email || u.username)}</b>${u.admin ? ' <span class="pill v">admin</span>' : ''}${u.progress?.name ? `<br><small class="muted">plays as ${esc(u.progress.name)}</small>` : ''}</td>
        <td><small>${u.created ? new Date(u.created).toLocaleDateString() : '—'}</small></td>
        <td>${u.progress ? `<small>${num(u.progress.xp)} XP · ${u.progress.shifts} shifts · ${u.progress.lessons} lessons<br><span class="muted">synced ${new Date(u.progress.updatedAt).toLocaleDateString()}</span></small>` : '<small class="muted">no saved progress</small>'}</td>
        <td>${u.enabled ? '<span class="pill g">Active</span>' : '<span class="pill r">Disabled</span>'} <small class="muted">${esc(u.status.toLowerCase().replace(/_/g, ' '))}</small></td>
        <td class="nowrap">${u.sub === self ? '<small class="muted">you</small>' : `
          <button class="b small" data-act="enabled" data-v="${!u.enabled}" data-u="${esc(u.username)}" data-sub="${esc(u.sub)}">${u.enabled ? 'Disable' : 'Enable'}</button>
          <button class="b small" data-act="admin" data-v="${!u.admin}" data-u="${esc(u.username)}" data-sub="${esc(u.sub)}">${u.admin ? 'Remove admin' : 'Make admin'}</button>
          <button class="b small" data-act="resetProgress" data-v="true" data-u="${esc(u.username)}" data-sub="${esc(u.sub)}">Reset progress</button>
          <button class="b small danger" data-act="delete" data-v="true" data-u="${esc(u.username)}" data-sub="${esc(u.sub)}">Delete</button>`}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No nurses found.</td></tr>'}
      </tbody></table>
      ${r.next ? '<button class="b small" id="more">Next page →</button>' : ''}
    </div>`;
  $<HTMLFormElement>('#s', v).onsubmit = (e) => { e.preventDefault(); users(v, String(new FormData(e.target as HTMLFormElement).get('q') || '').trim()); };
  if (r.next) $('#more', v).onclick = () => users(v, q, r.next);
  $$('[data-act]', v).forEach((b) => b.onclick = async () => {
    const act = b.dataset.act!, who = b.dataset.u!;
    const warn: Record<string, string> = { delete: `Delete ${who}'s account and progress? This can't be undone.`, resetProgress: `Erase ${who}'s saved progress?`, enabled: b.dataset.v === 'false' ? `Disable ${who}? They'll be signed out everywhere.` : '' };
    if (warn[act] && !confirm(warn[act])) return;
    try { await api('/admin/users/' + encodeURIComponent(who), { method: 'POST', body: { [act]: b.dataset.v === 'true', sub: b.dataset.sub } }); toast('Done'); users(v, q); }
    catch (e) { toast(errText(e), true); }
  });
}

// ── Usage ──────────────────────────────────────────────────────────────
async function usage(v: HTMLElement) {
  const r = await api<{ rows: UsageRow[] }>('/admin/usage?days=30');
  const tot = r.rows.reduce((a, x) => ({ q: a.q + x.questions, c: a.c + (x.cost || 0), i: a.i + x.input, o: a.o + x.output }), { q: 0, c: 0, i: 0, o: 0 });
  const byModel = new Map<string, { q: number; c: number }>();
  const label = (x: UsageRow) => `${x.provider === 'openai' ? 'OpenAI' : 'Claude'} · ${x.model}`;
  r.rows.forEach((x) => { const m = byModel.get(label(x)) || { q: 0, c: 0 }; byModel.set(label(x), { q: m.q + x.questions, c: m.c + (x.cost || 0) }); });
  v.innerHTML = `
    <header class="ph"><h1>Usage &amp; cost</h1><p>Last 30 days, including model comparisons. Costs are estimates from the prices on the AI engine page; your provider's bill is the real figure.</p></header>
    <div class="tiles">
      <div class="tile"><small>Questions</small><b>${num(tot.q)}</b></div>
      <div class="tile"><small>Estimated cost</small><b>${money(tot.c)}</b></div>
      <div class="tile"><small>Tokens in</small><b>${num(tot.i)}</b></div>
      <div class="tile"><small>Tokens out</small><b>${num(tot.o)}</b></div>
    </div>
    <div class="card"><h3>By model</h3><table class="tbl"><thead><tr><th>Model</th><th class="r">Questions</th><th class="r">Cost</th></tr></thead><tbody>
      ${[...byModel.entries()].map(([m, x]) => `<tr><td><code>${esc(m)}</code></td><td class="r">${num(x.q)}</td><td class="r">${money(x.c)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No questions yet.</td></tr>'}</tbody></table></div>
    <div class="card"><h3>By day</h3><table class="tbl"><thead><tr><th>Date</th><th>Model</th><th class="r">Questions</th><th class="r">Tokens in / out</th><th class="r">Cost</th></tr></thead><tbody>
      ${r.rows.map((x) => `<tr><td>${x.date}</td><td><code>${esc(label(x))}</code></td><td class="r">${num(x.questions)}</td><td class="r">${num(x.input)} / ${num(x.output)}</td><td class="r">${money(x.cost)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No questions yet.</td></tr>'}</tbody></table></div>`;
}

boot();
