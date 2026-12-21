// The operations side of the admin dashboard: health at a glance, the AI budget, the app's
// switches, live co-op rooms, community moderation, content reports, the log and performance.
import { api } from '../net/api';
import {
  $, $$, esc, money, num, pct, msTxt, day, ago, when, toast, errText, saveSettings, switchRow, wireSwitches, download, json,
  bars, lines, meter, spark, hbars, FEATURES, FEATURE_LABEL, FEATURE_COLOR, SERIES, STATUS,
  type Overview, type Settings, type LogEntry, type SpendRow, type MetricRow, type Feature,
} from './kit';

type View = (v: HTMLElement, arg?: string) => Promise<void | (() => void)>;
const settingsNow = async () => (await api<Overview>('/admin/overview')).settings;
const hourLabel = (h: string) => `${h}:00`;
const shortDate = (d: string) => d.slice(5);
const lastDays = (n: number) => Array.from({ length: n }, (_, i) => day(new Date(Date.now() - (n - 1 - i) * 86400_000)));

interface Health {
  at: string; keys: Record<string, boolean>;
  switches: { maintenance: boolean; tutor: boolean; cases: boolean; coop: boolean; chat: boolean; voice: boolean; flags: boolean; modMode: string };
  requests: { total: number; e5: number; errorRate: number; avgMs: number; perHour: { date: string; hour: string; n: number; e5: number; e4: number; ms: number }[] };
  app: { loads: number; avgLoadMs: number };
  spend: {
    today: number; month: number; calls: number; fails: number; byFeature: { feature: Feature; usd: number; calls: number; fail: number; cap: number }[];
    dailyCap: number; monthlyCap: number; warnPct: number; warning: boolean; saverOn: boolean; saverModel: string; unpriced: string[];
  };
  rooms: { open: number; running: number; nurses: number };
  flags: { open: number };
  moderation: { banned: number; withStrikes: number };
  recentErrors: LogEntry[];
}

// ── Overview ───────────────────────────────────────────────────────────
export const overview: View = async (v) => {
  const draw = async () => {
    const h = await api<Health>('/admin/health');
    const s = h.spend;
    const alerts: string[] = [];
    if (h.switches.maintenance) alerts.push(`<div class="alert warning">🛠️ <b>Maintenance mode is on.</b> Nurses see a notice; AI features and co-op are paused. <a href="#app">Switch it off</a></div>`);
    if (s.dailyCap && s.today >= s.dailyCap) alerts.push(`<div class="alert critical">⛔ <b>Today's AI budget is used up.</b> AI features are paused until midnight UTC. <a href="#budget">Raise the cap</a></div>`);
    else if (s.warning) alerts.push(`<div class="alert warning">⚠️ <b>AI spend is past ${s.warnPct}% of a cap.</b> ${s.saverOn ? `The saver model (<code>${esc(s.saverModel)}</code>) is answering now.` : 'Set a saver model to cut costs automatically.'} <a href="#budget">Budget</a></div>`);
    if (s.unpriced.length) alerts.push(`<div class="alert warning">💲 <b>No price for ${s.unpriced.map((m) => `<code>${esc(m)}</code>`).join(', ')}.</b> Their cost counts as $0, so the budget can't see it. <a href="#engine">Add prices</a></div>`);
    if (!Object.values(h.keys).some(Boolean)) alerts.push(`<div class="alert critical">🔑 <b>No AI key is set.</b> Live cases and Nova can't run. See the README, "Set the AI keys".</div>`);
    if (h.requests.errorRate > 0.02 && h.requests.total > 50) alerts.push(`<div class="alert critical">🔥 <b>${pct(h.requests.errorRate)} of requests failed</b> in the last 24 hours. <a href="#logs?level=error">See the errors</a></div>`);
    const ph = h.requests.perHour;
    v.innerHTML = `
      <header class="ph"><h1>Overview</h1><p>Health of the app over the last 24 hours. Refreshes every 30 seconds.</p>
        <div class="ph-actions"><span class="live-dot" title="Auto-refresh on"></span><small class="muted">Updated ${new Date(h.at).toLocaleTimeString()}</small><button class="b small" id="rf">↻ Refresh</button></div></header>
      ${alerts.join('') || '<div class="alert good">✓ <b>All systems normal.</b> No alerts right now.</div>'}
      <div class="tiles">
        <div class="tile"><small>Requests (24 h)</small><b>${num(h.requests.total)}</b>${spark(ph.map((x) => x.n))}</div>
        <div class="tile"><small>Server errors</small><b class="${h.requests.e5 ? 'warn-t' : ''}">${num(h.requests.e5)} <em>${pct(h.requests.errorRate)}</em></b>${spark(ph.map((x) => x.e5), STATUS.critical)}</div>
        <div class="tile"><small>Avg response</small><b>${msTxt(h.requests.avgMs)}</b>${spark(ph.map((x) => x.ms), SERIES[2])}</div>
        <div class="tile"><small>App load (today)</small><b>${h.app.loads ? msTxt(h.app.avgLoadMs) : '—'}</b><span class="muted small">${num(h.app.loads)} visits</span></div>
        <div class="tile"><small>AI spend today</small><b>${money(s.today)}</b><span class="muted small">${num(s.calls)} calls · ${num(s.fails)} failed</span></div>
        <div class="tile"><small>AI spend this month</small><b>${money(s.month)}</b><span class="muted small">${s.monthlyCap ? `cap ${money(s.monthlyCap)}` : 'no cap'}</span></div>
        <div class="tile"><small>Co-op shifts</small><b>${h.rooms.running} <em>running</em></b><span class="muted small">${h.rooms.open} open · ${h.rooms.nurses} nurses</span></div>
        <div class="tile"><small>Needs review</small><b>${h.flags.open} <em>reports</em></b><span class="muted small">${h.moderation.banned} banned · ${h.moderation.withStrikes} with warnings</span></div>
      </div>
      <div class="grid-2col">
        <div class="card"><h3>Budget</h3>${meter(s.today, s.dailyCap, s.warnPct, 'today')}${meter(s.month, s.monthlyCap, s.warnPct, 'this month')}
          <h3 class="sub">Today by feature</h3>
          ${hbars(FEATURES.map((f) => { const x = s.byFeature.find((y) => y.feature === f); return { name: FEATURE_LABEL[f], color: FEATURE_COLOR[f], value: x?.usd || 0, note: `${num(x?.calls || 0)} calls${x?.cap ? ` · cap ${money(x.cap)}` : ''}` }; }), money)}
        </div>
        <div class="card"><h3>Switches</h3><div class="switches" id="sw">
          ${switchRow('maintenance', h.switches.maintenance, '🛠️ Maintenance', 'Pause AI and co-op; show a notice', true)}
          ${switchRow('tutorEnabled', h.switches.tutor, '💬 Ask Nova', 'The AI tutor')}
          ${switchRow('simEnabled', h.switches.cases, '🩺 Live cases', 'AI-written shifts')}
          ${switchRow('coopEnabled', h.switches.coop, '👥 Co-op shifts', 'Nurses playing together')}
          ${switchRow('chatEnabled', h.switches.chat, '💭 Team chat', 'Typed messages in co-op')}
          ${switchRow('voiceEnabled', h.switches.voice, '🎙️ Voice messages', 'Walkie-talkie clips')}
          ${switchRow('flagsEnabled', h.switches.flags, '⚑ Content reports', 'Nurses flag wrong content')}
        </div><p class="muted small">Moderation: <b>${esc(h.switches.modMode)}</b> · <a href="#moderation">change</a></p></div>
      </div>
      <div class="card"><h3>Requests per hour <small class="muted">UTC, last 24 hours</small></h3>
        ${bars([{ name: 'OK', color: SERIES[0], values: ph.map((x) => x.n - x.e5 - x.e4) }, { name: 'Client errors (4xx)', color: SERIES[3], values: ph.map((x) => x.e4) }, { name: 'Server errors (5xx)', color: SERIES[1], values: ph.map((x) => x.e5) }], { labels: ph.map((x) => hourLabel(x.hour)), every: 3 })}
      </div>
      <div class="card"><h3>Response time <small class="muted">average per hour</small></h3>
        ${lines([{ name: 'Avg response', color: SERIES[2], values: ph.map((x) => x.ms) }], { labels: ph.map((x) => hourLabel(x.hour)), fmt: msTxt, every: 3, height: 160 })}
      </div>
      <div class="card"><h3>Recent errors <small class="muted">today</small></h3>${logTable(h.recentErrors)}<a class="b small" href="#logs?level=error">All errors →</a></div>`;
    $('#rf', v).onclick = () => void draw();
    wireSwitches($('#sw', v));
    wireLogRows(v);
  };
  await draw();
  const t = window.setInterval(() => { if (!document.hidden && !v.querySelector('input:focus')) void draw().catch(() => {}); }, 30_000);
  return () => clearInterval(t);
};

