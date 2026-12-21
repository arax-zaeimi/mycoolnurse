import { useState } from 'react';
import { ChevronDown, Download } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/console/components/ui/collapsible';
import { Input } from '@/console/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/console/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/console/components/ui/toggle-group';
import { Empty, LoadError, PageIntro, PageSkeleton } from '../components/page';
import { ago, errText, useApi } from '../lib/use-api';
import { day, download, when } from '../lib/format';

interface Flag { id: string; at: string; status: string; kind: string; reason: string; ref: string; title: string; comment: string; who: string; name?: string; snapshot?: unknown; caseCopy?: unknown; note?: string; reviewedBy?: string; reviewedAt?: string }
const STATUSES: [string, string][] = [['new', 'New'], ['reviewing', 'In review'], ['confirmed', 'Confirmed'], ['fixed', 'Fixed'], ['rejected', 'Not a problem']];
const REASON: Record<string, string> = { wrong: 'Wrong', unsafe: 'Unsafe', unclear: 'Unclear', outdated: 'Outdated', typo: 'Typo', other: 'Other' };

function FlagCard({ f, onSaved }: { f: Flag; onSaved: (status: string) => void }) {
  const [note, setNote] = useState(f.note || '');
  const [status, setStatus] = useState(f.status);
  const [busy, setBusy] = useState(false);
  const set = async (next: string) => {
    if (!next || busy) return;
    setBusy(true);
    try { await api('/admin/flags/' + encodeURIComponent(f.id), { method: 'POST', body: { status: next, note: note.trim() } }); setStatus(next); toast.success('Saved. The nurse sees the outcome.'); onSaved(next); } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const seen = (f.caseCopy || f.snapshot) as unknown;
  return (
    <Card>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={f.reason === 'unsafe' ? 'destructive' : 'outline'}>{REASON[f.reason] || f.reason}</Badge>
          <CardTitle className="min-w-0 break-words text-base">{f.title || f.ref}</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground">{f.kind} · {when(f.at)} · {f.name || (f.who.startsWith('u:') ? 'nurse' : 'guest')}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {f.comment && <blockquote className="border-l-2 pl-3 text-sm">{f.comment}</blockquote>}
        {seen != null && (
          <Collapsible>
            <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-ml-2 group">What the nurse saw{f.caseCopy ? ' (with answer key)' : ''}<ChevronDown className="transition-transform group-data-[state=open]:rotate-180" /></Button></CollapsibleTrigger>
            <CollapsibleContent><pre className="mt-2 max-h-72 overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(seen, null, 2)}</pre></CollapsibleContent>
          </Collapsible>
        )}
        <Input aria-label="Note for the nurse" placeholder="Note for the nurse (optional): what you found, the source…" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
        <ToggleGroup type="single" variant="outline" size="sm" value={status} onValueChange={(v) => void set(v)} className="flex-wrap justify-start" disabled={busy}>
          {STATUSES.map(([k, l]) => <ToggleGroupItem key={k} value={k}>{l}</ToggleGroupItem>)}
        </ToggleGroup>
        {f.reviewedBy && <p className="text-xs text-muted-foreground">Last set by {f.reviewedBy} {ago(f.reviewedAt || f.at)}</p>}
      </CardContent>
    </Card>
  );
}

export function Flags({ arg, go }: { arg: string; go: (h: string) => void }) {
  const status = arg || 'new';
  const { data, error, reload } = useApi<{ flags: Flag[]; counts: Record<string, number> }>('/admin/flags?status=' + encodeURIComponent(status));
  if (error && !data) return <LoadError error={error} />;
  if (!data) return <PageSkeleton rows={3} />;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageIntro actions={<Button variant="outline" size="sm" onClick={() => download(`mycoolnurse-reports-${day()}.json`, JSON.stringify(data.flags, null, 2))}><Download /> Export JSON</Button>}>
        Nurses flag content that looks wrong, unsafe, unclear or out of date. Check each against the official source with a clinician, then set the outcome: the nurse sees it in the app. Confirmed live-case reports keep a copy of the stage with its answer key.
      </PageIntro>
      <Tabs value={status} onValueChange={(v) => go(`flags?${v}`)}>
        <div className="overflow-x-auto"><TabsList>
          {[['all', 'All'], ...STATUSES].map(([k, l]) => <TabsTrigger key={k} value={k}>{l}{k !== 'all' && <span className="ml-1.5 rounded-full bg-muted px-1.5 text-xs tabular-nums">{data.counts[k] || 0}</span>}</TabsTrigger>)}
        </TabsList></div>
      </Tabs>
      {data.flags.length === 0 ? <Card><CardContent><Empty>Nothing here.</Empty></CardContent></Card> : data.flags.map((f) => <FlagCard key={f.id} f={f} onSaved={() => void reload(true)} />)}
    </div>
  );
}
