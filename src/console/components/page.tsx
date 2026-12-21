// Small building blocks every page shares: a header, a stat tile, an empty state, a switch row.
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/console/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader } from '@/console/components/ui/card';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Switch } from '@/console/components/ui/switch';
import { Label } from '@/console/components/ui/label';
import { cn } from '@/console/lib/utils';

/** The intro under the top bar: what this page is, with its main actions on the right. */
export function PageIntro({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <p className="max-w-3xl flex-1 basis-full text-sm text-muted-foreground sm:basis-0">{children}</p>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ icon: Icon, label, value, hint, tone, children }: { icon?: LucideIcon; label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: 'bad' | 'warn' | 'good'; children?: React.ReactNode }) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4">
        <CardDescription>{label}</CardDescription>
        {Icon && <Icon className={cn('size-4', tone === 'bad' ? 'text-destructive' : tone === 'warn' ? 'text-warning' : tone === 'good' ? 'text-success' : 'text-muted-foreground')} />}
      </CardHeader>
      <CardContent className="px-4">
        <div className={cn('text-2xl font-semibold tabular-nums', tone === 'bad' && 'text-destructive')}>{value}</div>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        {children}
      </CardContent>
    </Card>
  );
}

export const StatGrid = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>{children}</div>;

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;

export const LoadError = ({ title = 'Could not load this page', error }: { title?: string; error: string }) => (
  <Alert variant="destructive"><AlertTriangle /><AlertTitle>{title}</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
);

export const PageSkeleton = ({ rows = 4 }: { rows?: number }) => (
  <div className="space-y-3">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>
    {Array.from({ length: rows - 2 }, (_, i) => <Skeleton key={i} className="h-40" />)}
  </div>
);

/** A label, help text and a switch on one row. */
export function SwitchRow({ id, label, help, checked, onChange, disabled, danger }: { id: string; label: string; help: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; danger?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={id} className={cn('text-sm font-medium', danger && 'text-destructive')}>{label}</Label>
        <p className="text-xs text-muted-foreground">{help}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="mt-0.5 shrink-0" />
    </div>
  );
}

/** A form field: label, control, optional help. */
export function Field({ label, htmlFor, hint, className, children }: { label: React.ReactNode; htmlFor?: string; hint?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return <div className={cn('space-y-1.5', className)}><Label htmlFor={htmlFor}>{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}
