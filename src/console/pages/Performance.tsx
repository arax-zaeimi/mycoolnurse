import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/console/components/ui/toggle-group';
import { BarsChart, LinesChart } from '../components/charts';
import { Empty, LoadError, PageIntro, PageSkeleton } from '../components/page';
import { useApi } from '../lib/use-api';
import { day, lastDays, msTxt, num, shortDate } from '../lib/format';

interface MetricRow { date: string; hour: string; route: string; n: number; e4: number; e5: number; slow: number; ms: number }
type Sum = { n: number; e4: number; e5: number; slow: number; ms: number };

export function Performance({ arg, go }: { arg: string; go: (h: string) => void }) {
  const days = Math.min(14, Math.max(1, Number(arg) || 1));
  const { data, error } = useApi<{ rows: MetricRow[] }>(`/admin/metrics?days=${days}`);

  const m = useMemo(() => {
    if (!data) return null;
    const apiRows = data.rows.filter((x) => !x.route.startsWith('app '));
    const appRows = data.rows.filter((x) => x.route.startsWith('app '));
    const by = new Map<string, Sum>();
    for (const x of apiRows) {
      const a = by.get(x.route) || { n: 0, e4: 0, e5: 0, slow: 0, ms: 0 };
      by.set(x.route, { n: a.n + x.n, e4: a.e4 + x.e4, e5: a.e5 + x.e5, slow: a.slow + x.slow, ms: a.ms + x.ms });
    }
    const appBy = new Map<string, { n: number; ms: number }>();
    for (const x of appRows) { const a = appBy.get(x.route) || { n: 0, ms: 0 }; appBy.set(x.route, { n: a.n + x.n, ms: a.ms + x.ms }); }
    // Per hour for one day, per day for longer.
    const keys = days === 1
      ? Array.from({ length: 24 }, (_, i) => { const t = new Date(Date.now() - (23 - i) * 3600_000); return [day(t), String(t.getUTCHours()).padStart(2, '0')]; })
      : lastDays(days).map((d) => [d, '']);
    const series = keys.map((k) => {
      const rs = apiRows.filter((x) => x.date === k[0] && (!k[1] || x.hour === k[1]));
      const n = rs.reduce((a, x) => a + x.n, 0);
      return { ms: n ? rs.reduce((a, x) => a + x.ms, 0) / n : 0, slow: rs.reduce((a, x) => a + x.slow, 0) };
    });
    return {
      routes: [...by.entries()].sort((a, b) => b[1].n - a[1].n), apps: [...appBy.entries()], series,
      labels: keys.map((k) => (k[1] ? `${k[1]}:00` : shortDate(k[0]))), every: days === 1 ? 3 : Math.ceil(days / 7),
    };
  }, [data, days]);

  if (error && !data) return <LoadError error={error} />;
  if (!m) return <PageSkeleton />;
  const avg = (x: Sum) => (x.n ? x.ms / x.n : 0);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro actions={
        <ToggleGroup type="single" variant="outline" size="sm" value={String(days)} onValueChange={(v) => v && go(`performance?${v}`)}>
          <ToggleGroupItem value="1">24 h</ToggleGroupItem><ToggleGroupItem value="7">7 days</ToggleGroupItem><ToggleGroupItem value="14">14 days</ToggleGroupItem>
        </ToggleGroup>}>
        How fast the server answers, per route, and how long the app takes to open on nurses' phones. A request over 3 s counts as slow.
      </PageIntro>

      <Card>
        <CardHeader><CardTitle className="text-base">Average response time</CardTitle></CardHeader>
        <CardContent><LinesChart labels={m.labels} every={m.every} fmt={msTxt} height={190} series={[{ key: 'ms', name: 'Avg response', color: 'var(--chart-3)', values: m.series.map((x) => x.ms) }]} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Slow requests</CardTitle><CardDescription>Over 3 s</CardDescription></CardHeader>
        <CardContent><BarsChart labels={m.labels} every={m.every} height={160} series={[{ key: 'slow', name: 'Slow', color: 'var(--chart-2)', values: m.series.map((x) => x.slow) }]} /></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">By route</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {m.routes.length === 0 ? <Empty>No requests yet.</Empty> : (
            <>
              <Table className="hidden md:table">
                <TableHeader><TableRow><TableHead>Route</TableHead><TableHead className="text-right">Requests</TableHead><TableHead className="text-right">Avg</TableHead><TableHead className="text-right">Slow</TableHead><TableHead className="text-right">4xx</TableHead><TableHead className="text-right">5xx</TableHead></TableRow></TableHeader>
                <TableBody>
                  {m.routes.map(([k, x]) => (
                    <TableRow key={k}>
                      <TableCell className="font-mono text-xs">{k}</TableCell><TableCell className="text-right tabular-nums">{num(x.n)}</TableCell>
                      <TableCell className={`text-right tabular-nums ${avg(x) > 2000 ? 'text-warning-foreground font-medium' : ''}`}>{x.n ? msTxt(avg(x)) : '—'}</TableCell>
                      <TableCell className="text-right tabular-nums">{num(x.slow)}</TableCell><TableCell className="text-right tabular-nums">{num(x.e4)}</TableCell>
                      <TableCell className={`text-right tabular-nums ${x.e5 ? 'font-medium text-destructive' : ''}`}>{num(x.e5)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ul className="space-y-2 md:hidden">
                {m.routes.map(([k, x]) => (
                  <li key={k} className="rounded-lg border p-3">
                    <p className="break-all font-mono text-xs">{k}</p>
                    <dl className="mt-2 grid grid-cols-5 gap-1 text-center text-xs">
                      {[['Requests', num(x.n)], ['Avg', x.n ? msTxt(avg(x)) : '—'], ['Slow', num(x.slow)], ['4xx', num(x.e4)], ['5xx', num(x.e5)]].map(([l, v]) => <div key={l}><dt className="text-muted-foreground">{l}</dt><dd className="font-medium tabular-nums">{v}</dd></div>)}
                    </dl>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="text-xs text-muted-foreground">AI routes (/sim/*, /ask) return quickly and do the AI work in the background, so their times show the server, not the model.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">App load time</CardTitle><CardDescription>From the nurses' browsers</CardDescription></CardHeader>
        <CardContent>
          {m.apps.length === 0 ? <Empty>No reports yet.</Empty> : (
            <Table>
              <TableHeader><TableRow><TableHead>What</TableHead><TableHead className="text-right">Visits</TableHead><TableHead className="text-right">Avg time to usable</TableHead></TableRow></TableHeader>
              <TableBody>{m.apps.map(([k, x]) => <TableRow key={k}><TableCell>{k.slice(4)}</TableCell><TableCell className="text-right tabular-nums">{num(x.n)}</TableCell><TableCell className="text-right tabular-nums">{x.n ? msTxt(x.ms / x.n) : '—'}</TableCell></TableRow>)}</TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
