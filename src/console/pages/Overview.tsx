import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, Gauge, RefreshCw, Radio, ShieldAlert, Smartphone, Wallet } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/console/components/ui/alert';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/console/components/ui/card';
import { BarsChart, HBars, LinesChart, Meter } from '../components/charts';
import { Empty, LoadError, PageSkeleton, Stat, StatGrid, SwitchRow } from '../components/page';
import { FEATURES, FEATURE_COLOR, FEATURE_LABEL, saveSettings, type Feature, type Settings } from '../lib/settings';
import { ago, useApi, useInterval } from '../lib/use-api';
import { money, msTxt, num, pct, timeOf } from '../lib/format';
import type { LogEntry } from '../lib/types';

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

const SWITCHES: { key: keyof Settings; sw: keyof Health['switches']; label: string; help: string; danger?: boolean }[] = [
  { key: 'maintenance', sw: 'maintenance', label: 'Maintenance', help: 'Pause AI and co-op; show a notice', danger: true },
  { key: 'tutorEnabled', sw: 'tutor', label: 'Ask Nova', help: 'The AI tutor' },
  { key: 'simEnabled', sw: 'cases', label: 'Live cases', help: 'AI-written shifts' },
  { key: 'coopEnabled', sw: 'coop', label: 'Co-op shifts', help: 'Nurses playing together' },
  { key: 'chatEnabled', sw: 'chat', label: 'Team chat', help: 'Typed messages in co-op' },
  { key: 'voiceEnabled', sw: 'voice', label: 'Voice messages', help: 'Walkie-talkie clips' },
  { key: 'flagsEnabled', sw: 'flags', label: 'Content reports', help: 'Nurses flag wrong content' },
];

