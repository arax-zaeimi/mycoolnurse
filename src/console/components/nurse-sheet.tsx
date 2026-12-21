// One nurse in a side panel, opened from any page: spend, standing, progress and today's log.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/console/components/ui/sheet';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Alert, AlertDescription } from '@/console/components/ui/alert';
import { LinesChart } from './charts';
import { useDialogs } from './confirm';
import { Stat } from './page';
import { errText } from '../lib/use-api';
import { money, shortDate, timeOf, when } from '../lib/format';
import type { LogEntry } from '../lib/types';

interface NurseDetail {
  spend: { date: string; usd: number; calls: number }[];
  moderation: { strikes: { at: string; category: string; text: string; where: string }[]; refused: number; banned?: boolean; mutedUntil?: string; reason?: string; name?: string };
  progress: null | { name?: string; xp?: number; [k: string]: unknown };
  log: LogEntry[];
}

const Ctx = createContext<(sub: string, username?: string) => void>(() => {});
export const useNurse = () => useContext(Ctx);

export function NurseProvider({ children }: { children: React.ReactNode }) {
  const [who, setWho] = useState<{ sub: string; username: string } | null>(null);
  const open = useCallback((sub: string, username = '') => setWho({ sub, username }), []);
  return <Ctx.Provider value={open}>{children}<NurseSheet who={who} onClose={() => setWho(null)} /></Ctx.Provider>;
}

function NurseSheet({ who, onClose }: { who: { sub: string; username: string } | null; onClose: () => void }) {
  const { prompt } = useDialogs();
  const [d, setD] = useState<NurseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!who) return;
    let live = true;
    setError(null);
    api<NurseDetail>('/admin/user?sub=' + encodeURIComponent(who.sub)).then((r) => { if (live) setD(r); }).catch((e) => { if (live) setError(errText(e)); });
    return () => { live = false; setD(null); };
  }, [who, n]);

  const act = async (action: string) => {
    if (!who) return;
    let reason = '';
    if (action === 'ban') {
      const r = await prompt({ title: 'Ban this nurse?', description: 'They are blocked from chat and co-op. They don\'t see your reason.', label: 'Reason', initial: 'community rules', action: 'Ban', destructive: true });
      if (r === null) return;
      reason = r;
    }
    try { await api('/admin/moderation/' + encodeURIComponent(who.sub), { method: 'POST', body: { action, reason, username: who.username } }); toast.success('Done'); setN((x) => x + 1); } catch (e) { toast.error(errText(e)); }
  };

  const m = d?.moderation;
  const total = d?.spend.reduce((a, x) => a + x.usd, 0) || 0;
  const muted = !!m?.mutedUntil && Date.parse(m.mutedUntil) > Date.now();
  return (
    <Sheet open={!!who} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{m?.name || d?.progress?.name || 'Nurse'}</SheetTitle>
          <SheetDescription className="break-all font-mono text-xs">{who?.sub}</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-4 pb-6">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {!d && !error && <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>}
          {d && m && (
            <>
              <div className="grid grid-cols-2 gap-3"><Stat label="AI spend, 30 days" value={money(total)} /><Stat label="Refused messages" value={m.refused} /></div>
              <LinesChart series={[{ key: 'usd', name: 'AI spend', color: 'var(--chart-1)', values: d.spend.map((x) => x.usd) }]} labels={d.spend.map((x) => shortDate(x.date))} fmt={money} every={7} height={140} />
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Standing</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {m.banned ? <Badge variant="destructive">Banned</Badge> : muted ? <Badge variant="outline">Muted</Badge> : m.strikes.length ? <Badge variant="outline">{m.strikes.length} strike(s)</Badge> : <Badge variant="outline" className="border-success/40 text-success">Good standing</Badge>}
                  {m.banned && m.reason && <span className="text-sm text-muted-foreground">{m.reason}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {m.banned ? <Button size="sm" variant="outline" onClick={() => void act('unban')}>Unban</Button> : <Button size="sm" variant="destructive" onClick={() => void act('ban')}>Ban</Button>}
                  <Button size="sm" variant="outline" onClick={() => void act('clear')}>Clear strikes</Button>
                  <Button size="sm" variant="outline" onClick={() => void act('unmute')}>Unmute</Button>
                </div>
                {m.strikes.length > 0 && (
                  <Table>
                    <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Why</TableHead><TableHead>Message</TableHead></TableRow></TableHeader>
                    <TableBody>{m.strikes.slice().reverse().map((s, i) => <TableRow key={i}><TableCell className="whitespace-nowrap text-xs">{when(s.at)}</TableCell><TableCell className="text-xs">{s.category}</TableCell><TableCell className="whitespace-normal break-words text-xs">{s.text}</TableCell></TableRow>)}</TableBody>
                  </Table>
                )}
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Progress</h3>
                {d.progress ? <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(d.progress, null, 2)}</pre> : <p className="text-sm text-muted-foreground">No saved progress.</p>}
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Today's log</h3>
                {d.log.length === 0 ? <p className="text-sm text-muted-foreground">Nothing logged today.</p> : (
                  <ul className="divide-y rounded-md border">
                    {d.log.map((e, i) => <li key={i} className="flex gap-2 p-2 text-xs"><span className="w-16 shrink-0 tabular-nums text-muted-foreground">{timeOf(e.at)}</span><Badge variant="outline" className="h-5 shrink-0">{e.level}</Badge><span className="min-w-0 break-words">{e.msg}</span></li>)}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
