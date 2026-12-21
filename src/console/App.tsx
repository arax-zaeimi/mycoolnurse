import { useState } from 'react';
import { Activity, ExternalLink, LayoutDashboard, LogOut, Menu, Moon, Pill, ScrollText, Sun } from 'lucide-react';
import { Button } from '@/console/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/console/components/ui/sheet';
import { Separator } from '@/console/components/ui/separator';
import { Toaster } from '@/console/components/ui/sonner';
import { TooltipProvider } from '@/console/components/ui/tooltip';
import { cn } from '@/console/lib/utils';
import { useHash } from './lib/hash';
import { Overview } from './pages/Overview';
import { MedSquad } from './pages/MedSquad';
import { Logs } from './pages/Logs';

const PAGES = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'meds', label: 'Med Squad', icon: Pill },
  { id: 'logs', label: 'Logs', icon: ScrollText },
] as const;

/** Pages still on the classic dashboard, until they move here. */
const CLASSIC = [
  ['rooms', 'Live shifts'], ['performance', 'Performance'], ['budget', 'Budget & spend'], ['usage', 'Usage by model'], ['engine', 'AI engine'],
  ['compare', 'Compare models'], ['moderation', 'Moderation'], ['flags', 'Content reports'], ['users', 'Nurses'], ['content', 'Academy content'], ['app', 'App & features'],
] as const;

function Nav({ page, onGo, email, onSignOut }: { page: string; onGo: (id: string) => void; email: string; onSignOut: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Activity className="size-4" /></div>
        <div className="leading-tight"><div className="text-sm font-semibold">MyCoolNurse</div><div className="text-xs text-muted-foreground">Admin console</div></div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-2" aria-label="Main">
        {PAGES.map((p) => (
          <button key={p.id} onClick={() => onGo(p.id)} aria-current={page === p.id ? 'page' : undefined}
            className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors hover:bg-accent', page === p.id && 'bg-accent text-accent-foreground')}>
            <p.icon className="size-4" />{p.label}
          </button>
        ))}
        <Separator className="my-3" />
        <div className="px-3 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Classic dashboard</div>
        {CLASSIC.map(([id, label]) => (
          <a key={id} href={`admin.html#${id}`} className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground">
            {label}<ExternalLink className="size-3.5 opacity-60" />
          </a>
        ))}
      </nav>
      <div className="border-t p-3 text-xs">
        <div className="truncate text-muted-foreground">Signed in as</div>
        <div className="mb-2 truncate font-medium">{email}</div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onSignOut}><LogOut /> Sign out</Button>
          <Button variant="outline" size="sm" asChild><a href="./">Game</a></Button>
        </div>
      </div>
    </div>
  );
}

export function App({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [page, arg, go] = useHash();
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  const current = PAGES.find((p) => p.id === page) ?? PAGES[0];
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('mcn.console.theme', next ? 'dark' : 'light');
    setDark(next);
  };
  const open = (id: string) => { setMenu(false); go(id); };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="min-h-svh lg:grid lg:grid-cols-[16rem_1fr]">
        <aside className="sticky top-0 hidden h-svh border-r bg-sidebar lg:block"><Nav page={current.id} onGo={open} email={email} onSignOut={onSignOut} /></aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur supports-[padding:max(0px)]:pt-[env(safe-area-inset-top)] sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu /></Button>
            <h1 className="flex-1 truncate text-base font-semibold">{current.label}</h1>
            <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? 'Light mode' : 'Dark mode'}>{dark ? <Sun /> : <Moon />}</Button>
          </header>
          <main className="min-w-0 flex-1 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
            {current.id === 'overview' && <Overview onGo={open} />}
            {current.id === 'meds' && <MedSquad />}
            {current.id === 'logs' && <Logs arg={arg} />}
          </main>
        </div>
      </div>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle><SheetDescription>Pages of the admin console</SheetDescription></SheetHeader>
          <Nav page={current.id} onGo={open} email={email} onSignOut={onSignOut} />
        </SheetContent>
      </Sheet>
      <Toaster position="top-center" richColors theme={dark ? 'dark' : 'light'} />
    </TooltipProvider>
  );
}
