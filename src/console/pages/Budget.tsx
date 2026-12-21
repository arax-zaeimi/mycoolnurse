import { useEffect, useMemo, useState } from 'react';
import { Download, OctagonX } from 'lucide-react';
import { Alert, AlertDescription } from '@/console/components/ui/alert';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Input } from '@/console/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { BarsChart, Meter } from '../components/charts';
import { useDialogs } from '../components/confirm';
import { useNurse } from '../components/nurse-sheet';
import { Empty, Field, LoadError, PageIntro, PageSkeleton, Stat, StatGrid } from '../components/page';
import { FEATURES, FEATURE_COLOR, FEATURE_LABEL, saveSettings, useSettings, type Feature, type Settings } from '../lib/settings';
import { useApi } from '../lib/use-api';
import { day, download, lastDays, money, num, pct, shortDate } from '../lib/format';

interface SpendRow { date: string; key: string; usd: number; calls: number; input: number; output: number; fail: number; ms: number }
interface Spend { rows: SpendRow[]; top: SpendRow[]; month: number; saved: { date: string; kind: string; n: number; usd: number }[] }

function CapsForm({ s, onSaved }: { s: Settings; onSaved: () => void }) {
  const init = () => ({
    budgetDailyUsd: String(s.budgetDailyUsd), budgetMonthlyUsd: String(s.budgetMonthlyUsd), budgetWarnPct: String(s.budgetWarnPct), saverModel: s.saverModel,
    userDailyUsd: String(s.userDailyUsd), guestDailyUsd: String(s.guestDailyUsd), ...Object.fromEntries(FEATURES.map((f) => ['f_' + f, String(s.featureDailyUsd[f] || 0)])),
  } as Record<string, string>);
  const [v, setV] = useState(init);
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(init()), [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, [k]: e.target.value }));
  const n = (k: string) => Math.max(0, Number(v[k]) || 0);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await saveSettings({
      budgetDailyUsd: n('budgetDailyUsd'), budgetMonthlyUsd: n('budgetMonthlyUsd'), budgetWarnPct: Math.min(100, Math.max(10, n('budgetWarnPct'))),
      saverModel: v.saverModel.trim(), userDailyUsd: n('userDailyUsd'), guestDailyUsd: n('guestDailyUsd'),
      featureDailyUsd: Object.fromEntries(FEATURES.map((f) => [f, n('f_' + f)])) as Record<Feature, number>,
    }, 'Budget saved. It applies within 30 seconds.');
    setBusy(false);
    if (ok) onSaved();
  };
  const usd = (k: string) => <Input id={k} type="number" step="0.01" min="0" value={v[k]} onChange={set(k)} />;

  return (
    <form onSubmit={save}>
      <Card>
        <CardHeader><CardTitle className="text-base">Caps</CardTitle><CardDescription>Every AI call is checked against these before it runs.</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Daily cap, all AI (US$)" htmlFor="budgetDailyUsd" hint="0 = no cap">{usd('budgetDailyUsd')}</Field>
            <Field label="Monthly cap (US$)" htmlFor="budgetMonthlyUsd">{usd('budgetMonthlyUsd')}</Field>
            <Field label="Warning line (% of a cap)" htmlFor="budgetWarnPct"><Input id="budgetWarnPct" type="number" min="10" max="100" value={v.budgetWarnPct} onChange={set('budgetWarnPct')} /></Field>
          </div>
          <Field label="Saver model" htmlFor="saverModel" hint="Used for Nova and cases once spend passes the warning line. Empty = keep the usual models.">
            <Input id="saverModel" list="priced-models" value={v.saverModel} onChange={set('saverModel')} placeholder="e.g. claude-haiku-5-5" autoComplete="off" />
            <datalist id="priced-models">{Object.keys(s.prices).map((m) => <option key={m} value={m} />)}</datalist>
          </Field>
          <div className="space-y-3">
            <div><h3 className="text-sm font-semibold">Per feature, per day</h3><p className="text-xs text-muted-foreground">0 = only the overall caps apply</p></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{FEATURES.map((f) => <Field key={f} label={`${FEATURE_LABEL[f]} (US$)`} htmlFor={'f_' + f}>{usd('f_' + f)}</Field>)}</div>
          </div>
          <div className="space-y-3">
            <div><h3 className="text-sm font-semibold">Per person, per day</h3><p className="text-xs text-muted-foreground">Stops one nurse or one guest device from using up everyone's budget.</p></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3"><Field label="Signed-in nurse (US$)" htmlFor="userDailyUsd">{usd('userDailyUsd')}</Field><Field label="Guest device (US$)" htmlFor="guestDailyUsd">{usd('guestDailyUsd')}</Field></div>
          </div>
        </CardContent>
        <CardFooter><Button type="submit" disabled={busy}>Save budget</Button></CardFooter>
      </Card>
    </form>
  );
}

