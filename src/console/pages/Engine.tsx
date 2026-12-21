import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Input } from '@/console/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/console/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Label } from '@/console/components/ui/label';
import { Field, LoadError, PageIntro, PageSkeleton } from '../components/page';
import { useModels } from '../lib/models';
import { PROVIDERS, saveSettings, useSettings, type Effort, type Overview, type Provider, type Settings } from '../lib/settings';
import { cn } from '@/console/lib/utils';

const EFFORTS: Effort[] = ['default', 'low', 'medium', 'high'];
interface PriceRow { model: string; input: string; output: string }

function EffortSelect({ id, value, onChange }: { id: string; value: Effort; onChange: (v: Effort) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Effort)}>
      <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent>{EFFORTS.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function EngineForm({ o, onSaved }: { o: Overview; onSaved: () => void }) {
  const s = o.settings;
  const [f, setF] = useState(() => ({
    provider: s.provider, model: s.model, effort: s.effort, maxTokens: String(s.maxTokens),
    perMinute: String(s.perMinute), guestPerDay: String(s.guestPerDay), userPerDay: String(s.userPerDay),
    simModel: s.simModel, simEffort: s.simEffort, simMaxTokens: String(s.simMaxTokens), simGuestPerDay: String(s.simGuestPerDay), simUserPerDay: String(s.simUserPerDay),
    shiftModel: s.shiftModel, modModel: s.modModel,
  }));
  const [prices, setPrices] = useState<PriceRow[]>(() => Object.entries(s.prices).map(([model, p]) => ({ model, input: String(p.input), output: String(p.output) })));
  const [busy, setBusy] = useState(false);
  const { models, status } = useModels(f.provider);
  const text = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setPrice = (i: number, k: keyof PriceRow, v: string) => setPrices((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const priceMap: Record<string, { input: number; output: number }> = {};
    for (const r of prices) if (r.model.trim()) priceMap[r.model.trim()] = { input: Number(r.input), output: Number(r.output) };
    const body: Partial<Settings> = {
      provider: f.provider, model: f.model.trim(), effort: f.effort, maxTokens: Number(f.maxTokens),
      perMinute: Number(f.perMinute), guestPerDay: Number(f.guestPerDay), userPerDay: Number(f.userPerDay), prices: priceMap,
      simModel: f.simModel.trim(), simEffort: f.simEffort, simMaxTokens: Number(f.simMaxTokens), simGuestPerDay: Number(f.simGuestPerDay), simUserPerDay: Number(f.simUserPerDay),
      shiftModel: f.shiftModel.trim(), modModel: f.modModel.trim(),
    };
    const ok = await saveSettings(body, `Saved. Nova uses ${body.model} now.`);
    setBusy(false);
    if (ok) onSaved();
  };

  const model = (id: keyof typeof f, placeholder?: string) => <Input id={id} list="engine-models" value={f[id]} onChange={text(id)} placeholder={placeholder} autoComplete="off" />;
  const num = (id: keyof typeof f, min = 0, max?: number) => <Input id={id} type="number" min={min} max={max} value={f[id]} onChange={text(id)} />;

  return (
    <form onSubmit={save} className="space-y-4">
      <datalist id="engine-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
      <Card>
        <CardHeader><CardTitle className="text-base">Model</CardTitle><CardDescription>Answers nurses' questions in Ask Nova.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup value={f.provider} onValueChange={(v) => setF((x) => ({ ...x, provider: v as Provider, model: '' }))} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(Object.keys(PROVIDERS) as Provider[]).map((p) => (
              <Label key={p} htmlFor={`prov-${p}`} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-3 font-normal', f.provider === p && 'border-primary bg-primary/5')}>
                <RadioGroupItem id={`prov-${p}`} value={p} />
                <span><b className="block text-sm font-semibold">{PROVIDERS[p]}</b><span className="text-xs text-muted-foreground">{o.keys[p] ? 'Key set' : 'No key'}</span></span>
              </Label>
            ))}
          </RadioGroup>
          <Field label="Model id" htmlFor="model" hint={status}>{model('model')}</Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Reasoning effort" htmlFor="effort" hint={'"default" sends no effort setting. Lower effort answers faster and costs less.'}><EffortSelect id="effort" value={f.effort} onChange={(v) => setF((x) => ({ ...x, effort: v }))} /></Field>
            <Field label="Max answer length (tokens)" htmlFor="maxTokens">{num('maxTokens', 256, 16000)}</Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Limits</CardTitle><CardDescription>Questions to Ask Nova.</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Per minute per device" htmlFor="perMinute">{num('perMinute')}</Field>
          <Field label="Per day, guest" htmlFor="guestPerDay">{num('guestPerDay')}</Field>
          <Field label="Per day, signed in" htmlFor="userPerDay">{num('userPerDay')}</Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Live cases</CardTitle><CardDescription>The shift's AI-written patient cases use the provider above. A case takes about 6 to 10 AI calls.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <Field label="Model for cases" htmlFor="simModel" hint="Leave empty to use Nova's model. A larger model writes harder, more realistic expert cases, but slower and at a higher cost.">{model('simModel', `same as Nova: ${f.model}`)}</Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Effort" htmlFor="simEffort"><EffortSelect id="simEffort" value={f.simEffort} onChange={(v) => setF((x) => ({ ...x, simEffort: v }))} /></Field>
            <Field label="Max stage length (tokens)" htmlFor="simMaxTokens">{num('simMaxTokens', 2000, 32000)}</Field>
            <Field label="Calls per day, guest" htmlFor="simGuestPerDay">{num('simGuestPerDay')}</Field>
            <Field label="Calls per day, signed in" htmlFor="simUserPerDay">{num('simUserPerDay')}</Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Smaller jobs</CardTitle><CardDescription>Short replies: a small, cheap model is enough. Empty = the case model.</CardDescription></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Shift director (pace, admissions, surprises)" htmlFor="shiftModel">{model('shiftModel', 'same as cases')}</Field>
          <Field label="Chat moderation" htmlFor="modModel">{model('modModel', 'same as cases')}</Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Prices</CardTitle><CardDescription>US$ per million tokens, for the cost estimates. Check them against your provider's price list.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Table className="hidden md:table">
            <TableHeader><TableRow><TableHead>Model id</TableHead><TableHead className="w-36">Input</TableHead><TableHead className="w-36">Output</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
            <TableBody>
              {prices.map((r, i) => (
                <TableRow key={i}>
                  <TableCell><Input aria-label="Model id" value={r.model} placeholder="model id" onChange={(e) => setPrice(i, 'model', e.target.value)} /></TableCell>
                  <TableCell><Input aria-label="Input price" type="number" step="0.01" min="0" value={r.input} onChange={(e) => setPrice(i, 'input', e.target.value)} /></TableCell>
                  <TableCell><Input aria-label="Output price" type="number" step="0.01" min="0" value={r.output} onChange={(e) => setPrice(i, 'output', e.target.value)} /></TableCell>
                  <TableCell><Button type="button" variant="ghost" size="icon" aria-label="Remove price" onClick={() => setPrices((p) => p.filter((_, j) => j !== i))}><X /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ul className="space-y-3 md:hidden">
            {prices.map((r, i) => (
              <li key={i} className="space-y-2 rounded-lg border p-3">
                <div className="flex gap-2"><Input aria-label="Model id" value={r.model} placeholder="model id" onChange={(e) => setPrice(i, 'model', e.target.value)} /><Button type="button" variant="ghost" size="icon" aria-label="Remove price" onClick={() => setPrices((p) => p.filter((_, j) => j !== i))}><X /></Button></div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Input" className="space-y-1"><Input type="number" step="0.01" min="0" value={r.input} onChange={(e) => setPrice(i, 'input', e.target.value)} /></Field>
                  <Field label="Output" className="space-y-1"><Input type="number" step="0.01" min="0" value={r.output} onChange={(e) => setPrice(i, 'output', e.target.value)} /></Field>
                </div>
              </li>
            ))}
          </ul>
          <Button type="button" variant="outline" size="sm" onClick={() => setPrices((p) => [...p, { model: '', input: '0', output: '0' }])}><Plus /> Add a price</Button>
        </CardContent>
        <CardFooter><Button type="submit" disabled={busy}>Save engine settings</Button></CardFooter>
      </Card>
    </form>
  );
}

export function Engine() {
  const { data, error, reload } = useSettings();
  if (error && !data) return <LoadError error={error} />;
  if (!data) return <PageSkeleton rows={3} />;
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageIntro>Choose which provider and model answers nurses' questions and writes the live cases. Changes apply within 30 seconds.</PageIntro>
      <EngineForm o={data} onSaved={() => void reload(true)} />
    </div>
  );
}
