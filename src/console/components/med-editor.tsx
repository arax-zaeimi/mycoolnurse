import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Archive, ExternalLink, Loader2, MoreHorizontal, Plus, Rocket, Save, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { UNIT_LABEL } from '@/data/departments';
import type { Med, DeptId, Shape } from '@/data/meds';
import { Alert, AlertDescription, AlertTitle } from '@/console/components/ui/alert';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/console/components/ui/dropdown-menu';
import { Input } from '@/console/components/ui/input';
import { Label } from '@/console/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/console/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/console/components/ui/tabs';
import { Textarea } from '@/console/components/ui/textarea';
import { cn } from '@/console/lib/utils';
import { BuddyPreview } from './buddy-preview';
import { errText } from '../lib/use-api';
import type { MedRow, MedStatus } from '../lib/types';

const UNITS = ['icu', 'ccu', 'hd', 'er', 'mh', 'ms', 'ob', 'peds', 'periop', 'onc'] as DeptId[];
const SHAPES: [Shape, string][] = [['capsule', 'By mouth / under the tongue'], ['vial', 'Injection / IV push'], ['bag', 'IV infusion'], ['puffer', 'Inhaled']];
const unitName = (u: string) => (UNIT_LABEL as Record<string, string>)[u] || u;
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

const blank = (): Med => ({
  id: '', name: '', brand: '', cls: '', depts: ['ms'], shape: 'capsule', c1: '#7c6cff', c2: '#4ecdc4', acc: '💊',
  nick: '', says: '', power: '', watch: [''], hook: '', quiz: { q: '', a: '', b: '' }, sources: [],
});

/** The card as the server wants it: no empty optional parts. */
function tidy(m: Med): Med {
  const t = (s: string) => s.trim();
  const out: Med = { ...m, name: t(m.name), brand: t(m.brand), cls: t(m.cls), nick: t(m.nick), says: t(m.says), power: t(m.power), hook: t(m.hook), watch: m.watch.map(t).filter(Boolean), quiz: { q: t(m.quiz.q), a: t(m.quiz.a), b: t(m.quiz.b) } };
  if (m.sidekick?.trim()) out.sidekick = t(m.sidekick); else delete out.sidekick;
  if (m.lib?.trim()) out.lib = t(m.lib); else delete out.lib;
  out.sources = (m.sources || []).filter((s) => s.name.trim() && s.url.trim());
  if (!out.sources.length) delete out.sources;
  const conflicts = (m.conflicts || []).filter((c) => c.with.trim());
  if (conflicts.length) out.conflicts = conflicts; else delete out.conflicts;
  const steps = (m.diagram?.steps || []).filter((s) => s.label.trim() && s.text.trim());
  if (m.diagram && steps.length) out.diagram = { title: m.diagram.title.trim(), steps }; else delete out.diagram;
  if (!m.pictures?.length) delete out.pictures;
  return out;
}

