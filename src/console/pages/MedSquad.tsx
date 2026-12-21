import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Plus, Search, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { UNIT_LABEL } from '@/data/departments';
import { Alert, AlertDescription, AlertTitle } from '@/console/components/ui/alert';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Input } from '@/console/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Switch } from '@/console/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/console/components/ui/tabs';
import { cn } from '@/console/lib/utils';
import { BuddyPreview } from '../components/buddy-preview';
import { DraftDialog } from '../components/draft-dialog';
import { MedEditor } from '../components/med-editor';
import { ago, errText, useApi, useInterval } from '../lib/use-api';
import type { MedJob, MedRow, MedStatus } from '../lib/types';

type Tab = 'all' | MedStatus | 'review';
const STATUS_STYLE: Record<MedStatus, string> = {
  published: 'border-success/40 bg-success/10 text-success',
  draft: 'border-warning/50 bg-warning/15 text-foreground',
  archived: 'text-muted-foreground',
};
const ORIGIN: Record<MedRow['origin'], string> = { seed: 'Built-in', ai: 'AI draft', admin: 'Admin' };
const unitName = (u: string) => (UNIT_LABEL as Record<string, string>)[u] || u;

function JobLine({ j }: { j: MedJob }) {
  const text = j.state === 'running' ? 'Writing the card…'
    : j.state === 'error' ? j.error || 'Failed'
    : j.result === 'proposal' ? 'A newer draft is waiting on the existing card.'
    : j.result === 'published' ? 'Published automatically.' : 'Draft ready for review.';
  return (
    <li className="flex items-start gap-2.5 py-2">
      {j.state === 'running' ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-primary" /> : j.state === 'error' ? <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{j.drug} <span className="font-normal text-muted-foreground">· {ago(j.at)}{j.usd ? ` · $${j.usd.toFixed(3)}` : ''}</span></p>
        <p className="break-words text-xs text-muted-foreground">{text}{j.note ? ` ${j.note}` : ''}</p>
      </div>
    </li>
  );
}

export function MedSquad() {
  const meds = useApi<{ items: MedRow[] }>('/admin/meds');
  const jobs = useApi<{ jobs: MedJob[] }>('/admin/meds-jobs');
  const settings = useApi<{ settings: { medAutoPublish: boolean } }>('/admin/overview');
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [unit, setUnit] = useState('all');
  const [editing, setEditing] = useState<MedRow | 'new' | null>(null);
  const [drafting, setDrafting] = useState(false);

  const running = !!jobs.data?.jobs.some((j) => j.state === 'running');
  const was = useRef(false);
  useInterval(() => void jobs.reload(true), 3000, running);
  useEffect(() => { if (was.current && !running) void meds.reload(true); was.current = running; }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = meds.data?.items;
  const counts = useMemo(() => {
    const c = { all: 0, published: 0, draft: 0, archived: 0, review: 0 };
    for (const m of items || []) { c.all++; c[m.status]++; if (m.proposal) c.review++; }
    return c;
  }, [items]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (items || []).filter((m) => (tab === 'all' || (tab === 'review' ? !!m.proposal : m.status === tab))
      && (unit === 'all' || m.depts.includes(unit as never))
      && (!s || `${m.name} ${m.nick} ${m.cls} ${m.brand}`.toLowerCase().includes(s)));
  }, [items, tab, q, unit]);
  const haveIds = useMemo(() => new Set((items || []).map((m) => m.lib || m.id)), [items]);

  const auto = settings.data?.settings.medAutoPublish ?? false;
  const setAuto = async (on: boolean) => {
    try {
      await api('/admin/settings', { method: 'PUT', body: { medAutoPublish: on } });
      settings.setData((d) => (d ? { settings: { ...d.settings, medAutoPublish: on } } : d));
      toast.success(on ? 'Fully proven drafts now go live by themselves.' : 'Every draft now waits for your review.');
    } catch (e) { toast.error(errText(e)); }
  };

  const recent = (jobs.data?.jobs || []).slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 basis-full sm:basis-0 sm:flex-1"><p className="text-sm text-muted-foreground">Cards nurses see in the Med Squad. The AI drafts them from official labels; you review and publish.</p></div>
        <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setEditing('new')}><Plus /> New card</Button>
        <Button className="flex-1 sm:flex-none" onClick={() => setDrafting(true)}><Sparkles /> Draft with AI</Button>
      </div>

      {(recent.length > 0) && (
        <Card className="py-4">
          <CardHeader className="px-4"><CardTitle className="text-sm">AI drafts</CardTitle><CardDescription>{running ? 'Working…' : 'Recent'}</CardDescription></CardHeader>
          <CardContent className="px-4"><ul className="divide-y">{recent.map((j) => <JobLine key={j.sk} j={j} />)}</ul></CardContent>
        </Card>
      )}

      <Card className="py-3">
        <CardContent className="flex items-center justify-between gap-3 px-4">
          <div className="min-w-0"><p className="text-sm font-medium">Publish fully proven drafts automatically</p><p className="text-xs text-muted-foreground">Only when every statement kept its quote and passed the second check. Off: every draft waits for you.</p></div>
          <Switch checked={auto} onCheckedChange={(v) => void setAuto(v)} disabled={!settings.data} aria-label="Auto-publish" />
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="overflow-x-auto">
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList>
              <TabsTrigger value="all">All {counts.all}</TabsTrigger><TabsTrigger value="published">Live {counts.published}</TabsTrigger>
              <TabsTrigger value="draft">Drafts {counts.draft}</TabsTrigger><TabsTrigger value="review">To review {counts.review}</TabsTrigger><TabsTrigger value="archived">Hidden {counts.archived}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="grid grid-cols-[1fr_9.5rem] gap-2 sm:max-w-xl">
          <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input className="pl-8" placeholder="Search name, class, brand" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search cards" /></div>
          <Select value={unit} onValueChange={setUnit}><SelectTrigger className="w-full" aria-label="Unit"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All units</SelectItem>{Object.keys(UNIT_LABEL).map((u) => <SelectItem key={u} value={u}>{unitName(u)}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>

      {meds.error && <Alert variant="destructive"><AlertCircle /><AlertTitle>Could not load the cards</AlertTitle><AlertDescription>{meds.error}</AlertDescription></Alert>}
      {!items && !meds.error && <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>}
      {items && rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">No cards match.</p>}

      {rows.length > 0 && (
        <>
          <Card className="hidden py-0 md:block">
            <Table>
              <TableHeader><TableRow><TableHead>Card</TableHead><TableHead>Class</TableHead><TableHead>Units</TableHead><TableHead>Status</TableHead><TableHead>Made by</TableHead><TableHead className="text-right">Changed</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((m) => (
                  <TableRow key={m.id} className="cursor-pointer" onClick={() => setEditing(m)}>
                    <TableCell>
                      <div className="flex items-center gap-3"><BuddyPreview m={m} /><div className="min-w-0"><div className="truncate font-medium">{m.name}</div><div className="truncate text-xs text-muted-foreground">{m.nick}</div></div></div>
                    </TableCell>
                    <TableCell className="max-w-48 truncate text-muted-foreground">{m.cls}</TableCell>
                    <TableCell><div className="flex flex-wrap gap-1">{m.depts.map((d) => <Badge key={d} variant="secondary">{unitName(d)}</Badge>)}</div></TableCell>
                    <TableCell><div className="flex flex-wrap items-center gap-1"><Badge variant="outline" className={STATUS_STYLE[m.status]}>{m.status === 'published' ? 'Live' : m.status === 'archived' ? 'Hidden' : 'Draft'}</Badge>{m.proposal && <Badge className="bg-primary/15 text-primary hover:bg-primary/15">Newer draft</Badge>}</div></TableCell>
                    <TableCell className="text-muted-foreground">{ORIGIN[m.origin]}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{m.updatedAt ? ago(m.updatedAt) : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          <ul className="space-y-2 md:hidden">
            {rows.map((m) => (
              <li key={m.id}>
                <button onClick={() => setEditing(m)} className="flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left active:bg-accent">
                  <BuddyPreview m={m} className="size-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{m.cls} · {m.depts.map(unitName).join(', ')}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      <Badge variant="outline" className={cn('h-5', STATUS_STYLE[m.status])}>{m.status === 'published' ? 'Live' : m.status === 'archived' ? 'Hidden' : 'Draft'}</Badge>
                      {m.proposal && <Badge className="h-5 bg-primary/15 text-primary hover:bg-primary/15">Newer draft</Badge>}
                      <span className="text-xs text-muted-foreground">{ORIGIN[m.origin]}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <DraftDialog open={drafting} onOpenChange={setDrafting} haveIds={haveIds} onStarted={() => void jobs.reload(true)} />
      <MedEditor row={editing === 'new' ? null : editing} open={editing !== null} onClose={() => setEditing(null)} onChanged={() => void meds.reload(true)} />
    </div>
  );
}