export function Overview({ onGo }: { onGo: (id: string) => void }) {
  const { data: h, error, reload, loading } = useApi<Health>('/admin/health');
  const [busy, setBusy] = useState<string | null>(null);
  useInterval(() => void reload(true), 30_000);

  if (error && !h) return <LoadError title="Could not load the overview" error={error} />;
  if (!h) return <PageSkeleton />;

  const s = h.spend;
  const link = (to: string, text: string) => <Button variant="link" className="h-auto p-0 align-baseline" onClick={() => onGo(to)}>{text}</Button>;
  const alerts: { tone: 'bad' | 'warn'; title: string; body: React.ReactNode }[] = [];
  if (h.switches.maintenance) alerts.push({ tone: 'warn', title: 'Maintenance mode is on', body: 'Nurses see a notice; AI features and co-op are paused. Switch it off below.' });
  if (s.dailyCap && s.today >= s.dailyCap) alerts.push({ tone: 'bad', title: "Today's AI budget is used up", body: <>AI features are paused until midnight UTC. {link('budget', 'Raise the cap')}</> });
  else if (s.warning) alerts.push({ tone: 'warn', title: `AI spend is past ${s.warnPct}% of a cap`, body: <>{s.saverOn ? `The saver model (${s.saverModel}) is answering now.` : 'Set a saver model to cut costs automatically.'} {link('budget', 'Budget')}</> });
  if (s.unpriced.length) alerts.push({ tone: 'warn', title: `No price for ${s.unpriced.join(', ')}`, body: <>Their cost counts as $0, so the budget can't see it. {link('engine', 'Add prices')}</> });
  if (!Object.values(h.keys).some(Boolean)) alerts.push({ tone: 'bad', title: 'No AI key is set', body: 'Live cases, Nova and card drafts can\'t run. See the README, "Set the AI keys".' });
  if (h.requests.errorRate > 0.02 && h.requests.total > 50) alerts.push({ tone: 'bad', title: `${pct(h.requests.errorRate)} of requests failed in the last 24 hours`, body: link('logs?level=error', 'See the errors') });

  const ph = h.requests.perHour;
  const labels = ph.map((x) => `${x.hour}:00`);
  const flip = async (key: keyof Settings, on: boolean, label: string) => {
    setBusy(key);
    if (await saveSettings({ [key]: on } as Partial<Settings>, `${label}: ${on ? 'on' : 'off'}`)) await reload(true);
    setBusy(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Health of the app over the last 24 hours. Refreshes every 30 seconds · updated {timeOf(h.at)}</p>
        <Button variant="outline" size="sm" onClick={() => void reload()}><RefreshCw className={loading ? 'animate-spin' : ''} /> Refresh</Button>
      </div>

      {alerts.length === 0
        ? <Alert className="border-success/40"><CheckCircle2 className="text-success" /><AlertTitle>All systems normal</AlertTitle><AlertDescription>No alerts right now.</AlertDescription></Alert>
        : alerts.map((a) => <Alert key={a.title} variant={a.tone === 'bad' ? 'destructive' : 'default'} className={a.tone === 'warn' ? 'border-warning/60' : undefined}><AlertTriangle className={a.tone === 'warn' ? 'text-warning' : undefined} /><AlertTitle>{a.title}</AlertTitle><AlertDescription>{a.body}</AlertDescription></Alert>)}

      <StatGrid>
        <Stat icon={Gauge} label="Requests (24 h)" value={num(h.requests.total)} hint={`${msTxt(h.requests.avgMs)} on average`} />
        <Stat icon={AlertTriangle} label="Server errors" value={num(h.requests.e5)} hint={`${pct(h.requests.errorRate)} of requests`} tone={h.requests.e5 ? 'bad' : undefined} />
        <Stat icon={Smartphone} label="App load (today)" value={h.app.loads ? msTxt(h.app.avgLoadMs) : '—'} hint={`${num(h.app.loads)} visits`} />
        <Stat icon={Wallet} label="AI spend today" value={money(s.today)} hint={`${num(s.calls)} calls · ${num(s.fails)} failed`} tone={s.warning ? 'warn' : undefined} />
        <Stat icon={Wallet} label="AI spend this month" value={money(s.month)} hint={s.monthlyCap ? `cap ${money(s.monthlyCap)}` : 'no cap'} />
        <Stat icon={Radio} label="Co-op shifts" value={<>{h.rooms.running} <span className="text-sm font-normal text-muted-foreground">running</span></>} hint={`${h.rooms.open} open · ${h.rooms.nurses} nurses`} />
        <Stat icon={Flag} label="Needs review" value={<>{h.flags.open} <span className="text-sm font-normal text-muted-foreground">reports</span></>} hint={`${h.moderation.banned} banned · ${h.moderation.withStrikes} with warnings`} tone={h.flags.open ? 'warn' : undefined} />
        <Stat icon={ShieldAlert} label="Moderation" value={h.switches.modMode} hint={<>{link('moderation', 'Change policy')}</>} />
      </StatGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Budget</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-4"><Meter value={s.today} cap={s.dailyCap} warnPct={s.warnPct} label="today" /><Meter value={s.month} cap={s.monthlyCap} warnPct={s.warnPct} label="this month" /></div>
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold">Today by feature</h3>
              <HBars fmt={money} rows={FEATURES.map((f) => { const x = s.byFeature.find((y) => y.feature === f); return { name: FEATURE_LABEL[f], color: FEATURE_COLOR[f], value: x?.usd || 0, note: `${num(x?.calls || 0)} calls${x?.cap ? ` · cap ${money(x.cap)}` : ''}` }; })} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Switches</CardTitle><CardDescription>Take effect for everyone within 30 seconds.</CardDescription></CardHeader>
          <CardContent className="divide-y">
            {SWITCHES.map((x) => <SwitchRow key={x.key} id={`sw-${x.key}`} label={x.label} help={x.help} danger={x.danger} checked={h.switches[x.sw] as boolean} disabled={busy === x.key} onChange={(v) => void flip(x.key, v, x.label)} />)}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Requests per hour</CardTitle><CardDescription>UTC, last 24 hours</CardDescription></CardHeader>
        <CardContent>
          <BarsChart labels={labels} every={3} series={[
            { key: 'ok', name: 'OK', color: 'var(--chart-1)', values: ph.map((x) => x.n - x.e5 - x.e4) },
            { key: 'e4', name: 'Client errors (4xx)', color: 'var(--chart-4)', values: ph.map((x) => x.e4) },
            { key: 'e5', name: 'Server errors (5xx)', color: 'var(--chart-2)', values: ph.map((x) => x.e5) },
          ]} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Response time</CardTitle><CardDescription>Average per hour</CardDescription></CardHeader>
        <CardContent><LinesChart labels={labels} every={3} fmt={msTxt} height={180} series={[{ key: 'ms', name: 'Avg response', color: 'var(--chart-3)', values: ph.map((x) => x.ms) }]} /></CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div><CardTitle className="text-base">Recent errors</CardTitle><CardDescription>Today, from the server and the app.</CardDescription></div>
          <Button variant="outline" size="sm" onClick={() => onGo('logs?level=error')}>All errors</Button>
        </CardHeader>
        <CardContent>
          {h.recentErrors.length === 0 ? <Empty>No errors. Nice.</Empty> : (
            <ul className="divide-y">
              {h.recentErrors.map((e) => (
                <li key={e.id} className="flex items-start gap-3 py-2.5">
                  <Flag className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm">{e.msg}{e.ms ? <span className="text-muted-foreground"> · {msTxt(e.ms)}</span> : null}</p>
                    <p className="text-xs text-muted-foreground">{ago(e.at)} · {e.kind}{e.route ? ` · ${e.route}` : ''}{e.who ? ` · ${e.who.slice(0, 14)}` : ''}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0">{e.level}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
