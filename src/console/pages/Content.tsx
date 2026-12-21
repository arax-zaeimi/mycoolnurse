import { useMemo, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { TRACKS } from '@/data/academy';
import { Alert, AlertDescription } from '@/console/components/ui/alert';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Checkbox } from '@/console/components/ui/checkbox';
import { Input } from '@/console/components/ui/input';
import { Label } from '@/console/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Textarea } from '@/console/components/ui/textarea';
import { StepEditor, STEP_KINDS, blank, toDraft, toStep, type Draft, type StepKind } from '../components/step-editor';
import { useDialogs } from '../components/confirm';
import { Empty, Field, LoadError, PageIntro, PageSkeleton } from '../components/page';
import { errText, useApi } from '../lib/use-api';
import { when } from '../lib/format';
import type { Step } from '@/data/academy';

interface ContentItem { id: string; kind: 'lesson' | 'track'; trackId?: string; published: boolean; data: Record<string, unknown>; updatedAt: string; updatedBy: string }
interface LessonData { id: string; title: string; icon: string; blurb: string; steps: Step[] }
interface TrackData { id: string; name: string; full: string; icon: string; color: string; tagline: string; bridge: { title: string; points: string[] }; meds: { name: string; icon: string; ids: string[] }[]; lessons: unknown[] }
const ID = '[a-z0-9][a-z0-9\\-]{1,40}';
const label = (i: ContentItem) => `${i.data.icon ?? ''} ${i.data.title || i.data.full || i.id}`.trim();
const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);

function Back({ onClick }: { onClick: () => void }) { return <Button variant="outline" size="sm" onClick={onClick}><ArrowLeft /> Back</Button>; }

function LessonEditor({ item, tracks, onDone }: { item: ContentItem | null; tracks: { id: string; name: string }[]; onDone: (saved: boolean) => void }) {
  const d = (item?.data || { id: '', title: '', icon: '📘', blurb: '', steps: [] }) as unknown as LessonData;
  const [f, setF] = useState({ id: d.id, title: d.title, icon: d.icon, blurb: d.blurb, trackId: item?.trackId || tracks[0]?.id || '', published: !!item?.published });
  const [steps, setSteps] = useState<Draft[]>(() => (d.steps.length ? d.steps.map(toDraft) : [blank('card')]));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const move = (i: number, dir: -1 | 1) => setSteps((s) => { const j = i + dir; if (j < 0 || j >= s.length) return s; const c = [...s]; [c[i], c[j]] = [c[j], c[i]]; return c; });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const id = f.id.trim();
    const data = { id, title: f.title.trim(), icon: f.icon.trim(), blurb: f.blurb.trim(), steps: steps.map(toStep) };
    try {
      await api('/admin/content/' + encodeURIComponent('lesson:' + id), { method: 'PUT', body: { kind: 'lesson', trackId: f.trackId, published: f.published, data } });
      toast.success('Lesson saved'); onDone(true);
    } catch (x) { setError(errText(x)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2"><PageIntro>Write in plain words for a tired nurse. Each step cites the official page it came from.</PageIntro><Back onClick={() => onDone(false)} /></div>
      <Card>
        <CardHeader><CardTitle className="text-base">{item ? 'Edit lesson' : 'New lesson'}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Unit" htmlFor="trackId">
              <Select value={f.trackId} onValueChange={(v) => setF((x) => ({ ...x, trackId: v }))}>
                <SelectTrigger id="trackId" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{tracks.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Lesson id" htmlFor="id"><Input id="id" value={f.id} readOnly={!!item} pattern={ID} required placeholder="e.g. icu-chest-tubes" onChange={(e) => setF((x) => ({ ...x, id: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-[5rem_1fr] gap-4"><Field label="Icon" htmlFor="icon"><Input id="icon" maxLength={8} value={f.icon} onChange={(e) => setF((x) => ({ ...x, icon: e.target.value }))} /></Field><Field label="Title" htmlFor="title"><Input id="title" maxLength={60} required value={f.title} onChange={(e) => setF((x) => ({ ...x, title: e.target.value }))} /></Field></div>
          <Field label="Short description" htmlFor="blurb"><Input id="blurb" maxLength={120} required value={f.blurb} onChange={(e) => setF((x) => ({ ...x, blurb: e.target.value }))} /></Field>
        </CardContent>
      </Card>

      <h2 className="text-sm font-semibold">Steps</h2>
      {steps.map((s, i) => <StepEditor key={i} d={s} i={i} count={steps.length} onChange={(n) => setSteps((all) => all.map((x, j) => (j === i ? n : x)))} onMove={(dir) => move(i, dir)} onRemove={() => setSteps((all) => all.filter((_, j) => j !== i))} />)}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(STEP_KINDS) as StepKind[]).map((k) => <Button key={k} type="button" variant="outline" size="sm" onClick={() => setSteps((s) => [...s, blank(k)])}><Plus /> {STEP_KINDS[k]}</Button>)}
      </div>

      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <Card><CardFooter className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Checkbox id="pub" checked={f.published} onCheckedChange={(v) => setF((x) => ({ ...x, published: v === true }))} /><Label htmlFor="pub" className="font-normal">Published (visible to nurses)</Label></div>
        <Button type="submit" disabled={busy}>Save lesson</Button>
      </CardFooter></Card>
    </form>
  );
}

