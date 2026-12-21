// One step of an Academy lesson, as a form. Steps are edited as text and turned back into the
// app's Step shape on save (`toStep`), so lists can be typed one item per line.
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { Step } from '@/data/academy';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Input } from '@/console/components/ui/input';
import { Label } from '@/console/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/console/components/ui/radio-group';
import { Textarea } from '@/console/components/ui/textarea';
import { Field } from './page';

export type StepKind = Step['k'];
export const STEP_KINDS: Record<StepKind, string> = { card: 'Learn card', mcq: 'Question', order: 'Put in order', sort: 'Sort it' };

export interface Draft {
  k: StepKind; icon: string; title: string; body: string; points: string; q: string; opts: string[]; a: number; items: string;
  bin0: string; bin1: string; sitems: string; why: string; src: string;
}

export const blank = (k: StepKind): Draft => ({
  k, icon: k === 'card' ? '💡' : '', title: '', body: '', points: '', q: '', opts: ['', '', '', ''], a: 0, items: '', bin0: '', bin1: '', sitems: '', why: '', src: '',
});

const lines = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);

export function toDraft(s: Step): Draft {
  const d = blank(s.k);
  d.src = s.src;
  if (s.k === 'card') return { ...d, icon: s.icon, title: s.title, body: s.body, points: (s.points || []).join('\n') };
  if (s.k === 'mcq') return { ...d, q: s.q, opts: [...s.opts, '', '', '', ''].slice(0, Math.max(4, s.opts.length)), a: s.a, why: s.why };
  if (s.k === 'order') return { ...d, q: s.q, items: s.items.join('\n'), why: s.why };
  return { ...d, q: s.q, bin0: s.bins[0], bin1: s.bins[1], sitems: s.items.map(([t, b]) => `${t} | ${b ? 'B' : 'A'}`).join('\n'), why: s.why };
}

export function toStep(d: Draft): Step {
  const src = d.src.trim();
  if (d.k === 'card') { const points = lines(d.points); return { k: 'card', icon: d.icon.trim(), title: d.title.trim(), body: d.body.trim(), ...(points.length ? { points } : {}), src }; }
  if (d.k === 'mcq') {
    const kept = d.opts.map((t, i) => ({ t: t.trim(), i })).filter((x) => x.t);
    return { k: 'mcq', q: d.q.trim(), opts: kept.map((x) => x.t), a: Math.max(0, kept.findIndex((x) => x.i === d.a)), why: d.why.trim(), src };
  }
  if (d.k === 'order') return { k: 'order', q: d.q.trim(), items: lines(d.items), why: d.why.trim(), src };
  const items = lines(d.sitems).map((l) => { const m = l.match(/^(.*?)\s*\|\s*([AB])$/i); return [m ? m[1] : l, m && m[2].toUpperCase() === 'B' ? 1 : 0] as [string, 0 | 1]; });
  return { k: 'sort', q: d.q.trim(), bins: [d.bin0.trim(), d.bin1.trim()], items, why: d.why.trim(), src };
}

export function StepEditor({ d, i, count, onChange, onMove, onRemove }: { d: Draft; i: number; count: number; onChange: (d: Draft) => void; onMove: (dir: -1 | 1) => void; onRemove: () => void }) {
  const set = (patch: Partial<Draft>) => onChange({ ...d, ...patch });
  const id = (n: string) => `step${i}-${n}`;
  const txt = (k: 'icon' | 'title' | 'q' | 'bin0' | 'bin1' | 'src', max?: number) => <Input id={id(k)} value={d[k]} maxLength={max} onChange={(e) => set({ [k]: e.target.value })} />;
  const area = (k: 'body' | 'points' | 'items' | 'sitems' | 'why' | 'q', rows: number, max?: number) => <Textarea id={id(k)} rows={rows} maxLength={max} value={d[k]} onChange={(e) => set({ [k]: e.target.value })} />;
  const why = <Field label="Why (shown after answering)" htmlFor={id('why')}>{area('why', 2)}</Field>;

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
        <CardTitle className="text-sm">{i + 1}. {STEP_KINDS[d.k]}</CardTitle>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => onMove(-1)}><ArrowUp /></Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === count - 1} onClick={() => onMove(1)}><ArrowDown /></Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Remove step" className="text-destructive" onClick={onRemove}><Trash2 /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 px-4">
        {d.k === 'card' && (
          <>
            <div className="grid grid-cols-[5rem_1fr] gap-3"><Field label="Icon" htmlFor={id('icon')}>{txt('icon', 8)}</Field><Field label="Title" htmlFor={id('title')}>{txt('title', 80)}</Field></div>
            <Field label="Text" htmlFor={id('body')}>{area('body', 3, 900)}</Field>
            <Field label="Bullet points (one per line, optional)" htmlFor={id('points')}>{area('points', 3)}</Field>
          </>
        )}
        {d.k === 'mcq' && (
          <>
            <Field label="Question" htmlFor={id('q')}>{area('q', 2)}</Field>
            <div className="space-y-1.5">
              <Label>Options: tick the right answer</Label>
              <RadioGroup value={String(d.a)} onValueChange={(v) => set({ a: Number(v) })} className="gap-2">
                {d.opts.map((o, k) => (
                  <div key={k} className="flex items-center gap-2">
                    <RadioGroupItem value={String(k)} id={id(`a${k}`)} aria-label={`Option ${'ABCDEF'[k]} is right`} />
                    <Input aria-label={`Option ${'ABCDEF'[k]}`} value={o} placeholder={`Option ${'ABCDEF'[k]}${k > 1 ? ' (optional)' : ''}`} onChange={(e) => set({ opts: d.opts.map((x, j) => (j === k ? e.target.value : x)) })} />
                  </div>
                ))}
              </RadioGroup>
            </div>
            {why}
          </>
        )}
        {d.k === 'order' && (
          <>
            <Field label="Instruction" htmlFor={id('q')}>{txt('q')}</Field>
            <Field label="Steps in the correct order (one per line; the app shuffles them)" htmlFor={id('items')}>{area('items', 5)}</Field>
            {why}
          </>
        )}
        {d.k === 'sort' && (
          <>
            <Field label="Instruction" htmlFor={id('q')}>{txt('q')}</Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field label="Bin A" htmlFor={id('bin0')}>{txt('bin0')}</Field><Field label="Bin B" htmlFor={id('bin1')}>{txt('bin1')}</Field></div>
            <Field label={'Items: one per line, ending in " | A" or " | B"'} htmlFor={id('sitems')}>{area('sitems', 5)}</Field>
            {why}
          </>
        )}
        <Field label="Official source link" htmlFor={id('src')}><Input id={id('src')} type="url" value={d.src} placeholder="https://www.nhlbi.nih.gov/health/…" onChange={(e) => set({ src: e.target.value })} /></Field>
      </CardContent>
    </Card>
  );
}
