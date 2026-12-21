import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { loadIndex, type IndexDrug } from '@/library/data';
import { Button } from '@/console/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/console/components/ui/dialog';
import { Input } from '@/console/components/ui/input';
import { Label } from '@/console/components/ui/label';
import { Textarea } from '@/console/components/ui/textarea';
import { cn } from '@/console/lib/utils';
import { errText } from '../lib/use-api';

const MAX = 10;

/** Pick drugs (from the Drug Library, or by typing names) for the AI to draft cards for. */
export function DraftDialog({ open, onOpenChange, haveIds, onStarted }: { open: boolean; onOpenChange: (o: boolean) => void; haveIds: Set<string>; onStarted: () => void }) {
  const [index, setIndex] = useState<IndexDrug[]>([]);
  const [picked, setPicked] = useState<Record<string, IndexDrug>>({});
  const [typed, setTyped] = useState('');
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open && !index.length) void loadIndex().then((i) => setIndex(i.drugs)).catch(() => {}); }, [open, index.length]);
  useEffect(() => { if (open) { setPicked({}); setTyped(''); setFind(''); } }, [open]);

  const names = typed.split('\n').map((x) => x.trim()).filter(Boolean);
  const total = Object.keys(picked).length + names.length;
  const options = useMemo(() => {
    const q = find.trim().toLowerCase();
    return index.filter((d) => !haveIds.has(d.id) && (!q || d.name.toLowerCase().includes(q))).slice(0, 36);
  }, [index, find, haveIds]);

  const toggle = (d: IndexDrug) => setPicked((p) => { const n = { ...p }; if (n[d.id]) delete n[d.id]; else n[d.id] = d; return n; });

  const go = async () => {
    setBusy(true);
    try {
      const drugs = [...Object.values(picked).map((d) => ({ name: d.name.replace(/\s*\(.*$/, ''), id: d.id, lib: d.id })), ...names.map((name) => ({ name }))];
      const r = await api<{ started: unknown[]; skipped: { drug: string; why: string }[] }>('/admin/meds-generate', { method: 'POST', body: { drugs } });
      if (r.started.length) toast.success(`Drafting ${r.started.length} card${r.started.length > 1 ? 's' : ''}. It takes a minute or two each.`);
      for (const s of r.skipped) toast.warning(`${s.drug || 'A name'}: ${s.why}`);
      if (r.started.length) { onStarted(); onOpenChange(false); }
    } catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] gap-3 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> Draft cards with AI</DialogTitle>
          <DialogDescription>The AI reads each drug's FDA label and writes a card. Every statement must be proven by a quote from the label; what can't be proven is left out. Drafts wait for your review.</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="find">From the Drug Library <span className="text-muted-foreground">({index.filter((d) => !haveIds.has(d.id)).length} without a card)</span></Label>
          <Input id="find" placeholder="Search by name" value={find} onChange={(e) => setFind(e.target.value)} />
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-md border p-2">
            {options.length === 0 && <span className="p-1 text-sm text-muted-foreground">{index.length ? 'No match.' : 'Loading…'}</span>}
            {options.map((d) => (
              <button key={d.id} type="button" onClick={() => toggle(d)} aria-pressed={!!picked[d.id]}
                className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-accent', picked[d.id] && 'border-primary bg-primary/10 text-primary')}>
                {picked[d.id] && <Check className="size-3" />}{d.name}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="typed">Or type generic names, one per line</Label>
          <Textarea id="typed" rows={3} placeholder={'cefazolin\nondansetron'} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>

        <DialogFooter className="items-center gap-2 sm:justify-between">
          <span className={cn('text-sm', total > MAX ? 'text-destructive' : 'text-muted-foreground')}>{total} of {MAX} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={() => void go()} disabled={busy || total === 0 || total > MAX}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Draft {total || ''}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
