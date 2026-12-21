import { useState } from 'react';
import { Activity, Brain, ClipboardList, Settings2, Flag, ShieldAlert, Users, CreditCard, Scale, ExternalLink, Wallet, Gauge, Radio, LayoutDashboard, LogOut, Menu, Moon, Pill, ScrollText, Sun, type LucideIcon } from 'lucide-react';
import { Button } from '@/console/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/console/components/ui/sheet';
import { Separator } from '@/console/components/ui/separator';
import { Toaster } from '@/console/components/ui/sonner';
import { TooltipProvider } from '@/console/components/ui/tooltip';
import { cn } from '@/console/lib/utils';
import { DialogHost } from './components/confirm';
import { NurseProvider } from './components/nurse-sheet';
import { useApi, useInterval } from './lib/use-api';
import { useHash } from './lib/hash';
import { Overview } from './pages/Overview';
import { MedSquad } from './pages/MedSquad';
import { Logs } from './pages/Logs';
import { Performance } from './pages/Performance';
import { Rooms } from './pages/Rooms';
import { Budget } from './pages/Budget';
import { Usage } from './pages/Usage';
import { Engine } from './pages/Engine';
import { Compare } from './pages/Compare';
import { Moderation } from './pages/Moderation';
import { Flags } from './pages/Flags';
import { Nurses } from './pages/Nurses';
import { AppSettings } from './pages/AppSettings';

interface Page { id: string; label: string; icon: LucideIcon; group: string; render: (c: { arg: string; go: (h: string) => void }) => React.ReactNode }

const PAGES: Page[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Monitor', render: ({ go }) => <Overview onGo={go} /> },
  { id: 'rooms', label: 'Live shifts', icon: Radio, group: 'Monitor', render: () => <Rooms /> },
  { id: 'logs', label: 'Logs', icon: ScrollText, group: 'Monitor', render: ({ arg }) => <Logs arg={arg} /> },
  { id: 'performance', label: 'Performance', icon: Gauge, group: 'Monitor', render: ({ arg, go }) => <Performance arg={arg} go={go} /> },
  { id: 'budget', label: 'Budget & spend', icon: Wallet, group: 'Money', render: ({ go }) => <Budget go={go} /> },
  { id: 'usage', label: 'Usage by model', icon: CreditCard, group: 'Money', render: () => <Usage /> },
  { id: 'engine', label: 'AI engine', icon: Brain, group: 'AI', render: () => <Engine /> },
  { id: 'compare', label: 'Compare models', icon: Scale, group: 'AI', render: () => <Compare /> },
  { id: 'moderation', label: 'Moderation', icon: ShieldAlert, group: 'Community', render: () => <Moderation /> },
  { id: 'flags', label: 'Content reports', icon: Flag, group: 'Community', render: ({ arg, go }) => <Flags arg={arg} go={go} /> },
  { id: 'users', label: 'Nurses', icon: Users, group: 'Community', render: () => <Nurses /> },
  { id: 'audit', label: 'Audit trail', icon: ClipboardList, group: 'Manage', render: ({ arg }) => <Logs arg={arg} audit /> },
  { id: 'app', label: 'App & features', icon: Settings2, group: 'Manage', render: () => <AppSettings /> },
  { id: 'meds', label: 'Med Squad', icon: Pill, group: 'Manage', render: () => <MedSquad /> },
];
const GROUPS = ['Monitor', 'Money', 'AI', 'Community', 'Manage'];

interface Health { flags: { open: number }; rooms: { open: number }; spend: { warning: boolean } }

/** Pages still on the classic dashboard, until they move here. */
const CLASSIC = [
  ['content', 'Academy content'],
] as const;

function Nav({ page, onGo, email, onSignOut, badges }: { page: string; onGo: (id: string) => void; email: string; onSignOut: () => void; badges: Record<string, { n: string | number; bad?: boolean } | undefined> }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Activity className="size-4" /></div>
        <div className="leading-tight"><div className="text-sm font-semibold">MyCoolNurse</div><div className="text-xs text-muted-foreground">Admin console</div></div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-2" aria-label="Main">
        {GROUPS.filter((g) => PAGES.some((p) => p.group === g)).map((g) => (
          <div key={g} className="space-y-1 pb-2">
            <div className="px-3 pb-0.5 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g}</div>
            {PAGES.filter((p) => p.group === g).map((p) => (
              <button key={p.id} onClick={() => onGo(p.id)} aria-current={page === p.id ? 'page' : undefined}
                className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors hover:bg-accent', page === p.id && 'bg-accent text-accent-foreground')}>
                <p.icon className="size-4" />{p.label}
                {badges[p.id] && <span className={cn('ml-auto rounded-full px-1.5 text-xs font-semibold tabular-nums', badges[p.id]!.bad ? 'bg-destructive text-white' : 'bg-primary/15 text-primary')}>{badges[p.id]!.n}</span>}
              </button>
            ))}
          </div>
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
  // Counts that need attention, on the menu: open reports, live shifts, a budget warning.
  const health = useApi<Health>('/admin/health');
  useInterval(() => void health.reload(true), 60_000);
  const h = health.data;
  const badges: Record<string, { n: string | number; bad?: boolean } | undefined> = {
    flags: h?.flags.open ? { n: h.flags.open, bad: true } : undefined,
    rooms: h?.rooms.open ? { n: h.rooms.open } : undefined,
    budget: h?.spend.warning ? { n: '!', bad: true } : undefined,
  };
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('mcn.console.theme', next ? 'dark' : 'light');
    setDark(next);
  };
  const open = (id: string) => { setMenu(false); go(id); };

  return (
    <TooltipProvider delayDuration={200}>
      <DialogHost><NurseProvider>
      <div className="min-h-svh lg:grid lg:grid-cols-[16rem_1fr]">
        <aside className="sticky top-0 hidden h-svh border-r bg-sidebar lg:block"><Nav page={current.id} onGo={open} email={email} onSignOut={onSignOut} badges={badges} /></aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur supports-[padding:max(0px)]:pt-[env(safe-area-inset-top)] sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu /></Button>
            <h1 className="flex-1 truncate text-base font-semibold">{current.label}</h1>
            <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? 'Light mode' : 'Dark mode'}>{dark ? <Sun /> : <Moon />}</Button>
          </header>
          <main className="min-w-0 flex-1 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
            {current.render({ arg, go: open })}
          </main>
        </div>
      </div>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle><SheetDescription>Pages of the admin console</SheetDescription></SheetHeader>
          <Nav page={current.id} onGo={open} email={email} onSignOut={onSignOut} badges={badges} />
        </SheetContent>
      </Sheet>
      </NurseProvider></DialogHost>
      <Toaster position="top-center" richColors theme={dark ? 'dark' : 'light'} />
    </TooltipProvider>
  );
}