// ── Budget & spend ─────────────────────────────────────────────────────
export const budget: View = async (v) => {
  const [s, sp] = await Promise.all([settingsNow(), api<{ rows: SpendRow[]; top: SpendRow[]; month: number; saved: { date: string; kind: string; n: number; usd: number }[] }>('/admin/spend?days=30')]);
  const days = lastDays(30);
  const at = (d: string, k: string) => sp.rows.find((r) => r.date === d && r.key === k);
  const today = day();
  const todayAll = at(today, 'ALL')?.usd || 0;
  const dom = new Date().getUTCDate();
  const dim = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 0)).getUTCDate();
  const projected = dom ? (sp.month / dom) * dim : 0;
  const last7 = days.slice(-7).reduce((a, d) => a + (at(d, 'ALL')?.usd || 0), 0) / 7;
  const totalCalls = days.reduce((a, d) => a + (at(d, 'ALL')?.calls || 0), 0);
  const totalUsd = days.reduce((a, d) => a + (at(d, 'ALL')?.usd || 0), 0);
  const fails = days.reduce((a, d) => a + (at(d, 'ALL')?.fail || 0), 0);
  v.innerHTML = `
    <header class="ph"><h1>Budget &amp; spend</h1><p>Every AI call is metered against these caps before it runs. Past the warning line the saver model takes over; at a cap, that AI feature pauses until the day (UTC) or month resets. Costs are estimates from the model prices on the AI engine page.</p>
      <div class="ph-actions"><button class="b danger" id="stop">⛔ Stop all AI now</button><button class="b small" id="csv">⬇ Export CSV</button></div></header>
    <div class="tiles">
      <div class="tile"><small>Today</small><b>${money(todayAll)}</b>${spark(days.map((d) => at(d, 'ALL')?.usd || 0))}</div>
      <div class="tile"><small>This month</small><b>${money(sp.month)}</b><span class="muted small">projected ${money(projected)}</span></div>
      <div class="tile"><small>7-day average</small><b>${money(last7)}<em>/day</em></b></div>
      <div class="tile"><small>Avg cost per call</small><b>${money(totalCalls ? totalUsd / totalCalls : 0)}</b><span class="muted small">${num(totalCalls)} calls in 30 d</span></div>
      <div class="tile"><small>Saved by reuse (30 d)</small><b>${money(sp.saved.reduce((a, r) => a + r.usd, 0))}</b><span class="muted small">${num(sp.saved.filter((r) => r.kind === 'guide').reduce((a, r) => a + r.n, 0))} guides, ${num(sp.saved.filter((r) => r.kind === 'case').reduce((a, r) => a + r.n, 0))} case steps reused</span></div>
      <div class="tile"><small>Failed calls (30 d)</small><b>${num(fails)}</b><span class="muted small">${totalCalls ? pct(fails / totalCalls) : '—'}</span></div>
    </div>
    <div class="grid-2col">
      <div class="card"><h3>Against the caps</h3>${meter(todayAll, s.budgetDailyUsd, s.budgetWarnPct, 'today')}${meter(sp.month, s.budgetMonthlyUsd, s.budgetWarnPct, 'this month')}
        ${s.budgetMonthlyUsd && projected > s.budgetMonthlyUsd ? `<div class="alert warning">📈 At this pace the month ends near <b>${money(projected)}</b>, above the ${money(s.budgetMonthlyUsd)} cap: AI would pause before the month is out.</div>` : ''}
      </div>
      <div class="card"><h3>Today by feature</h3><table class="tbl"><thead><tr><th>Feature</th><th class="r">Calls</th><th class="r">Failed</th><th class="r">Spend</th><th class="r">Daily cap</th></tr></thead><tbody>
        ${FEATURES.map((f) => { const r = at(today, f); const cap = s.featureDailyUsd[f] || 0; return `<tr><td><i class="sw-dot" style="background:${FEATURE_COLOR[f]}"></i>${FEATURE_LABEL[f]}</td><td class="r">${num(r?.calls || 0)}</td><td class="r">${num(r?.fail || 0)}</td><td class="r">${money(r?.usd || 0)}</td><td class="r">${cap ? money(cap) + (r && r.usd >= cap ? ' ⛔' : '') : '<span class="muted">none</span>'}</td></tr>`; }).join('')}
      </tbody></table></div>
    </div>
    <div class="card"><h3>Daily spend <small class="muted">last 30 days, by feature</small></h3>
      ${bars(FEATURES.map((f) => ({ name: FEATURE_LABEL[f], color: FEATURE_COLOR[f], values: days.map((d) => at(d, f)?.usd || 0) })), { labels: days.map(shortDate), fmt: money, every: 5, line: s.budgetDailyUsd ? { value: s.budgetDailyUsd, label: `daily cap ${money(s.budgetDailyUsd)}` } : undefined })}
    </div>
    <form class="card form" id="f">
      <h3>Caps</h3>
      <div class="grid3">
        <label>Daily cap, all AI (US$)<input name="budgetDailyUsd" type="number" step="0.01" min="0" value="${s.budgetDailyUsd}" /><small class="muted">0 = no cap</small></label>
        <label>Monthly cap (US$)<input name="budgetMonthlyUsd" type="number" step="0.01" min="0" value="${s.budgetMonthlyUsd}" /></label>
        <label>Warning line (% of a cap)<input name="budgetWarnPct" type="number" min="10" max="100" value="${s.budgetWarnPct}" /></label>
      </div>
      <label>Saver model <small class="muted">used for Nova and cases once spend passes the warning line. Empty = keep the usual models.</small><input name="saverModel" list="pricedModels" value="${esc(s.saverModel)}" placeholder="e.g. claude-haiku-5-5" autocomplete="off" /></label>
      <datalist id="pricedModels">${Object.keys(s.prices).map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
      <h3>Per feature, per day <small class="muted">0 = only the overall caps apply</small></h3>
      <div class="grid3">${FEATURES.map((f) => `<label>${FEATURE_LABEL[f]} (US$)<input name="f_${f}" type="number" step="0.01" min="0" value="${s.featureDailyUsd[f] || 0}" /></label>`).join('')}</div>
      <h3>Per person, per day <small class="muted">stops one nurse or one guest device from using up everyone's budget</small></h3>
      <div class="grid3">
        <label>Signed-in nurse (US$)<input name="userDailyUsd" type="number" step="0.01" min="0" value="${s.userDailyUsd}" /></label>
        <label>Guest device (US$)<input name="guestDailyUsd" type="number" step="0.01" min="0" value="${s.guestDailyUsd}" /></label>
      </div>
      <div class="actions"><button class="b primary">Save budget</button></div>
    </form>
    <div class="card"><h3>Top spenders today</h3>
      ${sp.top.length ? `<table class="tbl"><thead><tr><th>Who</th><th class="r">Calls</th><th class="r">Spend</th><th class="r">Share of today</th><th></th></tr></thead><tbody>
      ${sp.top.map((r) => { const who = r.key.slice(2); const isUser = who.startsWith('u:'); return `<tr><td>${isUser ? '👩‍⚕️ Nurse' : '📱 Guest device'} <code>${esc(who.slice(2, 14))}…</code></td><td class="r">${num(r.calls)}</td><td class="r">${money(r.usd)}</td><td class="r">${todayAll ? pct(r.usd / todayAll) : '—'}</td><td>${isUser ? `<button class="b small" data-nurse="${esc(who.slice(2))}">Details</button>` : ''}</td></tr>`; }).join('')}</tbody></table>`
      : '<p class="muted">No AI calls today yet.</p>'}
    </div>`;
  const f = $<HTMLFormElement>('#f', v);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const n = (k: string) => Math.max(0, Number(d.get(k)) || 0);
    await saveSettings({
      budgetDailyUsd: n('budgetDailyUsd'), budgetMonthlyUsd: n('budgetMonthlyUsd'), budgetWarnPct: Math.min(100, Math.max(10, n('budgetWarnPct'))),
      saverModel: String(d.get('saverModel') || '').trim(), userDailyUsd: n('userDailyUsd'), guestDailyUsd: n('guestDailyUsd'),
      featureDailyUsd: Object.fromEntries(FEATURES.map((x) => [x, n('f_' + x)])) as Record<Feature, number>,
    }, 'Budget saved. It applies within 30 seconds.');
  };
  $('#stop', v).onclick = async () => {
    if (!confirm('Switch off Ask Nova and live cases, and moderate chat with the word list only? Nothing calls the AI after this (admin tests excepted).')) return;
    if (await saveSettings({ tutorEnabled: false, simEnabled: false, modMode: 'words' }, 'All AI features are off.')) location.hash = 'overview';
  };
  $('#csv', v).onclick = () => download(`mycoolnurse-spend-${today}.csv`, 'date,key,usd,calls,failed,input_tokens,output_tokens\n' + sp.rows.map((r) => [r.date, r.key, r.usd.toFixed(6), r.calls, r.fail, r.input, r.output].join(',')).join('\n'), 'text/csv');
  wireNurseButtons(v);
};

