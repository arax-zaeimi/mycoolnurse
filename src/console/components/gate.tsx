import { ShieldCheck } from 'lucide-react';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent } from '@/console/components/ui/card';

export function Gate({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-sm text-center">
        <CardContent className="flex flex-col items-center gap-3 pt-6">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"><ShieldCheck className="size-6" /></div>
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{text}</p>
          {action && <Button className="mt-2 w-full" onClick={onAction}>{action}</Button>}
        </CardContent>
      </Card>
    </div>
  );
}
