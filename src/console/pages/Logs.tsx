import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent } from '@/console/components/ui/card';
import { Input } from '@/console/components/ui/input';
import { Label } from '@/console/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/console/components/ui/sheet';
import { Switch } from '@/console/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Alert, AlertDescription } from '@/console/components/ui/alert';
import { cn } from '@/console/lib/utils';
import { download } from '../lib/format';
import { PageIntro } from '../components/page';
import { useNurse } from '../components/nurse-sheet';
import { errText, useInterval } from '../lib/use-api';
import type { LogEntry } from '../lib/types';

const KINDS = ['request', 'ai', 'moderation', 'audit', 'room', 'client', 'flag', 'budget', 'auth', 'job'];
const today = () => new Date().toISOString().slice(0, 10);
const LEVEL: Record<LogEntry['level'], string> = {
  error: 'border-destructive/40 bg-destructive/10 text-destructive',
  warn: 'border-warning/50 bg-warning/15 text-foreground',
  info: 'text-muted-foreground',
};
interface Grafana { sending: boolean; url: string | null }
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** The log, or with `audit` only what admins changed (who changed what). */
export function Logs({ arg, audit = false }: { arg: string; audit?: boolean }) {
  const start = useMemo(() => new URLSearchParams(arg), [arg]);
  const [date, setDate] = useState(start.get('date') || today());
  const [level, setLevel] = useState(start.get('level') || 'all');
  const [kind, setKind] = useState(audit ? 'audit' : start.get('kind') || 'all');
  const [who, setWho] = useState(start.get('who') || '');
  const [whoNow, setWhoNow] = useState(start.get('who') || '');
  const [q, setQ] = useState('');
  const [qNow, setQNow] = useState('');
  const [live, setLive] = useState(false);
  const [rows, setRows] = useState<LogEntry[] | null>(null);
  const [next, setNext] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<LogEntry | null>(null);
  const openNurse = useNurse();
  const [grafana, setGrafana] = useState<Grafana | null>(null);

  // A link from another page (#logs?level=error) sets the filters.
  useEffect(() => { setLevel(start.get('level') || 'all'); setKind(audit ? 'audit' : start.get('kind') || 'all'); if (start.get('who')) { setWho(start.get('who')!); setWhoNow(start.get('who')!); } if (start.get('date')) setDate(start.get('date')!); }, [start]);
  useEffect(() => { const t = setTimeout(() => setQNow(q), 350); return () => clearTimeout(t); }, [q]);
  useEffect(() => { const t = setTimeout(() => setWhoNow(who.trim()), 350); return () => clearTimeout(t); }, [who]);

  const query = useCallback((after?: string) => {
    const p = new URLSearchParams({ date, limit: '100' });
    if (level !== 'all') p.set('level', level);
    if (kind !== 'all') p.set('kind', kind);
    if (qNow.trim()) p.set('q', qNow.trim());
    if (whoNow) p.set('who', whoNow);
    if (after) p.set('after', after);
    return api<{ entries: LogEntry[]; next?: string; grafana?: Grafana }>(`/admin/logs?${p}`);
  }, [date, level, kind, qNow, whoNow]);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setBusy(true);
    try { const r = await query(); setRows(r.entries); setNext(r.next); setGrafana(r.grafana || null); setError(null); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }, [query]);
  useEffect(() => { void load(); }, [load]);
  useInterval(() => void load(true), 5000, live && date === today());

  const more = async () => {
    if (!next) return;
    setBusy(true);
    try { const r = await query(next); setRows((x) => [...(x || []), ...r.entries]); setNext(r.next); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro actions={<Button variant="outline" size="sm" disabled={!rows?.length} onClick={() => download(`mycoolnurse-${audit ? 'audit' : 'log'}-${date}.json`, JSON.stringify(rows, null, 2))}><Download /> Export</Button>}>
        {audit ? 'Who changed what: settings, nurses, bans, reports and rooms. Kept for the log retention set on the App & features page.' : "Errors, slow requests, AI calls, moderation, admin actions and the app's own crash reports. One day at a time (UTC)."}
      </PageIntro>
      {grafana && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Badge variant="outline" className={grafana.sending ? 'border-success/40 text-foreground' : 'text-muted-foreground'}>
            <span className={cn('mr-1.5 inline-block size-1.5 rounded-full', grafana.sending ? 'bg-success' : 'bg-muted-foreground')} />
            {grafana.sending ? 'Also sent to Grafana' : 'Grafana not connected'}
          </Badge>
          {grafana.url && <a className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline" href={`${grafana.url}/explore`} target="_blank" rel="noopener noreferrer">Open Grafana <ExternalLink className="size-3.5" /></a>}
          {!grafana.sending && <span className="text-muted-foreground">This page reads the app's own log; Grafana adds traces and longer search.</span>}
        </div>
      )}
      <Card className="py-4">
        <CardContent className="grid grid-cols-2 gap-3 px-4 md:flex md:flex-wrap md:items-end">
          <div className="space-y-1.5 md:w-36"><Label htmlFor="d">Day (UTC)</Label><Input id="d" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} /></div>
          <div className="space-y-1.5 md:w-40"><Label>Level</Label>
            <Select value={level} onValueChange={setLevel}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All</SelectItem><SelectItem value="warn">Warnings and errors</SelectItem><SelectItem value="error">Errors only</SelectItem></SelectContent></Select></div>
          {!audit && (
            <div className="col-span-2 space-y-1.5 md:col-span-1 md:w-36"><Label>Kind</Label>
              <Select value={kind} onValueChange={setKind}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All kinds</SelectItem>{KINDS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent></Select></div>
          )}
          <div className="col-span-2 space-y-1.5 md:col-span-1 md:min-w-48 md:flex-1"><Label htmlFor="q">Search</Label>
            <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input id="q" className="pl-8" placeholder="Text, route, person…" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
          <div className="col-span-2 space-y-1.5 md:col-span-1 md:w-44"><Label htmlFor="who">Who</Label><Input id="who" placeholder="u:… or d:…" value={who} onChange={(e) => setWho(e.target.value)} /></div>
          <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1">
            <label className="flex items-center gap-2 text-sm"><Switch checked={live} onCheckedChange={setLive} disabled={date !== today()} /> Live tail</label>
            <Button variant="outline" size="icon" onClick={() => void load()} aria-label="Refresh"><RefreshCw className={cn(busy && 'animate-spin')} /></Button>
          </div>
        </CardContent>
      </Card>

      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {!rows && !error && <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>}
      {rows && rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nothing logged for these filters.</p>}

      {rows && rows.length > 0 && (
        <>
          {/* Wide screens: a table. Phones: one card per entry. */}
          <Card className="hidden py-0 md:block">
            <Table>
              <TableHeader><TableRow><TableHead className="w-24">Time</TableHead><TableHead className="w-20">Level</TableHead><TableHead className="w-24">Kind</TableHead><TableHead>Message</TableHead><TableHead className="w-36">Who</TableHead><TableHead className="w-24 text-right">Took</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((e) => (
                  <TableRow key={e.id} className="cursor-pointer" onClick={() => setOpen(e)}>
                    <TableCell className="tabular-nums text-muted-foreground">{time(e.at)}</TableCell>
                    <TableCell><Badge variant="outline" className={LEVEL[e.level]}>{e.level}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{e.kind}</TableCell>
                    <TableCell className="max-w-0 truncate" title={e.msg}>{e.msg}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{e.who?.slice(0, 14)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{e.ms ? `${e.ms} ms` : ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <ul className="space-y-2 md:hidden">
            {rows.map((e) => (
              <li key={e.id}>
                <button onClick={() => setOpen(e)} className="w-full rounded-lg border bg-card p-3 text-left active:bg-accent">
                  <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline" className={LEVEL[e.level]}>{e.level}</Badge><span>{e.kind}</span><span className="ml-auto tabular-nums">{time(e.at)}</span>
                  </div>
                  <p className="line-clamp-3 break-words text-sm">{e.msg}</p>
                </button>
              </li>
            ))}
          </ul>
          {next && <div className="flex justify-center"><Button variant="outline" onClick={() => void more()} disabled={busy}>Load more</Button></div>}
        </>
      )}

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2"><Badge variant="outline" className={LEVEL[open.level]}>{open.level}</Badge>{open.kind}</SheetTitle>
                <SheetDescription>{new Date(open.at).toLocaleString()}{open.who ? ` · ${open.who}` : ''}</SheetDescription>
              </SheetHeader>
              <div className="space-y-3 px-4 pb-6">
                <p className="break-words text-sm">{open.msg}</p>
                {open.who?.startsWith('u:') && <Button variant="outline" size="sm" onClick={() => { openNurse(open.who!.slice(2)); setOpen(null); }}>Open this nurse</Button>}
                {open.route && <p className="text-xs text-muted-foreground">Route: {open.route}{open.ms ? ` · ${open.ms} ms` : ''}</p>}
                {open.trace && (
                  <div className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-xs">
                    <span className="text-muted-foreground">Trace</span>
                    <code className="min-w-0 flex-1 break-all">{open.trace}</code>
                    <Button variant="ghost" size="sm" onClick={() => void navigator.clipboard.writeText(open.trace!).then(() => toast.success('Trace id copied'))}><Copy /> Copy</Button>
                  </div>
                )}
                {open.data && <pre className="max-h-[60svh] overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(open.data, null, 2)}</pre>}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