// ── App & features ─────────────────────────────────────────────────────
export const app: View = async (v) => {
  const s = await settingsNow();
  v.innerHTML = `
    <header class="ph"><h1>App &amp; features</h1><p>Switch features on and off for everyone, post a notice on the home screen, and set limits for co-op shifts and the log. Changes reach the app within 30 seconds.</p></header>
    <div class="card"><h3>Features</h3><div class="switches" id="sw">
      ${switchRow('maintenance', s.maintenance, '🛠️ Maintenance mode', 'Nurses see a notice; AI features and co-op pause. Admins still get through.', true)}
      ${switchRow('tutorEnabled', s.tutorEnabled, '💬 Ask Nova', 'The AI tutor and its illustrated guides')}
      ${switchRow('simEnabled', s.simEnabled, '🩺 Live cases', 'AI-written patients in shifts')}
      ${switchRow('coopEnabled', s.coopEnabled, '👥 Co-op shifts', 'Starting and joining shifts with friends')}
      ${switchRow('chatEnabled', s.chatEnabled, '💭 Team chat', 'Typed messages in co-op (one-tap phrases stay on)')}
      ${switchRow('voiceEnabled', s.voiceEnabled, '🎙️ Voice messages', 'Walkie-talkie clips. They aren\'t AI-checked: teammates can report them.')}
      ${switchRow('contentCache', s.contentCache, '♻️ Reuse AI content', 'Guides and cases already made are shown again instead of paid for again. A nurse never gets the same case twice. Reports of wrong content remove it at once.')}
      ${switchRow('flagsEnabled', s.flagsEnabled, '⚑ Content reports', '"Report a problem" buttons')}
    </div></div>
    <form class="card form" id="f">
      <h3>Home screen notice</h3>
      <label>Announcement <small class="muted">shown on everyone's home screen; empty = none</small><input name="announcement" maxlength="200" value="${esc(s.announcement)}" placeholder="e.g. 🎉 New: co-op shifts! Invite a friend." /></label>
      <h3>Co-op shifts</h3>
      <div class="grid3">
        <label>Nurses per shift<input name="maxRoomSize" type="number" min="2" max="6" value="${s.maxRoomSize}" /><small class="muted">2 to 6. Each nurse opens two beds (up to 8).</small></label>
        <label>Shifts running at once<input name="maxRooms" type="number" min="1" max="500" value="${s.maxRooms}" /><small class="muted">Caps the AI load from co-op.</small></label>
      </div>
      <h3>Saved AI content</h3>
      <div class="grid3"><label>Keep guides and cases for (days)<input name="cacheDays" type="number" min="1" max="365" value="${s.cacheDays}" /><small class="muted">Then they are made again from the current official documents.</small></label></div>
      <h3>Logging</h3>
      <div class="grid3">
        <label>Keep the log for (days)<input name="logRetentionDays" type="number" min="1" max="365" value="${s.logRetentionDays}" /></label>
        <label>Log requests<select name="logRequests"><option value="errors" ${s.logRequests === 'errors' ? 'selected' : ''}>Problems only (errors, slow, AI, admin)</option><option value="all" ${s.logRequests === 'all' ? 'selected' : ''}>Every request (busier, for debugging)</option></select></label>
        <label>Grafana address<input name="grafanaUrl" type="url" maxlength="200" placeholder="https://yourname.grafana.net" value="${esc(s.grafanaUrl || '')}" /><small class="muted">Logs and traces are sent to Grafana. This is only the link the console shows.</small></label>
      </div>
      <div class="actions"><button class="b primary">Save</button></div>
    </form>`;
  wireSwitches($('#sw', v));
  const f = $<HTMLFormElement>('#f', v);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    await saveSettings({
      announcement: String(d.get('announcement') || '').trim(), maxRoomSize: Number(d.get('maxRoomSize')), maxRooms: Number(d.get('maxRooms')),
      cacheDays: Number(d.get('cacheDays')), logRetentionDays: Number(d.get('logRetentionDays')), logRequests: d.get('logRequests') as Settings['logRequests'], grafanaUrl: String(d.get('grafanaUrl') || '').trim(),
    });
  };
};