function UnitEditor({ item, onDone }: { item: ContentItem | null; onDone: (saved: boolean) => void }) {
  const d = (item?.data || { id: '', name: '', full: '', icon: '🏥', color: '#2ee6c5', tagline: '', bridge: { title: 'Coming from another unit?', points: [] }, meds: [], lessons: [] }) as unknown as TrackData;
  const [f, setF] = useState({
    id: d.id, name: d.name, icon: d.icon, full: d.full, tagline: d.tagline, color: d.color, bridge: d.bridge.points.join('\n'),
    meds: d.meds.map((g) => `${g.icon} ${g.name}: ${g.ids.join(', ')}`).join('\n'), published: !!item?.published,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const text = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const meds = lines(f.meds).map((l) => {
      const m = l.match(/^(\S+)\s+([^:]+):\s*(.*)$/);
      return m ? { icon: m[1], name: m[2].trim(), ids: m[3].split(',').map((x) => x.trim()).filter(Boolean) } : { icon: '💊', name: l, ids: [] as string[] };
    });
    const data = { id: f.id.trim(), name: f.name.trim(), full: f.full.trim(), icon: f.icon.trim(), color: f.color, tagline: f.tagline.trim(), bridge: { title: 'Coming from another unit?', points: lines(f.bridge) }, meds, lessons: d.lessons };
    try {
      await api('/admin/content/' + encodeURIComponent('track:' + data.id), { method: 'PUT', body: { kind: 'track', published: f.published, data } });
      toast.success('Unit saved'); onDone(true);
    } catch (x) { setError(errText(x)); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2"><PageIntro>A new Academy unit (for example Hemodialysis or Emergency). Save it, then add lessons to it with "New lesson".</PageIntro><Back onClick={() => onDone(false)} /></div>
      <Card>
        <CardHeader><CardTitle className="text-base">{item ? 'Edit unit' : 'New unit'}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Unit id" htmlFor="uid"><Input id="uid" value={f.id} readOnly={!!item} pattern={ID} required placeholder="e.g. er" onChange={text('id')} /></Field>
            <Field label="Short name" htmlFor="name"><Input id="name" value={f.name} maxLength={30} required placeholder="ER" onChange={text('name')} /></Field>
          </div>
          <div className="grid grid-cols-[5rem_1fr] gap-4"><Field label="Icon" htmlFor="uicon"><Input id="uicon" maxLength={8} value={f.icon} onChange={text('icon')} /></Field><Field label="Full name" htmlFor="full"><Input id="full" maxLength={60} required placeholder="Emergency Department" value={f.full} onChange={text('full')} /></Field></div>
          <div className="grid grid-cols-[1fr_5rem] gap-4"><Field label="Tagline" htmlFor="tagline"><Input id="tagline" maxLength={140} required value={f.tagline} onChange={text('tagline')} /></Field><Field label="Colour" htmlFor="color"><Input id="color" type="color" className="p-1" value={f.color} onChange={text('color')} /></Field></div>
          <Field label={'"Coming from another unit?" points (one per line)'} htmlFor="bridge"><Textarea id="bridge" rows={4} value={f.bridge} onChange={text('bridge')} /></Field>
          <Field label={'Drug groups: one per line as "icon Name: drug-id, drug-id" (ids from the Drug Library)'} htmlFor="meds"><Textarea id="meds" rows={4} placeholder="💉 Pressors: norepinephrine, epinephrine" value={f.meds} onChange={text('meds')} /></Field>
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        </CardContent>
        <CardFooter className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Checkbox id="upub" checked={f.published} onCheckedChange={(v) => setF((x) => ({ ...x, published: v === true }))} /><Label htmlFor="upub" className="font-normal">Published</Label></div>
          <Button type="submit" disabled={busy}>Save unit</Button>
        </CardFooter>
      </Card>
    </form>
  );
}

type View = { kind: 'list' } | { kind: 'lesson'; item: ContentItem | null } | { kind: 'unit'; item: ContentItem | null };

export function Content() {
  const { data, error, reload } = useApi<{ items: ContentItem[] }>('/admin/content');
  const { confirm } = useDialogs();
  const [view, setView] = useState<View>({ kind: 'list' });
  const customTracks = useMemo(() => (data?.items || []).filter((i) => i.kind === 'track'), [data]);
  const tracks = useMemo(() => [...TRACKS.map((t) => ({ id: t.id as string, name: t.full })), ...customTracks.map((t) => ({ id: String(t.data.id), name: String(t.data.full) }))], [customTracks]);

  if (error && !data) return <LoadError error={error} />;
  if (!data) return <PageSkeleton rows={3} />;
  const done = (saved: boolean) => { setView({ kind: 'list' }); if (saved) void reload(true); window.scrollTo(0, 0); };
  if (view.kind === 'lesson') return <LessonEditor item={view.item} tracks={tracks} onDone={done} />;
  if (view.kind === 'unit') return <UnitEditor item={view.item} onDone={done} />;

  const items = [...data.items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const edit = (i: ContentItem) => setView(i.kind === 'lesson' ? { kind: 'lesson', item: i } : { kind: 'unit', item: i });
  const del = async (i: ContentItem) => {
    if (!(await confirm({ title: `Delete "${label(i)}"?`, description: 'Nurses will stop seeing it.', action: 'Delete', destructive: true }))) return;
    try { await api('/admin/content/' + encodeURIComponent(i.id), { method: 'DELETE' }); toast.success('Deleted'); void reload(true); } catch (e) { toast.error(errText(e)); }
  };
  const status = (i: ContentItem) => i.published ? <Badge variant="outline" className="border-success/40 text-success">Published</Badge> : <Badge variant="outline">Draft</Badge>;
  const actions = (i: ContentItem) => <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => edit(i)}><Pencil /> Edit</Button><Button size="sm" variant="outline" className="text-destructive" onClick={() => void del(i)}><Trash2 /> Delete</Button></div>;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageIntro actions={<><Button size="sm" onClick={() => setView({ kind: 'lesson', item: null })}><Plus /> New lesson</Button><Button size="sm" variant="outline" onClick={() => setView({ kind: 'unit', item: null })}><Plus /> New unit</Button></>}>
        Add Unit Academy lessons and whole new units. Every step must cite a page on an official site (NIH, CDC, FDA, Health Canada, NCSBN, CACCN, Heart &amp; Stroke, ISMP Canada, CNA or a Canadian nursing regulator). Drafts stay hidden until you publish.
      </PageIntro>
      <Card>
        <CardHeader><CardTitle className="text-base">Added content</CardTitle></CardHeader>
        <CardContent>
          {items.length === 0 ? <Empty>Nothing added yet. The built-in lessons are below.</Empty> : (
            <>
              <Table className="hidden md:table">
                <TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Type</TableHead><TableHead>Unit</TableHead><TableHead>Status</TableHead><TableHead>Updated</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell className="whitespace-normal"><b>{label(i)}</b><p className="text-xs text-muted-foreground">{i.id}</p></TableCell>
                      <TableCell>{i.kind === 'track' ? 'Unit' : 'Lesson'}</TableCell><TableCell>{i.trackId || '—'}</TableCell><TableCell>{status(i)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{when(i.updatedAt)}<br /><span className="text-muted-foreground">{i.updatedBy}</span></TableCell>
                      <TableCell>{actions(i)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ul className="divide-y md:hidden">
                {items.map((i) => (
                  <li key={i.id} className="space-y-2 py-3">
                    <div className="flex items-start justify-between gap-2"><div className="min-w-0"><b className="break-words text-sm">{label(i)}</b><p className="break-all text-xs text-muted-foreground">{i.id}</p></div>{status(i)}</div>
                    <p className="text-xs text-muted-foreground">{i.kind === 'track' ? 'Unit' : `Lesson in ${i.trackId || '—'}`} · {when(i.updatedAt)} · {i.updatedBy}</p>
                    {actions(i)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Built-in units</CardTitle><CardDescription>These ship with the app (src/data/academy.ts). Added lessons appear after them.</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {TRACKS.map((t) => <Badge key={t.id} variant="secondary" className="px-2.5 py-1 text-sm">{t.icon} {t.full} · {t.lessons.length} lessons</Badge>)}
          {customTracks.map((t) => <Badge key={t.id} variant="outline" className="px-2.5 py-1 text-sm">{String(t.data.icon)} {String(t.data.full)} · added</Badge>)}
        </CardContent>
      </Card>
    </div>
  );
}
