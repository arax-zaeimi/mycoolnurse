import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { api, me } from '@/net/api';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent } from '@/console/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/console/components/ui/dropdown-menu';
import { Input } from '@/console/components/ui/input';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { MoreHorizontal } from 'lucide-react';
import { useDialogs } from '../components/confirm';
import { useNurse } from '../components/nurse-sheet';
import { Empty, LoadError, PageIntro } from '../components/page';
import { errText } from '../lib/use-api';
import { num } from '../lib/format';

interface UserRow { sub: string; username: string; email: string; status: string; enabled: boolean; created: string; admin: boolean; progress: null | { xp: number; shifts: number; lessons: number; name: string; updatedAt: string } }
const date = (iso: string) => (iso ? new Date(iso).toLocaleDateString() : '—');

export function Nurses() {
  const { confirm } = useDialogs();
  const openNurse = useNurse();
  const self = me()?.sub;
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [next, setNext] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (query: string, after?: string) => {
    setBusy(true);
    try {
      const p = new URLSearchParams({ ...(query ? { q: query } : {}), ...(after ? { next: after } : {}) });
      const r = await api<{ users: UserRow[]; next?: string }>(`/admin/users?${p}`);
      setUsers((u) => (after ? [...(u || []), ...r.users] : r.users));
      setNext(r.next); setError(null);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(''); }, [load]);

  const act = async (u: UserRow, key: 'enabled' | 'admin' | 'resetProgress' | 'delete', value: boolean) => {
    const who = u.email || u.username;
    const ask: Record<string, { title: string; description?: string; action: string; destructive?: boolean } | null> = {
      delete: { title: `Delete ${who}?`, description: "Their account and progress are removed. This can't be undone.", action: 'Delete', destructive: true },
      resetProgress: { title: `Erase ${who}'s saved progress?`, action: 'Erase progress', destructive: true },
      enabled: value ? null : { title: `Disable ${who}?`, description: "They'll be signed out everywhere.", action: 'Disable', destructive: true },
      admin: null,
    };
    const c = ask[key];
    if (c && !(await confirm(c))) return;
    try { await api('/admin/users/' + encodeURIComponent(u.username), { method: 'POST', body: { [key]: value, sub: u.sub } }); toast.success('Done'); void load(q); } catch (e) { toast.error(errText(e)); }
  };

  const menu = (u: UserRow) => u.sub === self ? <span className="text-xs text-muted-foreground">you</span> : (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${u.email || u.username}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void act(u, 'enabled', !u.enabled)}>{u.enabled ? 'Disable account' : 'Enable account'}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void act(u, 'admin', !u.admin)}>{u.admin ? 'Remove admin' : 'Make admin'}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void act(u, 'resetProgress', true)}>Reset progress</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => void act(u, 'delete', true)}>Delete account</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const status = (u: UserRow) => <><Badge variant="outline" className={u.enabled ? 'border-success/40 text-success' : 'border-destructive/40 text-destructive'}>{u.enabled ? 'Active' : 'Disabled'}</Badge> <span className="text-xs text-muted-foreground">{u.status.toLowerCase().replace(/_/g, ' ')}</span></>;
  const progress = (u: UserRow) => u.progress ? <>{num(u.progress.xp)} XP · {u.progress.shifts} shifts · {u.progress.lessons} lessons<br /><span className="text-muted-foreground">synced {date(u.progress.updatedAt)}</span></> : <span className="text-muted-foreground">No saved progress</span>;

  if (error && !users) return <LoadError error={error} />;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro>Accounts of nurses who signed in. Guests play without an account and aren't listed.</PageIntro>
      <form onSubmit={(e) => { e.preventDefault(); void load(q.trim()); }} className="flex gap-2">
        <div className="relative max-w-md flex-1"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input className="pl-8" aria-label="Search by email" placeholder="Search by email (starts with…)" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Button type="submit" variant="outline" disabled={busy}>Search</Button>
      </form>
      {!users ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div> : (
        <Card>
          <CardContent className="p-0">
            {users.length === 0 ? <Empty>No nurses found.</Empty> : (
              <>
                <Table className="hidden md:table">
                  <TableHeader><TableRow><TableHead>Nurse</TableHead><TableHead>Joined</TableHead><TableHead>Progress</TableHead><TableHead>Status</TableHead><TableHead className="w-40" /></TableRow></TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.sub} className={u.enabled ? '' : 'opacity-60'}>
                        <TableCell className="whitespace-normal"><b className="break-all">{u.email || u.username}</b>{u.admin && <Badge className="ml-2" variant="secondary">admin</Badge>}{u.progress?.name && <p className="text-xs text-muted-foreground">plays as {u.progress.name}</p>}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{date(u.created)}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{progress(u)}</TableCell>
                        <TableCell className="whitespace-nowrap">{status(u)}</TableCell>
                        <TableCell><div className="flex items-center justify-end gap-1"><Button size="sm" variant="outline" onClick={() => openNurse(u.sub, u.username)}>Details</Button>{menu(u)}</div></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <ul className="divide-y md:hidden">
                  {users.map((u) => (
                    <li key={u.sub} className={`space-y-1.5 p-4 ${u.enabled ? '' : 'opacity-60'}`}>
                      <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><b className="break-all text-sm">{u.email || u.username}</b>{u.admin && <Badge className="ml-2" variant="secondary">admin</Badge>}{u.progress?.name && <p className="text-xs text-muted-foreground">plays as {u.progress.name}</p>}</div>{menu(u)}</div>
                      <div>{status(u)}</div>
                      <p className="text-xs">{progress(u)}</p>
                      <p className="text-xs text-muted-foreground">Joined {date(u.created)}</p>
                      <Button size="sm" variant="outline" onClick={() => openNurse(u.sub, u.username)}>Details</Button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      )}
      {next && <div className="flex justify-center"><Button variant="outline" disabled={busy} onClick={() => void load(q.trim(), next)}>Load more</Button></div>}
    </div>
  );
}
