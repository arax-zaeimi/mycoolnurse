import type { Med } from '@/data/meds';
import { cn } from '@/console/lib/utils';

/** A flat preview of a Med Buddy: its colours, its emoji and its route shape. The game draws the real one. */
export function BuddyPreview({ m, className }: { m: Pick<Med, 'c1' | 'c2' | 'acc' | 'shape'>; className?: string }) {
  const shape = { capsule: 'rounded-full', vial: 'rounded-xl rounded-t-3xl', bag: 'rounded-[40%_40%_30%_30%]', puffer: 'rounded-2xl rounded-bl-sm' }[m.shape];
  return (
    <span aria-hidden className={cn('relative inline-flex size-10 shrink-0 items-center justify-center text-lg shadow-sm ring-1 ring-black/10', shape, className)}
      style={{ background: `linear-gradient(135deg, ${m.c1}, ${m.c2})` }}>
      {m.acc}
    </span>
  );
}
