// Charts, drawn with shadcn's chart component (Recharts) and the theme's chart colours.
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/console/components/ui/chart';
import { Progress } from '@/console/components/ui/progress';
import { cn } from '@/console/lib/utils';
import { money } from '../lib/format';

export interface Series { key: string; name: string; color: string; values: number[] }
interface Common { labels: string[]; fmt?: (n: number) => string; height?: number; every?: number; line?: { value: number; label: string } }

const rows = (series: Series[], labels: string[]) => labels.map((label, i) => ({ label, ...Object.fromEntries(series.map((s) => [s.key, s.values[i] || 0])) }));
const config = (series: Series[]): ChartConfig => Object.fromEntries(series.map((s) => [s.key, { label: s.name, color: s.color }]));

/** Stacked bars, one column per label. */
export function BarsChart({ series, labels, fmt, height = 220, every = 1, line }: Common & { series: Series[] }) {
  return (
    <ChartContainer config={config(series)} className="w-full" style={{ height }}>
      <BarChart data={rows(series, labels)} margin={{ left: 0, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} interval={every - 1} />
        <YAxis width={46} tickLine={false} axisLine={false} tickFormatter={fmt} />
        <ChartTooltip content={<ChartTooltipContent formatter={fmt ? (v) => fmt(Number(v)) : undefined} />} />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent className="flex-wrap gap-x-4 gap-y-1" />} />}
        {line && <ReferenceLine y={line.value} stroke="var(--destructive)" strokeDasharray="4 3" label={{ value: line.label, position: 'insideTopRight', fill: 'var(--muted-foreground)', fontSize: 11 }} />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} stackId="a" fill={`var(--color-${s.key})`} radius={i === series.length - 1 ? [3, 3, 0, 0] : 0} />)}
      </BarChart>
    </ChartContainer>
  );
}

/** Lines over time. */
export function LinesChart({ series, labels, fmt, height = 200, every = 1 }: Common & { series: Series[] }) {
  return (
    <ChartContainer config={config(series)} className="w-full" style={{ height }}>
      <LineChart data={rows(series, labels)} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} interval={every - 1} />
        <YAxis width={46} tickLine={false} axisLine={false} tickFormatter={fmt} />
        <ChartTooltip content={<ChartTooltipContent formatter={fmt ? (v) => fmt(Number(v)) : undefined} />} />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent className="flex-wrap gap-x-4 gap-y-1" />} />}
        {series.map((s) => <Line key={s.key} dataKey={s.key} type="monotone" stroke={`var(--color-${s.key})`} strokeWidth={2} dot={false} />)}
      </LineChart>
    </ChartContainer>
  );
}

/** Spend against a cap, with the warning line and a text label (colour is never the only signal). */
export function Meter({ value, cap, warnPct, label }: { value: number; cap: number; warnPct: number; label: string }) {
  if (!cap) return <div className="space-y-1.5"><div className="flex items-baseline gap-2"><b className="text-lg tabular-nums">{money(value)}</b><span className="text-xs text-muted-foreground">{label} · no cap</span></div><Progress value={0} /></div>;
  const f = value / cap;
  const state = f >= 1 ? { text: 'Cap reached: AI paused', cls: 'text-destructive', bar: '[&>div]:bg-destructive' } : f >= warnPct / 100 ? { text: 'Past the warning line', cls: 'text-warning-foreground', bar: '[&>div]:bg-warning' } : { text: 'Within budget', cls: 'text-success', bar: '[&>div]:bg-success' };
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <b className="text-lg tabular-nums">{money(value)}</b><span className="text-xs text-muted-foreground">of {money(cap)} {label}</span>
        <span className={cn('ml-auto text-xs font-medium', state.cls)}>{state.text}</span>
      </div>
      <div className="relative">
        <Progress value={Math.min(100, f * 100)} className={state.bar} />
        <span className="absolute top-[-2px] h-3 w-px bg-foreground/50" style={{ left: `${warnPct}%` }} aria-hidden />
      </div>
    </div>
  );
}

/** One bar per item on a shared scale: name, bar, value. */
export function HBars({ rows: items, fmt }: { rows: { name: string; color: string; value: number; note?: string }[]; fmt: (n: number) => string }) {
  const max = Math.max(...items.map((r) => r.value), 1e-9);
  return (
    <ul className="space-y-2.5">
      {items.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-2 text-sm"><span className="flex items-center gap-2 truncate"><i className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />{r.name}</span><b className="tabular-nums">{fmt(r.value)}</b></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} /></div>
          {r.note && <p className="mt-0.5 text-xs text-muted-foreground">{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}