export function Budget({ go }: { go: (h: string) => void }) {
  const settings = useSettings();
  const spend = useApi<Spend>('/admin/spend?days=30');
  const { confirm } = useDialogs();
  const openNurse = useNurse();
  const days = useMemo(() => lastDays(30), []);

  if ((settings.error || spend.error) && !(settings.data && spend.data)) return <LoadError error={settings.error || spend.error!} />;
  if (!settings.data || !spend.data) return <PageSkeleton />;
  const s = settings.data.settings;
  const sp = spend.data;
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
  const savedUsd = sp.saved.reduce((a, r) => a + r.usd, 0);

  const stopAll = async () => {
    if (!(await confirm({ title: 'Stop all AI now?', description: 'This switches off Ask Nova and live cases, and moderates chat with the word list only. Nothing calls the AI after this (admin tests excepted).', action: 'Stop all AI', destructive: true }))) return;
    if (await saveSettings({ tutorEnabled: false, simEnabled: false, modMode: 'words' }, 'All AI features are off.')) go('overview');
  };
  const csv = () => download(`mycoolnurse-spend-${today}.csv`, 'date,key,usd,calls,failed,input_tokens,output_tokens\n' + sp.rows.map((r) => [r.date, r.key, r.usd.toFixed(6), r.calls, r.fail, r.input, r.output].join(',')).join('\n'), 'text/csv');

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro actions={<><Button variant="destructive" size="sm" onClick={() => void stopAll()}><OctagonX /> Stop all AI now</Button><Button variant="outline" size="sm" onClick={csv}><Download /> Export CSV</Button></>}>
        Every AI call is metered against these caps before it runs. Past the warning line the saver model takes over; at a cap, that AI feature pauses until the day (UTC) or month resets. Costs are estimates from the model prices on the AI engine page.
      </PageIntro>

      <StatGrid className="xl:grid-cols-6">
        <Stat label="Today" value={money(todayAll)} />
        <Stat label="This month" value={money(sp.month)} hint={`projected ${money(projected)}`} />
        <Stat label="7-day average" value={<>{money(last7)}<span className="text-sm font-normal text-muted-foreground">/day</span></>} />
        <Stat label="Avg cost per call" value={money(totalCalls ? totalUsd / totalCalls : 0)} hint={`${num(totalCalls)} calls in 30 d`} />
        <Stat label="Saved by reuse (30 d)" value={money(savedUsd)} hint={`${num(sp.saved.filter((r) => r.kind === 'guide').reduce((a, r) => a + r.n, 0))} guides, ${num(sp.saved.filter((r) => r.kind === 'case').reduce((a, r) => a + r.n, 0))} case steps reused`} />
        <Stat label="Failed calls (30 d)" value={num(fails)} hint={totalCalls ? pct(fails / totalCalls) : '—'} tone={fails ? 'warn' : undefined} />
      </StatGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Against the caps</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Meter value={todayAll} cap={s.budgetDailyUsd} warnPct={s.budgetWarnPct} label="today" />
            <Meter value={sp.month} cap={s.budgetMonthlyUsd} warnPct={s.budgetWarnPct} label="this month" />
            {s.budgetMonthlyUsd > 0 && projected > s.budgetMonthlyUsd && (
              <Alert className="border-warning/60"><AlertDescription>At this pace the month ends near <b>{money(projected)}</b>, above the {money(s.budgetMonthlyUsd)} cap: AI would pause before the month is out.</AlertDescription></Alert>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Today by feature</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Feature</TableHead><TableHead className="text-right">Calls</TableHead><TableHead className="text-right">Failed</TableHead><TableHead className="text-right">Spend</TableHead><TableHead className="text-right">Cap</TableHead></TableRow></TableHeader>
              <TableBody>
                {FEATURES.map((f) => {
                  const r = at(today, f); const cap = s.featureDailyUsd[f] || 0;
                  return (
                    <TableRow key={f}>
                      <TableCell><span className="flex items-center gap-2 whitespace-nowrap"><i className="inline-block size-2.5 rounded-sm" style={{ background: FEATURE_COLOR[f] }} />{FEATURE_LABEL[f]}</span></TableCell>
                      <TableCell className="text-right tabular-nums">{num(r?.calls || 0)}</TableCell><TableCell className="text-right tabular-nums">{num(r?.fail || 0)}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(r?.usd || 0)}</TableCell>
                      <TableCell className="text-right tabular-nums">{cap ? <>{money(cap)}{r && r.usd >= cap ? <span className="ml-1 text-destructive" title="Cap reached">⛔</span> : null}</> : <span className="text-muted-foreground">none</span>}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Daily spend</CardTitle><CardDescription>Last 30 days, by feature</CardDescription></CardHeader>
        <CardContent>
          <BarsChart labels={days.map(shortDate)} every={5} fmt={money} line={s.budgetDailyUsd ? { value: s.budgetDailyUsd, label: `daily cap ${money(s.budgetDailyUsd)}` } : undefined}
            series={FEATURES.map((f) => ({ key: f, name: FEATURE_LABEL[f], color: FEATURE_COLOR[f], values: days.map((d) => at(d, f)?.usd || 0) }))} />
        </CardContent>
      </Card>

      <CapsForm s={s} onSaved={() => void settings.reload(true)} />

      <Card>
        <CardHeader><CardTitle className="text-base">Top spenders today</CardTitle></CardHeader>
        <CardContent>
          {sp.top.length === 0 ? <Empty>No AI calls today yet.</Empty> : (
            <Table>
              <TableHeader><TableRow><TableHead>Who</TableHead><TableHead className="text-right">Calls</TableHead><TableHead className="text-right">Spend</TableHead><TableHead className="text-right">Share of today</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {sp.top.map((r) => {
                  const who = r.key.slice(2); const isUser = who.startsWith('u:');
                  return (
                    <TableRow key={r.key}>
                      <TableCell className="whitespace-nowrap">{isUser ? 'Nurse' : 'Guest device'} <code className="text-xs">{who.slice(2, 14)}…</code></TableCell>
                      <TableCell className="text-right tabular-nums">{num(r.calls)}</TableCell><TableCell className="text-right tabular-nums">{money(r.usd)}</TableCell>
                      <TableCell className="text-right tabular-nums">{todayAll ? pct(r.usd / todayAll) : '—'}</TableCell>
                      <TableCell className="text-right">{isUser && <Button size="sm" variant="outline" onClick={() => openNurse(who.slice(2))}>Details</Button>}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
