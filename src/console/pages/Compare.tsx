import { useMemo, useState } from 'react';
import { DollarSign, Play, Plus, Timer, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { ACAD_SOURCES } from '@/data/academy';
import { Alert, AlertDescription, AlertTitle } from '@/console/components/ui/alert';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/console/components/ui/collapsible';
import { Input } from '@/console/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Textarea } from '@/console/components/ui/textarea';
import { Field, LoadError, PageIntro, PageSkeleton } from '../components/page';
import { useModels } from '../lib/models';
import { PROVIDERS, useSettings, type Effort, type Provider } from '../lib/settings';
import { errText } from '../lib/use-api';
import { money, num } from '../lib/format';

interface AnswerOut { provider: string; model: string; parts?: { text: string; cites: number[] }[]; sources?: { title: string; url: string; quotes: string[] }[]; usage?: { input: number; output: number }; ms?: number; cost?: number | null; error?: string; refused?: boolean; truncated?: boolean }
interface Row { id: number; provider: Provider; model: string; effort: Effort }
const EFFORTS: Effort[] = ['default', 'low', 'medium', 'high'];
let seq = 0;

function ModelList({ provider, enabled }: { provider: Provider; enabled: boolean }) {
  const { models } = useModels(provider, enabled);
  return <datalist id={`cmp-${provider}`}>{models.map((m) => <option key={m} value={m} />)}</datalist>;
}

function Answer({ a, fastest, cheapest, onUse }: { a: AnswerOut; fastest: boolean; cheapest: boolean; onUse: () => void }) {
  if (a.error) return <Card className="border-destructive/40"><CardHeader><CardTitle className="text-base">{a.model}</CardTitle><CardDescription>{a.provider}</CardDescription></CardHeader><CardContent><p className="text-sm text-destructive">{a.error}</p></CardContent></Card>;
  const quoted = (a.sources || []).reduce((n, s) => n + s.quotes.length, 0);
  const paras = (a.parts || []).map((p) => p.text + p.cites.map((c) => `[${c + 1}]`).join('')).join('').split(/\n{2,}/);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">{a.model}
          {fastest && <Badge variant="secondary"><Timer /> fastest</Badge>}{cheapest && <Badge variant="secondary"><DollarSign /> cheapest</Badge>}</CardTitle>
        <CardDescription>{PROVIDERS[a.provider as Provider] || a.provider}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {[['Time', `${((a.ms || 0) / 1000).toFixed(1)} s`], ['Tokens in / out', `${num(a.usage?.input || 0)} / ${num(a.usage?.output || 0)}`], ['Cost', money(a.cost)], ['Verified quotes', String(quoted)]].map(([l, v]) => (
            <div key={l} className="rounded-md bg-muted p-2"><dt className="text-muted-foreground">{l}</dt><dd className="text-sm font-semibold tabular-nums">{v}</dd></div>
          ))}
        </dl>
        <div className="space-y-2 text-sm">
          {a.refused ? <p className="text-muted-foreground">Declined to answer.</p> : paras.map((p, i) => <p key={i} className="whitespace-pre-line break-words">{p}</p>)}
          {a.truncated && <p className="text-muted-foreground">(cut off at the length limit)</p>}
        </div>
        {(a.sources?.length ?? 0) > 0 && (
          <Collapsible>
            <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-ml-2">Sources and quotes</Button></CollapsibleTrigger>
            <CollapsibleContent>
              <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
                {a.sources!.map((s, i) => (
                  <li key={i}>
                    {/^https:\/\//.test(s.url) ? <a className="break-all text-primary underline-offset-4 hover:underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> : s.title}
                    {s.quotes.map((q, k) => <blockquote key={k} className="mt-1 border-l-2 pl-3 text-xs text-muted-foreground">{q}</blockquote>)}
                  </li>
                ))}
              </ol>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
      <CardFooter><Button variant="outline" size="sm" onClick={onUse}>Use this model for Nova</Button></CardFooter>
    </Card>
  );
}

export function Compare() {
  const settings = useSettings();
  const o = settings.data;
  const lessonUrls = useMemo(() => [...new Set(Object.values(ACAD_SOURCES).map((s) => s.url).filter((u) => !u.endsWith('.pdf')))], []);
  const [q, setQ] = useState('What are the risks of being on a ventilator?');
  const [urls, setUrls] = useState('https://www.nhlbi.nih.gov/health/ventilator/risks');
  const [drug, setDrug] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<AnswerOut[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  if (settings.error && !o) return <LoadError error={settings.error} />;
  if (!o) return <PageSkeleton rows={3} />;
  const list: Row[] = rows ?? [
    { id: ++seq, provider: o.settings.provider, model: o.settings.model, effort: o.settings.effort },
    { id: ++seq, provider: o.settings.provider === 'anthropic' ? 'openai' : 'anthropic', model: '', effort: 'low' },
  ];
  const setRow = (id: number, patch: Partial<Row>) => setRows(list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    const engines = list.map((r) => ({ provider: r.provider, model: r.model.trim(), effort: r.effort })).filter((x) => x.model);
    if (!engines.length) { toast.error('Add at least one model id'); return; }
    setRunning(true); setFailed(null); setResults(null);
    try {
      const r = await api<{ docs: { title: string; url: string }[]; results: AnswerOut[] }>('/admin/compare', {
        method: 'POST', timeout: 120000,
        body: { q, urls: urls.split(/\s+/).filter(Boolean), drug: drug.trim() || undefined, engines },
      });
      setResults(r.results);
    } catch (x) { setFailed(errText(x)); } finally { setRunning(false); }
  };
  const use = async (a: AnswerOut) => {
    const effort = list.find((x) => x.model.trim() === a.model)?.effort || 'low';
    try { await api('/admin/settings', { method: 'PUT', body: { provider: a.provider, model: a.model, effort } }); toast.success(`Nova now uses ${a.model}`); } catch (x) { toast.error(errText(x)); }
  };
  const fastest = results ? Math.min(...results.map((x) => x.ms ?? Infinity)) : 0;
  const cheapest = results ? Math.min(...results.map((x) => x.cost ?? Infinity)) : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageIntro>Ask the same question to up to four models, with the same official pages, and compare answers, quotes, speed and cost side by side. Each run is billed by the providers.</PageIntro>
      <ModelList provider="anthropic" enabled={o.keys.anthropic} /><ModelList provider="openai" enabled={o.keys.openai} />
      <form onSubmit={run}>
        <Card>
          <CardContent className="space-y-4">
            <Field label="Question" htmlFor="q"><Input id="q" required maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Official pages (one per line)" htmlFor="urls">
                <Textarea id="urls" rows={3} value={urls} onChange={(e) => setUrls(e.target.value)} />
                <Select value="" onValueChange={(u) => setUrls((t) => (t.trim() + '\n' + u).trim())}>
                  <SelectTrigger className="w-full" aria-label="Add a lesson source"><SelectValue placeholder="Add a page from the lesson sources…" /></SelectTrigger>
                  <SelectContent>{lessonUrls.map((u) => <SelectItem key={u} value={u}>{u.replace(/^https:\/\//, '')}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="…or a drug (FDA label)" htmlFor="drug"><Input id="drug" placeholder="e.g. amiodarone" value={drug} onChange={(e) => setDrug(e.target.value)} /></Field>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Models</h3>
              {list.map((r) => (
                <div key={r.id} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[13rem_1fr_7rem_auto]">
                  <Select value={r.provider} onValueChange={(v) => setRow(r.id, { provider: v as Provider })}>
                    <SelectTrigger className="w-full" aria-label="Provider"><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(PROVIDERS) as Provider[]).map((p) => <SelectItem key={p} value={p}>{PROVIDERS[p]}{o.keys[p] ? '' : ' (no key)'}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button type="button" variant="ghost" size="icon" className="sm:order-4" aria-label="Remove model" disabled={list.length < 2} onClick={() => setRows(list.filter((x) => x.id !== r.id))}><X /></Button>
                  <Input className="col-span-2 sm:col-span-1" aria-label="Model id" list={`cmp-${r.provider}`} value={r.model} placeholder="model id" onChange={(e) => setRow(r.id, { model: e.target.value })} autoComplete="off" />
                  <Select value={r.effort} onValueChange={(v) => setRow(r.id, { effort: v as Effort })}>
                    <SelectTrigger className="col-span-2 w-full sm:col-span-1" aria-label="Effort"><SelectValue /></SelectTrigger>
                    <SelectContent>{EFFORTS.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" disabled={list.length >= 4} onClick={() => setRows([...list, { id: ++seq, provider: 'anthropic', model: '', effort: 'low' }])}><Plus /> Add a model</Button>
            </div>
          </CardContent>
          <CardFooter><Button type="submit" disabled={running}><Play /> {running ? 'Running…' : 'Run comparison'}</Button></CardFooter>
        </Card>
      </form>

      {running && <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-56" />)}</div>}
      {failed && <Alert variant="destructive"><AlertTitle>Comparison failed</AlertTitle><AlertDescription>{failed}</AlertDescription></Alert>}
      {results && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{results.map((a, i) => <Answer key={i} a={a} fastest={a.ms === fastest && results.length > 1} cheapest={a.cost === cheapest && results.length > 1} onUse={() => void use(a)} />)}</div>}
    </div>
  );
}
