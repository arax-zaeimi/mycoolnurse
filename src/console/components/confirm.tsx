// Confirm and prompt dialogs in place of the browser's confirm() and prompt(): one host at the
// top of the app, and `useDialogs()` anywhere below returns promise-style helpers.
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/console/components/ui/alert-dialog';
import { Input } from '@/console/components/ui/input';
import { Textarea } from '@/console/components/ui/textarea';
import { cn } from '@/console/lib/utils';
import { buttonVariants } from '@/console/components/ui/button';

interface Opts { title: string; description?: string; action?: string; destructive?: boolean }
interface PromptOpts extends Opts { label?: string; placeholder?: string; initial?: string; multiline?: boolean; required?: boolean }
interface Api { confirm: (o: Opts) => Promise<boolean>; prompt: (o: PromptOpts) => Promise<string | null> }

const Ctx = createContext<Api | null>(null);
export const useDialogs = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDialogs needs a DialogHost');
  return c;
};

type Open = ({ kind: 'confirm'; o: Opts } | { kind: 'prompt'; o: PromptOpts }) & { done: (v: boolean | string | null) => void };

export function DialogHost({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [text, setText] = useState('');
  const closing = useRef(false);

  const confirm = useCallback((o: Opts) => new Promise<boolean>((res) => { closing.current = false; setOpen({ kind: 'confirm', o, done: (v) => res(v === true) }); }), []);
  const prompt = useCallback((o: PromptOpts) => new Promise<string | null>((res) => { closing.current = false; setText(o.initial || ''); setOpen({ kind: 'prompt', o, done: (v) => res(typeof v === 'string' ? v : null) }); }), []);

  const finish = (v: boolean | string | null) => {
    if (closing.current || !open) return;
    closing.current = true;
    open.done(v);
    setOpen(null);
  };
  const o = open?.o;
  const isPrompt = open?.kind === 'prompt';
  const popt = open?.kind === 'prompt' ? open.o : null;
  const blocked = isPrompt && popt?.required !== false && !text.trim();

  return (
    <Ctx.Provider value={{ confirm, prompt }}>
      {children}
      <AlertDialog open={!!open} onOpenChange={(x) => { if (!x) finish(isPrompt ? null : false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{o?.title}</AlertDialogTitle>
            {o?.description && <AlertDialogDescription>{o.description}</AlertDialogDescription>}
          </AlertDialogHeader>
          {popt && (
            <div className="space-y-1.5">
              {popt.label && <label className="text-sm font-medium" htmlFor="dlg-text">{popt.label}</label>}
              {popt.multiline
                ? <Textarea id="dlg-text" rows={3} value={text} placeholder={popt.placeholder} onChange={(e) => setText(e.target.value)} autoFocus />
                : <Input id="dlg-text" value={text} placeholder={popt.placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !blocked) finish(text.trim()); }} autoFocus />}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={blocked} className={cn(o?.destructive && buttonVariants({ variant: 'destructive' }))}
              onClick={(e) => { if (blocked) { e.preventDefault(); return; } finish(isPrompt ? text.trim() : true); }}>
              {o?.action || (isPrompt ? 'Send' : 'Confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Ctx.Provider>
  );
}
