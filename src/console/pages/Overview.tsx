import { AlertTriangle, Flag, Gauge, Radio, Wallet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/console/components/ui/card';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/console/components/ui/alert';
import { useApi, useInterval, ago } from '../lib/use-api';
import type { LogEntry } from '../lib/types';

interface Health {
  requests: { total: number; e5: number; errorRate: number; avgMs: number };
  app: { loads: number; avgLoadMs: number };
  spend: { today: number; month: number; calls: number; fails: number; dailyCap: number; monthlyCap: number; warning: boolean; unpriced: string[] };
  rooms: { open: number; nurses: number };
  flags: { open: number };
  keys: { anthropic: boolean; openai: boolean };
  switches: { maintenance: boolean };
  recentErrors: LogEntry[];
}

const usd = (n: number) => `$${n.toFixed(n < 10 ? 2 : 0)}`;

function Stat({ icon: Icon, label, value, hint, tone }: { icon: typeof Gauge; label: string; value: string; hint?: string; tone?: 'bad' | 'warn' }) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4">
        <CardDescription>{label}</CardDescription>
        <Icon className={`size-4 ${tone === 'bad' ? 'text-destructive' : tone === 'warn' ? 'text-warning' : 'text-muted-foreground'}`} />
      </CardHeader>
      <CardContent className="px-4">
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function Overview({ onGo }: { onGo: (id: string) => void }) {
  const { data: h, error, reload } = useApi<Health>('/admin/health');
  useInterval(() => void reload(true), 30_000);

  if (error) return <Alert variant="destructive"><AlertTriangle /><AlertTitle>Could not load the overview</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>;
  if (!h) return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>;

  const alerts: string[] = [];
  if (h.switches.maintenance) alerts.push('Maintenance mode is on: nurses see a notice instead of the game.');
  if (h.spend.warning) alerts.push('AI spend is past its warning line.');
  if (!h.keys.anthropic && !h.keys.openai) alerts.push('No AI key is set, so Nova, cases and card drafts are off.');
  if (h.spend.unpriced.length) alerts.push(`No price for ${h.spend.unpriced.join(', ')}: its cost counts as $0.`);
  if (h.requests.errorRate > 0.05 && h.requests.total > 20) alerts.push(`${(h.requests.errorRate * 100).toFixed(1)}% of requests failed in the last 24 hours.`);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {alerts.map((a) => <Alert key={a} variant="destructive"><AlertTriangle /><AlertTitle>Needs attention</AlertTitle><AlertDescription>{a}</AlertDescription></Alert>)}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Gauge} label="Requests, 24 h" value={h.requests.total.toLocaleString()} hint={`${Math.round(h.requests.avgMs)} ms on average`} />
        <Stat icon={AlertTriangle} label="Server errors" value={h.requests.e5.toLocaleString()} hint={`${(h.requests.errorRate * 100).toFixed(1)}% of requests`} tone={h.requests.errorRate > 0.05 ? 'bad' : undefined} />
        <Stat icon={Wallet} label="AI spend today" value={usd(h.spend.today)} hint={`${usd(h.spend.month)} this month${h.spend.dailyCap ? ` · cap ${usd(h.spend.dailyCap)}/day` : ''}`} tone={h.spend.warning ? 'warn' : undefined} />
        <Stat icon={Radio} label="Live shifts" value={String(h.rooms.open)} hint={`${h.rooms.nurses} nurses · ${h.flags.open} open reports`} />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div><CardTitle className="text-base">Recent errors</CardTitle><CardDescription>Latest problems from the server and the app.</CardDescription></div>
          <Button variant="outline" size="sm" onClick={() => onGo('logs?level=error')}>Open logs</Button>
        </CardHeader>
        <CardContent>
          {h.recentErrors.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No errors. Nice.</p> : (
            <ul className="divide-y">
              {h.recentErrors.map((e) => (
                <li key={e.id} className="flex items-start gap-3 py-2.5">
                  <Flag className="mt-0.5 size-4 shrink-0 text-destructive" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm">{e.msg}</p>
                    <p className="text-xs text-muted-foreground">{ago(e.at)} · {e.kind}{e.route ? ` · ${e.route}` : ''}</p>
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
