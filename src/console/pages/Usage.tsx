import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Empty, LoadError, PageIntro, PageSkeleton, Stat, StatGrid } from '../components/page';
import { useApi } from '../lib/use-api';
import { money, num } from '../lib/format';

interface UsageRow { date: string; provider: string; model: string; questions: number; input: number; output: number; cost: number | null }
const label = (x: UsageRow) => `${x.provider === 'openai' ? 'OpenAI' : 'Claude'} · ${x.model}`;

export function Usage() {
  const { data, error } = useApi<{ rows: UsageRow[] }>('/admin/usage?days=30');
  if (error && !data) return <LoadError error={error} />;
  if (!data) return <PageSkeleton rows={3} />;
  const rows = data.rows;
  const tot = rows.reduce((a, x) => ({ q: a.q + x.questions, c: a.c + (x.cost || 0), i: a.i + x.input, o: a.o + x.output }), { q: 0, c: 0, i: 0, o: 0 });
  const byModel = new Map<string, { q: number; c: number }>();
  rows.forEach((x) => { const m = byModel.get(label(x)) || { q: 0, c: 0 }; byModel.set(label(x), { q: m.q + x.questions, c: m.c + (x.cost || 0) }); });

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro>Last 30 days, including model comparisons. Costs are estimates from the prices on the AI engine page; your provider's bill is the real figure.</PageIntro>
      <StatGrid>
        <Stat label="Questions" value={num(tot.q)} /><Stat label="Estimated cost" value={money(tot.c)} /><Stat label="Tokens in" value={num(tot.i)} /><Stat label="Tokens out" value={num(tot.o)} />
      </StatGrid>
      <Card>
        <CardHeader><CardTitle className="text-base">By model</CardTitle></CardHeader>
        <CardContent>
          {byModel.size === 0 ? <Empty>No questions yet.</Empty> : (
            <Table>
              <TableHeader><TableRow><TableHead>Model</TableHead><TableHead className="text-right">Questions</TableHead><TableHead className="text-right">Cost</TableHead></TableRow></TableHeader>
              <TableBody>{[...byModel.entries()].map(([m, x]) => <TableRow key={m}><TableCell><code className="text-xs">{m}</code></TableCell><TableCell className="text-right tabular-nums">{num(x.q)}</TableCell><TableCell className="text-right tabular-nums">{money(x.c)}</TableCell></TableRow>)}</TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">By day</CardTitle><CardDescription>One row per day and model</CardDescription></CardHeader>
        <CardContent>
          {rows.length === 0 ? <Empty>No questions yet.</Empty> : (
            <>
              <Table className="hidden md:table">
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Model</TableHead><TableHead className="text-right">Questions</TableHead><TableHead className="text-right">Tokens in / out</TableHead><TableHead className="text-right">Cost</TableHead></TableRow></TableHeader>
                <TableBody>{rows.map((x, i) => <TableRow key={i}><TableCell>{x.date}</TableCell><TableCell><code className="text-xs">{label(x)}</code></TableCell><TableCell className="text-right tabular-nums">{num(x.questions)}</TableCell><TableCell className="text-right tabular-nums">{num(x.input)} / {num(x.output)}</TableCell><TableCell className="text-right tabular-nums">{money(x.cost)}</TableCell></TableRow>)}</TableBody>
              </Table>
              <ul className="divide-y md:hidden">
                {rows.map((x, i) => (
                  <li key={i} className="space-y-0.5 py-2.5 text-sm">
                    <div className="flex justify-between gap-2"><b>{x.date}</b><span className="tabular-nums">{money(x.cost)}</span></div>
                    <code className="block break-all text-xs text-muted-foreground">{label(x)}</code>
                    <p className="text-xs text-muted-foreground">{num(x.questions)} questions · {num(x.input)} in / {num(x.output)} out</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