// ── Live rooms ─────────────────────────────────────────────────────────
interface RoomRow { id: string; code: string; unit: string; status: string; createdAt: number; startedAt?: number; host: string; members: string[] }
export const rooms: View = async (v) => {
  const draw = async () => {
    const r = await api<{ rooms: RoomRow[] }>('/admin/rooms');
    v.innerHTML = `
      <header class="ph"><h1>Live co-op shifts</h1><p>Shifts open right now. Read a shift's log (chat included), message everyone in it, or close it. Refreshes every 10 seconds.</p>
        <div class="ph-actions"><span class="live-dot"></span><button class="b small" id="rf">↻ Refresh</button></div></header>
      <div class="tiles">
        <div class="tile"><small>Open</small><b>${r.rooms.length}</b></div>
        <div class="tile"><small>Running</small><b>${r.rooms.filter((x) => x.status === 'running').length}</b></div>
        <div class="tile"><small>In the lobby</small><b>${r.rooms.filter((x) => x.status === 'lobby').length}</b></div>
        <div class="tile"><small>Nurses playing</small><b>${r.rooms.reduce((a, x) => a + (x.members?.length || 0), 0)}</b></div>
      </div>
      <div class="card">${r.rooms.length ? `<table class="tbl"><thead><tr><th>Code</th><th>Unit</th><th>Status</th><th>Charge nurse</th><th>Team</th><th>Opened</th><th></th></tr></thead><tbody>
        ${r.rooms.map((x) => `<tr><td><b class="mono">${esc(x.code)}</b></td><td>${esc(x.unit)}</td><td>${x.status === 'running' ? '<span class="pill g">● Running</span>' : '<span class="pill">Lobby</span>'}</td><td>${esc(x.host)}</td><td><small>${(x.members || []).map(esc).join(', ')}</small></td><td><small>${ago(x.createdAt)}</small></td>
          <td class="nowrap"><button class="b small" data-log="${esc(x.id)}">Log</button> <button class="b small" data-say="${esc(x.id)}">📢 Message</button> <button class="b small danger" data-close="${esc(x.id)}" data-code="${esc(x.code)}">Close</button></td></tr>`).join('')}</tbody></table>`
        : '<p class="muted">No co-op shifts open right now.</p>'}</div>
      <div id="rlog"></div>`;
    $('#rf', v).onclick = () => void draw();
    $$('[data-log]', v).forEach((b) => b.onclick = () => void roomLog($('#rlog', v), b.dataset.log!));
    $$('[data-say]', v).forEach((b) => b.onclick = async () => {
      const say = prompt('Message to everyone in this shift (shows in their chat and as a toast):');
      if (!say?.trim()) return;
      try { await api('/admin/rooms/' + encodeURIComponent(b.dataset.say!), { method: 'POST', body: { say: say.trim() } }); toast('Sent'); } catch (e) { toast(errText(e), true); }
    });
    $$('[data-close]', v).forEach((b) => b.onclick = async () => {
      if (!confirm(`Close shift ${b.dataset.code}? Everyone in it is sent home.`)) return;
      try { await api('/admin/rooms/' + encodeURIComponent(b.dataset.close!), { method: 'POST', body: { close: true } }); toast('Shift closed'); void draw(); } catch (e) { toast(errText(e), true); }
    });
  };
  await draw();
  const t = window.setInterval(() => { if (!document.hidden && !$('#rlog', v)?.childElementCount) void draw().catch(() => {}); }, 10_000);
  return () => clearInterval(t);
};