function Field({ label, htmlFor, hint, className, children }: { label: string; htmlFor?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return <div className={cn('space-y-1.5', className)}><Label htmlFor={htmlFor}>{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}

/** What the newer AI draft would change, field by field. */
function diff(a: Med, b: Med): [string, string, string][] {
  const list = (m: Med) => (m.watch || []).map((w) => `• ${w}`).join('\n');
  const rows: [string, (m: Med) => string][] = [
    ['Class', (m) => m.cls], ['Brand names', (m) => m.brand], ['Units', (m) => m.depts.map(unitName).join(', ')], ['Route shape', (m) => m.shape], ['Nickname', (m) => m.nick],
    ['Catchphrase', (m) => m.says], ['Memory hook', (m) => m.hook], ['Superpower', (m) => m.power], ['Watch out', list], ['Sidekick', (m) => m.sidekick || '—'],
    ['Quick check', (m) => `${m.quiz.q}\n✓ ${m.quiz.a}\n✗ ${m.quiz.b}`],
    ['Conflicts', (m) => (m.conflicts || []).map((c) => `• ${c.with} (${c.level}): ${c.why}`).join('\n') || '—'],
    ['Diagram', (m) => (m.diagram ? `${m.diagram.title}\n` + m.diagram.steps.map((s, i) => `${i + 1}. ${s.label}: ${s.text}`).join('\n') : '—')],
    ['Pictures', (m) => `${m.pictures?.length || 0}`], ['Sources', (m) => (m.sources || []).map((s) => s.name).join('\n') || '—'],
  ];
  return rows.map(([k, f]) => [k, f(a), f(b)] as [string, string, string]).filter(([, x, y]) => x !== y);
}

export function MedEditor({ row, open, onClose, onChanged }: { row: MedRow | null; open: boolean; onClose: () => void; onChanged: () => void }) {
  const [m, setM] = useState<Med>(blank());
  const [status, setStatus] = useState<MedStatus>('draft');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('card');
  const isNew = !row;

  useEffect(() => {
    if (!open) return;
    const { status: s, origin: _o, v: _v, updatedAt: _u, updatedBy: _b, reviewedBy: _r, reviewedAt: _ra, note: n, proof: _p, proposal: _pr, stored: _st, ...card } = (row ?? { ...blank(), status: 'draft' }) as MedRow;
    void [_o, _v, _u, _b, _r, _ra, _p, _pr, _st];
    setM(structuredClone(card)); setStatus(s); setNote(n || ''); setError(null); setTab('card');
  }, [open, row]);

  const set = <K extends keyof Med>(k: K, v: Med[K]) => setM((x) => ({ ...x, [k]: v }));
  const changes = useMemo(() => (row?.proposal ? diff(tidy(m), row.proposal.card) : []), [row, m]);

  const run = async (label: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(label); setError(null);
    try { await fn(); toast.success(done); onChanged(); onClose(); } catch (e) { setError(errText(e)); } finally { setBusy(null); }
  };
  const save = (to: MedStatus, done: string) => {
    const card = tidy(m);
    const id = isNew ? (card.id || slug(card.name)) : row!.id;
    return run(to, () => api(`/admin/meds/${id}`, { method: 'PUT', body: { status: to, v: row?.v ?? 0, med: { ...card, id }, note } }), done);
  };
  const act = (action: 'apply' | 'dismiss') => run(action, () => api(`/admin/meds/${row!.id}`, { method: 'POST', body: { action, v: row!.v } }), action === 'apply' ? 'The newer draft is now on the card.' : 'Newer draft dismissed.');
  const remove = () => {
    if (!confirm(row!.origin === 'seed' ? 'Remove your changes to this built-in card? The original comes back.' : `Delete "${row!.name}" for good?`)) return;
    return run('delete', () => api(`/admin/meds/${row!.id}`, { method: 'DELETE' }), 'Deleted.');
  };

  const w = m.watch;
  const live = status === 'published';

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="border-b pr-12">
          <div className="flex items-center gap-3">
            <BuddyPreview m={m} className="size-12 text-2xl" />
            <div className="min-w-0 text-left">
              <SheetTitle className="truncate">{isNew ? 'New card' : row!.name}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-1.5">
                {isNew ? 'Write it yourself. Every card needs an official source.' : <>
                  <Badge variant="outline" className={cn(live && 'border-success/40 bg-success/10 text-success')}>{live ? 'Live' : status === 'archived' ? 'Hidden' : 'Draft'}</Badge>
                  {row!.origin === 'ai' ? 'Drafted by AI' : row!.origin === 'seed' ? 'Built-in card' : 'Written by an admin'}
                  {row!.reviewedBy && <span>· checked by {row!.reviewedBy}</span>}</>}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {row?.proposal && (
            <Alert className="mb-4 border-primary/40 bg-primary/5">
              <Sparkles className="text-primary" />
              <AlertTitle>A newer AI draft is waiting</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{changes.length ? `${changes.length} thing${changes.length > 1 ? 's' : ''} would change.` : 'It matches the card as it is now.'} {row.proposal.note}</p>
                {changes.map(([k, a, b]) => (
                  <div key={k} className="rounded-md border bg-background p-2.5 text-foreground">
                    <div className="mb-1.5 text-xs font-medium text-muted-foreground">{k}</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <p className="whitespace-pre-wrap break-words rounded bg-destructive/10 p-2 text-xs"><span className="mb-0.5 block font-medium">Now</span>{a}</p>
                      <p className="whitespace-pre-wrap break-words rounded bg-success/10 p-2 text-xs"><span className="mb-0.5 block font-medium">Draft</span>{b}</p>
                    </div>
                  </div>
                ))}
                <div className="flex gap-2"><Button size="sm" onClick={() => void act('apply')} disabled={!!busy}>{busy === 'apply' && <Loader2 className="animate-spin" />}Apply to the card</Button><Button size="sm" variant="outline" onClick={() => void act('dismiss')} disabled={!!busy}>Dismiss</Button></div>
              </AlertDescription>
            </Alert>
          )}

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-4 w-full"><TabsTrigger value="card">Card</TabsTrigger><TabsTrigger value="evidence">Evidence</TabsTrigger><TabsTrigger value="extras">Extras</TabsTrigger></TabsList>

            <TabsContent value="card" className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Drug name" htmlFor="name"><Input id="name" value={m.name} onChange={(e) => set('name', e.target.value)} /></Field>
                <Field label="Drug class" htmlFor="cls"><Input id="cls" value={m.cls} onChange={(e) => set('cls', e.target.value)} /></Field>
                <Field label="Canadian brand names" htmlFor="brand" className="sm:col-span-2"><Input id="brand" value={m.brand} onChange={(e) => set('brand', e.target.value)} /></Field>
                {isNew && <Field label="Card id" htmlFor="id" hint="Lowercase letters, numbers and dashes. Leave empty to use the name."><Input id="id" value={m.id} placeholder={slug(m.name)} onChange={(e) => set('id', e.target.value)} /></Field>}
                <Field label="Drug Library id" htmlFor="lib" hint="Links the card to the official label page. Empty uses the card id."><Input id="lib" value={m.lib || ''} onChange={(e) => set('lib', e.target.value)} /></Field>
              </div>

              <div className="space-y-1.5"><Label>Units where nurses give it</Label>
                <div className="flex flex-wrap gap-1.5">
                  {UNITS.map((u) => { const on = m.depts.includes(u); return (
                    <button key={u} type="button" aria-pressed={on} onClick={() => set('depts', on ? m.depts.filter((x) => x !== u) : [...m.depts, u].slice(0, 4))}
                      className={cn('rounded-full border px-3 py-1.5 text-xs transition-colors hover:bg-accent', on && 'border-primary bg-primary/10 text-primary')}>{unitName(u)}</button>); })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Character shape (route)"><Select value={m.shape} onValueChange={(v) => set('shape', v as Shape)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{SHAPES.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select></Field>
                <div className="grid grid-cols-[1fr_1fr_4.5rem] gap-2">
                  <Field label="Colour 1" htmlFor="c1"><input id="c1" type="color" value={m.c1} onChange={(e) => set('c1', e.target.value)} className="h-9 w-full cursor-pointer rounded-md border bg-transparent p-1" /></Field>
                  <Field label="Colour 2" htmlFor="c2"><input id="c2" type="color" value={m.c2} onChange={(e) => set('c2', e.target.value)} className="h-9 w-full cursor-pointer rounded-md border bg-transparent p-1" /></Field>
                  <Field label="Emoji" htmlFor="acc"><Input id="acc" value={m.acc} maxLength={4} className="text-center" onChange={(e) => set('acc', e.target.value)} /></Field>
                </div>
                <Field label="Nickname" htmlFor="nick"><Input id="nick" value={m.nick} onChange={(e) => set('nick', e.target.value)} /></Field>
                <Field label="Catchphrase" htmlFor="says"><Input id="says" value={m.says} onChange={(e) => set('says', e.target.value)} /></Field>
              </div>

              <Field label="Superpower: what it is for" htmlFor="power"><Textarea id="power" rows={3} value={m.power} onChange={(e) => set('power', e.target.value)} /></Field>

              <div className="space-y-2">
                <Label>Watch out (nursing checks)</Label>
                {w.map((x, i) => (
                  <div key={i} className="flex gap-2">
                    <Textarea rows={2} value={x} aria-label={`Watch out ${i + 1}`} onChange={(e) => set('watch', w.map((y, j) => (j === i ? e.target.value : y)))} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => set('watch', w.filter((_, j) => j !== i))} disabled={w.length <= 1}><Trash2 /></Button>
                  </div>
                ))}
                {w.length < 6 && <Button type="button" variant="outline" size="sm" onClick={() => set('watch', [...w, ''])}><Plus /> Add a check</Button>}
              </div>

              <Field label="Sidekick: antidote or reversal (optional)" htmlFor="side"><Textarea id="side" rows={2} value={m.sidekick || ''} onChange={(e) => set('sidekick', e.target.value)} /></Field>
              <Field label="Memory hook for the name" htmlFor="hook"><Input id="hook" value={m.hook} onChange={(e) => set('hook', e.target.value)} /></Field>

              <div className="space-y-2 rounded-lg border p-3">
                <Label>Quick check</Label>
                <Input aria-label="Question" placeholder="A bedside decision question" value={m.quiz.q} onChange={(e) => set('quiz', { ...m.quiz, q: e.target.value })} />
                <Input aria-label="Right answer" placeholder="Right answer" value={m.quiz.a} onChange={(e) => set('quiz', { ...m.quiz, a: e.target.value })} />
                <Input aria-label="Wrong answer" placeholder="Believable wrong answer" value={m.quiz.b} onChange={(e) => set('quiz', { ...m.quiz, b: e.target.value })} />
              </div>
            </TabsContent>

            <TabsContent value="evidence" className="space-y-4">
              <div className="space-y-2">
                <Label>Official sources</Label>
                <p className="text-xs text-muted-foreground">Every fact on a card must trace to one. Only links on official sites are accepted.</p>
                {(m.sources || []).map((s, i) => (
                  <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[12rem_1fr_auto]">
                    <Input aria-label="Source name" placeholder="Name" className="col-span-2 sm:col-span-1" value={s.name} onChange={(e) => set('sources', (m.sources || []).map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    <Input aria-label="Source link" placeholder="https://…" value={s.url} onChange={(e) => set('sources', (m.sources || []).map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove source" onClick={() => set('sources', (m.sources || []).filter((_, j) => j !== i))}><Trash2 /></Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => set('sources', [...(m.sources || []), { name: '', url: '' }])}><Plus /> Add a source</Button>
              </div>

              {row?.proof?.length ? (
                <div className="space-y-2">
                  <Label>What the AI proved, and the words that prove it</Label>
                  <ul className="space-y-2">
                    {row.proof.map((p, i) => (
                      <li key={i} className="rounded-lg border p-3">
                        <div className="mb-1 flex items-center justify-between gap-2"><Badge variant="secondary">{p.field}</Badge><a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">Source <ExternalLink className="size-3" /></a></div>
                        <p className="break-words text-sm">{p.text}</p>
                        <blockquote className="mt-1.5 break-words border-l-2 pl-2.5 text-xs italic text-muted-foreground">“{p.quote}”</blockquote>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground">If you edit a statement, check it against its quote before you publish.</p>
                </div>
              ) : !isNew && <p className="text-sm text-muted-foreground">{row!.origin === 'seed' ? 'This built-in card was checked against the official label when it was written.' : 'No saved proof for this card.'}</p>}

              <Field label="Note for the next admin" htmlFor="note"><Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            </TabsContent>

            <TabsContent value="extras" className="space-y-5">
              <div className="space-y-2">
                <Label>Conflicting medications</Label>
                {(m.conflicts || []).map((c, i) => {
                  const upd = (p: Partial<typeof c>) => set('conflicts', (m.conflicts || []).map((x, j) => (j === i ? { ...x, ...p } : x)));
                  return (
                    <div key={i} className="space-y-2 rounded-lg border p-3">
                      <div className="grid grid-cols-[1fr_8rem_auto] gap-2">
                        <Input aria-label="Other drug" placeholder="Other drug or class" value={c.with} onChange={(e) => upd({ with: e.target.value })} />
                        <Select value={c.level} onValueChange={(v) => upd({ level: v as typeof c.level })}><SelectTrigger className="w-full" aria-label="Level"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="avoid">Avoid</SelectItem><SelectItem value="caution">Caution</SelectItem><SelectItem value="monitor">Monitor</SelectItem></SelectContent></Select>
                        <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => set('conflicts', (m.conflicts || []).filter((_, j) => j !== i))}><Trash2 /></Button>
                      </div>
                      <Input aria-label="What happens" placeholder="What happens" value={c.why} onChange={(e) => upd({ why: e.target.value })} />
                      <Textarea aria-label="The label's words" rows={2} placeholder="The label's own words" value={c.quote} onChange={(e) => upd({ quote: e.target.value })} />
                      <Input aria-label="Source link" placeholder="https://… (official source)" value={c.url} onChange={(e) => upd({ url: e.target.value })} />
                    </div>
                  );
                })}
                {(m.conflicts?.length || 0) < 10 && <Button type="button" variant="outline" size="sm" onClick={() => set('conflicts', [...(m.conflicts || []), { with: '', level: 'caution', why: '', quote: '', url: '' }])}><Plus /> Add a conflict</Button>}
              </div>

              <div className="space-y-2">
                <Label>Diagram: how it works, step by step</Label>
                <Input aria-label="Diagram title" placeholder="Title, e.g. How it works" value={m.diagram?.title || ''} onChange={(e) => set('diagram', { title: e.target.value, steps: m.diagram?.steps || [] })} />
                {(m.diagram?.steps || []).map((s, i) => {
                  const steps = m.diagram!.steps;
                  const upd = (p: Partial<typeof s>) => set('diagram', { ...m.diagram!, steps: steps.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                  return (
                    <div key={i} className="grid grid-cols-[2rem_1fr_auto] items-start gap-2">
                      <span className="mt-1.5 flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
                      <div className="space-y-1.5"><Input aria-label="Step label" placeholder="Label" value={s.label} onChange={(e) => upd({ label: e.target.value })} /><Input aria-label="Step text" placeholder="One sentence" value={s.text} onChange={(e) => upd({ text: e.target.value })} /></div>
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove step" onClick={() => set('diagram', { ...m.diagram!, steps: steps.filter((_, j) => j !== i) })}><Trash2 /></Button>
                    </div>
                  );
                })}
                {(m.diagram?.steps.length || 0) < 8 && <Button type="button" variant="outline" size="sm" onClick={() => set('diagram', { title: m.diagram?.title || '', steps: [...(m.diagram?.steps || []), { label: '', text: '' }] })}><Plus /> Add a step</Button>}
              </div>

              <div className="space-y-2">
                <Label>Pictures from the drug's label</Label>
                {(m.pictures?.length || 0) === 0 ? <p className="text-sm text-muted-foreground">None. The AI adds the pictures filed with the FDA label.</p> : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {m.pictures!.map((p, i) => (
                      <figure key={p.url} className="relative overflow-hidden rounded-lg border bg-muted/30">
                        <img src={p.url} alt={p.caption} loading="lazy" className="aspect-square w-full object-contain" />
                        <Button type="button" variant="secondary" size="icon" className="absolute right-1 top-1 size-7" aria-label="Remove picture" onClick={() => set('pictures', m.pictures!.filter((_, j) => j !== i))}><Trash2 /></Button>
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="border-t bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {error && <Alert variant="destructive" className="mb-3"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="flex flex-wrap items-center gap-2">
            {live
              ? <Button onClick={() => void save('published', 'Saved.')} disabled={!!busy}>{busy === 'published' ? <Loader2 className="animate-spin" /> : <Save />} Save changes</Button>
              : <Button onClick={() => void save('published', 'Published. Nurses see it now.')} disabled={!!busy}>{busy === 'published' ? <Loader2 className="animate-spin" /> : <Rocket />} Publish</Button>}
            {live
              ? <Button variant="outline" onClick={() => void save('draft', 'Taken down. It is a draft again.')} disabled={!!busy}><Undo2 /> Unpublish</Button>
              : <Button variant="outline" onClick={() => void save(status === 'archived' ? 'archived' : 'draft', 'Saved.')} disabled={!!busy}>{busy === 'draft' && <Loader2 className="animate-spin" />} Save draft</Button>}
            <div className="ml-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More"><MoreHorizontal /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {!isNew && status !== 'archived' && <DropdownMenuItem onClick={() => void save('archived', 'Hidden from nurses.')}><Archive /> Hide from nurses</DropdownMenuItem>}
                  {!isNew && status === 'archived' && <DropdownMenuItem onClick={() => void save('draft', 'Restored as a draft.')}><Undo2 /> Restore as a draft</DropdownMenuItem>}
                  {row?.stored && <><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onClick={() => void remove()}><Trash2 /> {row.origin === 'seed' ? 'Revert to the built-in card' : 'Delete'}</DropdownMenuItem></>}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