async function roomLog(host: HTMLElement, id: string) {
  host.innerHTML = '<div class="card"><div class="loading"><i></i><i></i><i></i></div></div>';
  const r = await api<{ room: { code: string; members: { sub: string; name: string; color: string }[] } | null; events: { seq: number; at: number; from: string; type: string; text?: string; [k: string]: unknown }[] }>('/admin/room?id=' + encodeURIComponent(id));
  const name = (sub: string) => r.room?.members.find((m) => m.sub === sub)?.name || (sub === 'admin' ? 'Admin' : sub === 'server' ? 'Server' : sub.slice(0, 8));
  const desc = (e: (typeof r.events)[number]) => {
    switch (e.type) {
      case 'chat': case 'quick': case 'admin': return esc(String(e.text || ''));
      case 'voice': return `🎙️ voice clip, ${Math.round(Number(e.secs) || 0)} s`;
      case 'help': return `🙋 asks for help (${esc(String(e.kind))}) at bed ${Number(e.bed) + 1}`;
      case 'answered': return `answered bed ${Number(e.bed) + 1}`;
      case 'dir': return `<span class="muted">director: ${esc(String((e.dir as { op?: string })?.op || ''))}</span>`;
      default: return `<span class="muted">${esc(e.type)}</span>`;
    }
  };
  host.innerHTML = `<div class="card"><h3>Shift ${esc(r.room?.code || '')} log <small class="muted">${r.events.length} events, newest first</small><button class="b small right" id="cl">✕ Close</button></h3>
    <div class="evlog">${r.events.map((e) => `<div class="ev t-${esc(e.type)}"><time>${new Date(e.at).toLocaleTimeString()}</time><b>${esc(name(e.from))}</b><span>${desc(e)}</span></div>`).join('')}</div></div>`;
  $('#cl', host).onclick = () => { host.innerHTML = ''; };
  host.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Moderation ─────────────────────────────────────────────────────────
interface ModRow { sub: string; name?: string; strikes: number; banned: boolean; mutedUntil?: string; at: string }
interface Report { id: string; at: string; code: string; type: string; text?: string; clip?: { audio: string; mime: string } | null; from: string; fromName?: string; byName?: string; reason?: string; status: string }
export const moderation: View = async (v) => {
  const [s, m] = await Promise.all([settingsNow(), api<{ nurses: ModRow[]; reports: Report[] }>('/admin/moderation')]);
  const open = m.reports.filter((r) => r.status === 'new');
  v.innerHTML = `
    <header class="ph"><h1>Community &amp; moderation</h1><p>Every chat message and display name is checked before anyone sees it: a word list first (free, instant), then a small AI model for slurs, hate, threats, harassment, sexual content and dangerous advice. A refused message is a strike: the nurse is warned, then muted with a final warning, then banned.</p></header>
    <div class="tiles">
      <div class="tile"><small>Open reports</small><b>${open.length}</b></div>
      <div class="tile"><small>Nurses with warnings</small><b>${m.nurses.filter((x) => x.strikes > 0 && !x.banned).length}</b></div>
      <div class="tile"><small>Muted now</small><b>${m.nurses.filter((x) => x.mutedUntil && Date.parse(x.mutedUntil) > Date.now()).length}</b></div>
      <div class="tile"><small>Banned</small><b>${m.nurses.filter((x) => x.banned).length}</b></div>
    </div>
    <div class="card"><h3>Reports from nurses <small class="muted">messages and voice clips a teammate reported</small></h3>
      ${m.reports.length ? `<table class="tbl"><thead><tr><th>When</th><th>Message</th><th>From</th><th>Reported by</th><th>Status</th><th></th></tr></thead><tbody>
      ${m.reports.map((r) => `<tr class="${r.status === 'new' ? '' : 'off'}"><td><small>${when(r.at)}</small><br><small class="muted">shift ${esc(r.code)}</small></td>
        <td>${r.type === 'voice' ? (r.clip?.audio ? `<audio controls preload="none" src="data:${esc(r.clip.mime || 'audio/mp4')};base64,${esc(r.clip.audio)}"></audio>` : '🎙️ clip expired') : `“${esc(r.text || '')}”`}${r.reason ? `<br><small class="muted">${esc(r.reason)}</small>` : ''}</td>
        <td>${esc(r.fromName || r.from.slice(0, 8))}<br><button class="b small" data-nurse="${esc(r.from)}">Details</button></td><td>${esc(r.byName || '')}</td>
        <td>${r.status === 'new' ? '<span class="pill r">New</span>' : `<span class="pill">${esc(r.status)}</span>`}</td>
        <td class="nowrap">${r.status === 'new' ? `<button class="b small danger" data-ban="${esc(r.from)}" data-rep="${esc(r.id)}">Ban sender</button> <button class="b small" data-rep-close="${esc(r.id)}" data-st="actioned">Warned</button> <button class="b small" data-rep-close="${esc(r.id)}" data-st="dismissed">Dismiss</button>` : ''}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">No reports. 🎉</p>'}
    </div>
    <div class="card"><h3>Nurses with a record</h3>
      ${m.nurses.length ? `<table class="tbl"><thead><tr><th>Nurse</th><th class="r">Active strikes</th><th>State</th><th>Last change</th><th></th></tr></thead><tbody>
      ${m.nurses.map((x) => `<tr><td><b>${esc(x.name || x.sub.slice(0, 8))}</b></td><td class="r">${x.strikes} / ${s.strikesToBan}</td>
        <td>${x.banned ? '<span class="pill r">⛔ Banned</span>' : x.mutedUntil && Date.parse(x.mutedUntil) > Date.now() ? `<span class="pill">🔇 Muted until ${new Date(x.mutedUntil).toLocaleTimeString()}</span>` : x.strikes ? '<span class="pill">⚠️ Warned</span>' : '<span class="pill g">OK</span>'}</td>
        <td><small>${ago(x.at)}</small></td>
        <td class="nowrap"><button class="b small" data-nurse="${esc(x.sub)}">Details</button> ${x.banned ? `<button class="b small" data-mod="unban" data-sub="${esc(x.sub)}">Unban</button>` : `<button class="b small" data-mod="clear" data-sub="${esc(x.sub)}">Clear strikes</button> <button class="b small danger" data-mod="ban" data-sub="${esc(x.sub)}">Ban</button>`}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Nobody has been warned yet.</p>'}
    </div>
    <div class="grid-2col">
      <form class="card form" id="pol">
        <h3>Policy</h3>
        <label>Checking<select name="modMode">
          <option value="ai" ${s.modMode === 'ai' ? 'selected' : ''}>Word list + AI (recommended)</option>
          <option value="words" ${s.modMode === 'words' ? 'selected' : ''}>Word list only (no AI cost)</option>
          <option value="off" ${s.modMode === 'off' ? 'selected' : ''}>Off (not recommended)</option></select></label>
        <label>Moderation model <small class="muted">the cheapest model that follows the policy; empty = the case model</small><input name="modModel" value="${esc(s.modModel)}" placeholder="e.g. claude-haiku-5-5" autocomplete="off" /></label>
        <div class="grid3">
          <label>Strikes to ban<input name="strikesToBan" type="number" min="1" max="10" value="${s.strikesToBan}" /></label>
          <label>Strikes expire after (days)<input name="strikeDays" type="number" min="1" max="365" value="${s.strikeDays}" /></label>
          <label>Mute after final warning (min)<input name="muteMinutes" type="number" min="0" max="10080" value="${s.muteMinutes}" /></label>
        </div>
        <label class="check"><input type="checkbox" name="banDisablesAccount" ${s.banDisablesAccount ? 'checked' : ''}/> A ban also disables the account (signs them out everywhere)</label>
        <label>Extra blocked words <small class="muted">one per line, on top of the built-in list. Spacing, l33t and repeated letters are caught.</small><textarea name="blockWords" rows="4">${esc(s.blockWords.join('\n'))}</textarea></label>
        <div class="actions"><button class="b primary">Save policy</button></div>
      </form>
      <form class="card form" id="test">
        <h3>Try a message</h3>
        <p class="muted small">See what the filter would do, without a strike for anyone. Uses one AI call when the AI check is on.</p>
        <label>Message<textarea name="text" rows="3" maxlength="500" placeholder="Type something to test…"></textarea></label>
        <div class="actions"><button class="b primary">Check</button></div>
        <div id="tout"></div>
      </form>
    </div>`;
  const pol = $<HTMLFormElement>('#pol', v);
  pol.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(pol);
    await saveSettings({
      modMode: d.get('modMode') as Settings['modMode'], modModel: String(d.get('modModel') || '').trim(), strikesToBan: Number(d.get('strikesToBan')),
      strikeDays: Number(d.get('strikeDays')), muteMinutes: Number(d.get('muteMinutes')), banDisablesAccount: d.get('banDisablesAccount') === 'on',
      blockWords: String(d.get('blockWords') || '').split('\n').map((x) => x.trim()).filter(Boolean),
    }, 'Policy saved');
  };
  const test = $<HTMLFormElement>('#test', v);
  test.onsubmit = async (e) => {
    e.preventDefault();
    const out = $('#tout', v);
    out.innerHTML = '<div class="loading"><i></i><i></i><i></i></div>';
    try {
      const r = await api<{ normalised: string; word: string | null; ai: { allow: boolean; category: string; severity: number; reason: string } | null; mode: string }>('/admin/modtest', { method: 'POST', body: { text: new FormData(test).get('text') } });
      const blocked = !!r.word || (r.ai && !r.ai.allow);
      out.innerHTML = `<div class="alert ${blocked ? 'critical' : 'good'}">${blocked ? '⛔ <b>Refused</b>' : '✓ <b>Allowed</b>'}
        ${r.word ? ` · word list: <code>${esc(r.word)}</code>` : ''}${r.ai ? ` · AI: ${esc(r.ai.category)} (severity ${r.ai.severity})${r.ai.reason ? ` · ${esc(r.ai.reason)}` : ''}` : r.mode === 'ai' && !r.word ? ' · AI gave no answer (it allows on timeout)' : ''}
        <br><small class="muted">Normalised: ${esc(r.normalised)}</small></div>`;
    } catch (x) { out.innerHTML = `<div class="alert critical">${esc(errText(x))}</div>`; }
  };
  const act = async (sub: string, action: string, reason = '') => {
    try { await api('/admin/moderation/' + encodeURIComponent(sub), { method: 'POST', body: { action, reason } }); toast('Done'); return true; } catch (e) { toast(errText(e), true); return false; }
  };
  $$('[data-mod]', v).forEach((b) => b.onclick = async () => {
    const a = b.dataset.mod!;
    const reason = a === 'ban' ? prompt('Reason for the ban (the nurse doesn\'t see this):', 'community rules') : '';
    if (reason === null) return;
    if (await act(b.dataset.sub!, a, reason)) void moderation(v);
  });
  $$('[data-ban]', v).forEach((b) => b.onclick = async () => {
    if (!confirm('Ban the sender from chat and co-op?')) return;
    if (await act(b.dataset.ban!, 'ban', 'reported message')) {
      await api('/admin/reports/' + encodeURIComponent(b.dataset.rep!), { method: 'POST', body: { status: 'actioned' } }).catch(() => {});
      void moderation(v);
    }
  });
  $$('[data-rep-close]', v).forEach((b) => b.onclick = async () => {
    try { await api('/admin/reports/' + encodeURIComponent(b.dataset.repClose!), { method: 'POST', body: { status: b.dataset.st } }); toast('Report closed'); void moderation(v); } catch (e) { toast(errText(e), true); }
  });
  wireNurseButtons(v);
};

// ── Content reports (flags) ────────────────────────────────────────────
interface Flag { id: string; at: string; status: string; kind: string; reason: string; ref: string; title: string; comment: string; who: string; name?: string; snapshot?: unknown; caseCopy?: unknown; note?: string; reviewedBy?: string; reviewedAt?: string }
const FLAG_ST: [string, string][] = [['new', 'New'], ['reviewing', 'In review'], ['confirmed', 'Confirmed'], ['fixed', 'Fixed'], ['rejected', 'Not a problem']];
const REASON: Record<string, string> = { wrong: '❌ Wrong', unsafe: '⚠️ Unsafe', unclear: '🤔 Unclear', outdated: '📅 Outdated', typo: '✏️ Typo', other: '💬 Other' };
export const flags: View = async (v, arg = 'new') => {
  const r = await api<{ flags: Flag[]; counts: Record<string, number> }>('/admin/flags?status=' + encodeURIComponent(arg));
  v.innerHTML = `
    <header class="ph"><h1>Content reports</h1><p>Nurses flag content that looks wrong, unsafe, unclear or out of date. Check each against the official source with a clinician, then set the outcome: the nurse sees it in the app. Confirmed live-case reports keep a copy of the stage with its answer key.</p>
      <div class="ph-actions"><button class="b small" id="exp">⬇ Export JSON</button></div></header>
    <div class="tabs">${[['all', 'All'], ...FLAG_ST].map(([k, l]) => `<a href="#flags?${k}" class="${arg === k ? 'on' : ''}">${l}${k !== 'all' ? ` <em>${r.counts[k] || 0}</em>` : ''}</a>`).join('')}</div>
    ${r.flags.length ? r.flags.map((f) => `<div class="card flag" data-id="${esc(f.id)}">
      <header><span class="pill ${f.reason === 'unsafe' ? 'r' : ''}">${REASON[f.reason] || esc(f.reason)}</span><b>${esc(f.title || f.ref)}</b><small class="muted">${esc(f.kind)} · ${when(f.at)} · ${esc(f.name || (f.who.startsWith('u:') ? 'nurse' : 'guest'))}</small></header>
      ${f.comment ? `<blockquote>${esc(f.comment)}</blockquote>` : ''}
      ${f.snapshot || f.caseCopy ? `<details><summary>What the nurse saw${f.caseCopy ? ' (with answer key)' : ''}</summary>${json(f.caseCopy || f.snapshot)}</details>` : ''}
      <div class="flag-act"><input class="note" placeholder="Note for the nurse (optional): what you found, the source…" value="${esc(f.note || '')}" maxlength="1000" />
        <div class="seg">${FLAG_ST.map(([k, l]) => `<button class="b small${f.status === k ? ' on' : ''}" data-st="${k}">${l}</button>`).join('')}</div></div>
      ${f.reviewedBy ? `<small class="muted">Last set by ${esc(f.reviewedBy)} ${ago(f.reviewedAt || f.at)}</small>` : ''}
    </div>`).join('') : '<div class="card"><p class="muted">Nothing here.</p></div>'}`;
  $('#exp', v).onclick = () => download(`mycoolnurse-reports-${day()}.json`, JSON.stringify(r.flags, null, 2));
  $$('.flag [data-st]', v).forEach((b) => b.onclick = async () => {
    const card = b.closest<HTMLElement>('.flag')!;
    try {
      await api('/admin/flags/' + encodeURIComponent(card.dataset.id!), { method: 'POST', body: { status: b.dataset.st, note: $<HTMLInputElement>('.note', card).value.trim() } });
      toast('Saved. The nurse sees the outcome.');
      $$('[data-st]', card).forEach((x) => x.classList.toggle('on', x === b));
    } catch (e) { toast(errText(e), true); }
  });
};

// ── Log ────────────────────────────────────────────────────────────────
const KINDS = ['request', 'ai', 'moderation', 'audit', 'room', 'client', 'flag', 'budget', 'auth', 'job'];
export const logs: View = async (v, arg = '') => {
  const q = new URLSearchParams(arg);
  const audit = q.get('kind') === 'audit' && !q.has('free');
  const f = { date: q.get('date') || day(), level: q.get('level') || '', kind: q.get('kind') || '', q: q.get('q') || '', who: q.get('who') || '' };
  let entries: LogEntry[] = [];
  let next: string | undefined;
  v.innerHTML = `
    <header class="ph"><h1>${audit ? 'Audit trail' : 'Log'}</h1><p>${audit ? 'Who changed what: settings, nurses, bans, reports and rooms. Kept for the log retention set on the App page.' : 'Errors, slow requests, AI calls, moderation, admin actions and the app\'s own crash reports. One day at a time (UTC).'}</p>
      <div class="ph-actions"><label class="check tail"><input type="checkbox" id="tail" /> Live tail</label><button class="b small" id="exp">⬇ Export</button></div></header>
    <form class="card filters" id="f">
      <input type="date" name="date" value="${esc(f.date)}" max="${day()}" />
      <select name="level"><option value="">All levels</option>${['error', 'warn', 'info'].map((l) => `<option ${f.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${audit ? '<input type="hidden" name="kind" value="audit" />' : `<select name="kind"><option value="">All kinds</option>${KINDS.map((k) => `<option ${f.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select>`}
      <input name="q" value="${esc(f.q)}" placeholder="Search text…" />
      <input name="who" value="${esc(f.who)}" placeholder="Who (u:… or d:…)" />
      <button class="b primary">Filter</button>
    </form>
    <div class="card"><div id="rows"><div class="loading"><i></i><i></i><i></i></div></div><button class="b small" id="more" hidden>Load more</button></div>`;
  const rows = $('#rows', v);
  const load = async (more = false) => {
    const p = new URLSearchParams({ date: f.date, limit: '200' });
    for (const k of ['level', 'kind', 'q', 'who'] as const) if (f[k]) p.set(k, f[k]);
    if (more && next) p.set('after', next);
    const r = await api<{ entries: LogEntry[]; next?: string }>('/admin/logs?' + p);
    entries = more ? [...entries, ...r.entries] : r.entries;
    next = r.next;
    rows.innerHTML = logTable(entries);
    $('#more', v).hidden = !next;
    wireLogRows(v);
  };
  $<HTMLFormElement>('#f', v).onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target as HTMLFormElement);
    const p = new URLSearchParams();
    for (const [k, x] of d) if (String(x)) p.set(k, String(x));
    location.hash = 'logs?' + p;
  };
  $('#more', v).onclick = () => void load(true);
  $('#exp', v).onclick = () => download(`mycoolnurse-log-${f.date}.json`, JSON.stringify(entries, null, 2));
  let tail = 0;
  $<HTMLInputElement>('#tail', v).onchange = (e) => {
    clearInterval(tail);
    if ((e.target as HTMLInputElement).checked) tail = window.setInterval(() => { if (!document.hidden) void load().catch(() => {}); }, 5000);
  };
  await load();
  return () => clearInterval(tail);
};

function logTable(entries: LogEntry[]) {
  if (!entries.length) return '<p class="muted">Nothing logged.</p>';
  return `<div class="logs">${entries.map((e, i) => `<div class="lg ${e.level}" data-i="${i}">
    <time title="${esc(e.at)}">${new Date(e.at).toLocaleTimeString()}</time><span class="lv">${e.level === 'error' ? '⛔' : e.level === 'warn' ? '⚠️' : 'ℹ️'}</span><span class="kd">${esc(e.kind)}</span>
    <span class="msg">${esc(e.msg)}${e.ms ? ` <em>${msTxt(e.ms)}</em>` : ''}</span>${e.who ? `<code class="lwho">${esc(e.who.slice(0, 14))}</code>` : '<span></span>'}
    ${e.data || e.route ? `<details><summary>details</summary>${json({ route: e.route, who: e.who, ...e.data })}</details>` : ''}</div>`).join('')}</div>`;
}
function wireLogRows(_v: HTMLElement) { /* rows expand with <details>; nothing else to wire */ }

// ── Performance ────────────────────────────────────────────────────────
export const performance_: View = async (v, arg = '1') => {
  const days = Math.min(14, Math.max(1, Number(arg) || 1));
  const r = await api<{ rows: MetricRow[] }>('/admin/metrics?days=' + days);
  const api_ = r.rows.filter((x) => !x.route.startsWith('app '));
  const app = r.rows.filter((x) => x.route.startsWith('app '));
  const by = new Map<string, { n: number; e4: number; e5: number; slow: number; ms: number }>();
  for (const x of api_) {
    const a = by.get(x.route) || { n: 0, e4: 0, e5: 0, slow: 0, ms: 0 };
    by.set(x.route, { n: a.n + x.n, e4: a.e4 + x.e4, e5: a.e5 + x.e5, slow: a.slow + x.slow, ms: a.ms + x.ms });
  }
  const routes = [...by.entries()].sort((a, b) => b[1].n - a[1].n);
  const appBy = new Map<string, { n: number; ms: number }>();
  for (const x of app) { const a = appBy.get(x.route) || { n: 0, ms: 0 }; appBy.set(x.route, { n: a.n + x.n, ms: a.ms + x.ms }); }
  // Per hour for 1 day, per day for longer.
  const keys = days === 1
    ? Array.from({ length: 24 }, (_, i) => { const t = new Date(Date.now() - (23 - i) * 3600_000); return [day(t), String(t.getUTCHours()).padStart(2, '0')]; })
    : lastDays(days).map((d) => [d, '']);
  const pick = (k: string[]) => api_.filter((x) => x.date === k[0] && (!k[1] || x.hour === k[1]));
  const series = keys.map((k) => { const rs = pick(k); const n = rs.reduce((a, x) => a + x.n, 0); return { n, ms: n ? rs.reduce((a, x) => a + x.ms, 0) / n : 0, slow: rs.reduce((a, x) => a + x.slow, 0) }; });
  const labels = keys.map((k) => (k[1] ? hourLabel(k[1]) : shortDate(k[0])));
  v.innerHTML = `
    <header class="ph"><h1>Performance</h1><p>How fast the server answers, per route, and how long the app takes to open on nurses' phones. A request over 3 s counts as slow.</p>
      <div class="ph-actions"><div class="seg">${[1, 7, 14].map((d) => `<a class="b small${d === days ? ' on' : ''}" href="#performance?${d}">${d === 1 ? '24 h' : d + ' days'}</a>`).join('')}</div></div></header>
    <div class="card"><h3>Average response time</h3>${lines([{ name: 'Avg response', color: SERIES[2], values: series.map((x) => x.ms) }], { labels, fmt: msTxt, every: days === 1 ? 3 : Math.ceil(days / 7), height: 170 })}</div>
    <div class="card"><h3>Slow requests <small class="muted">over 3 s</small></h3>${bars([{ name: 'Slow', color: SERIES[1], values: series.map((x) => x.slow) }], { labels, every: days === 1 ? 3 : Math.ceil(days / 7), height: 140 })}</div>
    <div class="card"><h3>By route</h3><table class="tbl"><thead><tr><th>Route</th><th class="r">Requests</th><th class="r">Avg</th><th class="r">Slow</th><th class="r">4xx</th><th class="r">5xx</th></tr></thead><tbody>
      ${routes.map(([k, x]) => `<tr><td><code>${esc(k)}</code></td><td class="r">${num(x.n)}</td><td class="r ${x.n && x.ms / x.n > 2000 ? 'warn-t' : ''}">${x.n ? msTxt(x.ms / x.n) : '—'}</td><td class="r">${num(x.slow)}</td><td class="r">${num(x.e4)}</td><td class="r ${x.e5 ? 'bad-t' : ''}">${num(x.e5)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No requests yet.</td></tr>'}
    </tbody></table><p class="muted small">AI routes (/sim/*, /ask) return quickly and do the AI work in the background, so their times show the server, not the model.</p></div>
    <div class="card"><h3>App load time <small class="muted">from the nurses' browsers</small></h3><table class="tbl"><thead><tr><th>What</th><th class="r">Visits</th><th class="r">Avg time to usable</th></tr></thead><tbody>
      ${[...appBy.entries()].map(([k, x]) => `<tr><td>${esc(k.slice(4))}</td><td class="r">${num(x.n)}</td><td class="r">${x.n ? msTxt(x.ms / x.n) : '—'}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">No reports yet.</td></tr>'}
    </tbody></table></div>`;
};

// ── Nurse detail (a side panel, from any page) ─────────────────────────
interface NurseDetail { spend: { date: string; usd: number; calls: number }[]; moderation: { strikes: { at: string; category: string; text: string; where: string }[]; refused: number; banned?: boolean; mutedUntil?: string; reason?: string; name?: string }; progress: null | Record<string, unknown>; log: LogEntry[] }
export async function nurse(sub: string, username = '') {
  document.querySelector('.drawer')?.remove();
  const d = document.createElement('aside');
  d.className = 'drawer';
  d.innerHTML = '<div class="loading"><i></i><i></i><i></i></div>';
  document.body.appendChild(d);
  const close = () => d.remove();
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); removeEventListener('keydown', onKey); } };
  addEventListener('keydown', onKey);
  try {
    const r = await api<NurseDetail>('/admin/user?sub=' + encodeURIComponent(sub));
    const m = r.moderation;
    const p = r.progress as { name?: string; xp?: number } | null;
    const total = r.spend.reduce((a, x) => a + x.usd, 0);
    d.innerHTML = `<header><h2>${esc(m.name || p?.name || 'Nurse')}</h2><button class="b small" data-x>✕</button></header>
      <p class="muted small"><code>${esc(sub)}</code></p>
      <div class="tiles"><div class="tile"><small>AI spend, 30 d</small><b>${money(total)}</b></div><div class="tile"><small>Refused messages</small><b>${m.refused}</b></div></div>
      ${lines([{ name: 'AI spend', color: SERIES[0], values: r.spend.map((x) => x.usd) }], { labels: r.spend.map((x) => shortDate(x.date)), fmt: money, every: 7, height: 140 })}
      <h3>Standing</h3>
      <p>${m.banned ? `<span class="pill r">⛔ Banned</span> ${esc(m.reason || '')}` : m.mutedUntil && Date.parse(m.mutedUntil) > Date.now() ? '<span class="pill">🔇 Muted</span>' : m.strikes.length ? `<span class="pill">⚠️ ${m.strikes.length} strike(s)</span>` : '<span class="pill g">Good standing</span>'}</p>
      <div class="row">${m.banned ? '<button class="b small" data-m="unban">Unban</button>' : '<button class="b small danger" data-m="ban">Ban</button>'}<button class="b small" data-m="clear">Clear strikes</button><button class="b small" data-m="unmute">Unmute</button></div>
      ${m.strikes.length ? `<table class="tbl"><thead><tr><th>When</th><th>Why</th><th>Message</th></tr></thead><tbody>${m.strikes.slice().reverse().map((s) => `<tr><td><small>${when(s.at)}</small></td><td>${esc(s.category)}</td><td><small>${esc(s.text)}</small></td></tr>`).join('')}</tbody></table>` : ''}
      <h3>Progress</h3>${p ? json(r.progress) : '<p class="muted">No saved progress.</p>'}
      <h3>Today's log</h3>${logTable(r.log)}`;
    $$('[data-m]', d).forEach((b) => b.onclick = async () => {
      const reason = b.dataset.m === 'ban' ? prompt('Reason for the ban:', 'community rules') : '';
      if (reason === null) return;
      try { await api('/admin/moderation/' + encodeURIComponent(sub), { method: 'POST', body: { action: b.dataset.m, reason, username } }); toast('Done'); void nurse(sub, username); } catch (e) { toast(errText(e), true); }
    });
  } catch (e) { d.innerHTML = `<header><h2>Nurse</h2><button class="b small" data-x>✕</button></header><div class="alert critical">${esc(errText(e))}</div>`; }
  d.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-x]')) close(); });
}

export function wireNurseButtons(v: HTMLElement) {
  $$('[data-nurse]', v).forEach((b) => b.onclick = () => void nurse(b.dataset.nurse!, b.dataset.username || ''));
}
