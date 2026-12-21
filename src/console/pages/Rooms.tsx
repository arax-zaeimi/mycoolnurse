import { useState } from 'react';
import { Megaphone, RefreshCw, ScrollText, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent } from '@/console/components/ui/card';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/console/components/ui/sheet';
import { Skeleton } from '@/console/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { useDialogs } from '../components/confirm';
import { Empty, LoadError, PageIntro, PageSkeleton, Stat, StatGrid } from '../components/page';
import { ago, errText, useApi, useInterval } from '../lib/use-api';
import { timeOf } from '../lib/format';

interface Room { id: string; code: string; unit: string; status: string; createdAt: number; startedAt?: number; host: string; members: string[] }
interface RoomEvent { seq: number; at: number; from: string; type: string; text?: string; [k: string]: unknown }
interface RoomLog { room: { code: string; members: { sub: string; name: string; color: string }[] } | null; events: RoomEvent[] }

function RoomLogSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, error } = useApi<RoomLog>(id ? '/admin/room?id=' + encodeURIComponent(id) : null);
  const name = (sub: string) => data?.room?.members.find((m) => m.sub === sub)?.name || (sub === 'admin' ? 'Admin' : sub === 'server' ? 'Server' : sub.slice(0, 8));
  const desc = (e: RoomEvent) => {
    switch (e.type) {
      case 'chat': case 'quick': case 'admin': return String(e.text || '');
      case 'voice': return `🎙️ voice clip, ${Math.round(Number(e.secs) || 0)} s`;
      case 'help': return `🙋 asks for help (${String(e.kind)}) at bed ${Number(e.bed) + 1}`;
      case 'answered': return `answered bed ${Number(e.bed) + 1}`;
      case 'dir': return `director: ${String((e.dir as { op?: string })?.op || '')}`;
      default: return e.type;
    }
  };
  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader><SheetTitle>Shift {data?.room?.code || ''} log</SheetTitle><SheetDescription>{data ? `${data.events.length} events, newest first. Chat included.` : 'Loading…'}</SheetDescription></SheetHeader>
        <div className="px-4 pb-6">
          {error && <LoadError error={error} />}
          {!data && !error && <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>}
          {data && (data.events.length === 0 ? <Empty>Nothing yet.</Empty> : (
            <ul className="divide-y">
              {data.events.map((e) => (
                <li key={e.seq} className="flex gap-2 py-2 text-sm">
                  <time className="w-16 shrink-0 text-xs tabular-nums text-muted-foreground">{timeOf(e.at)}</time>
                  <b className="shrink-0 font-medium">{name(e.from)}</b>
                  <span className={`min-w-0 break-words ${e.type === 'dir' ? 'text-muted-foreground' : ''}`}>{desc(e)}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function Rooms() {
  const { data, error, reload, loading } = useApi<{ rooms: Room[] }>('/admin/rooms');
  const { confirm, prompt } = useDialogs();
  const [log, setLog] = useState<string | null>(null);
  useInterval(() => void reload(true), 10_000, !log);

  if (error && !data) return <LoadError error={error} />;
  if (!data) return <PageSkeleton rows={3} />;
  const rooms = data.rooms;

  const say = async (r: Room) => {
    const text = await prompt({ title: `Message shift ${r.code}`, description: 'Shows in everyone\'s chat and as a toast.', label: 'Message', multiline: true, action: 'Send' });
    if (!text) return;
    try { await api('/admin/rooms/' + encodeURIComponent(r.id), { method: 'POST', body: { say: text } }); toast.success('Sent'); } catch (e) { toast.error(errText(e)); }
  };
  const close = async (r: Room) => {
    if (!(await confirm({ title: `Close shift ${r.code}?`, description: 'Everyone in it is sent home.', action: 'Close shift', destructive: true }))) return;
    try { await api('/admin/rooms/' + encodeURIComponent(r.id), { method: 'POST', body: { close: true } }); toast.success('Shift closed'); void reload(true); } catch (e) { toast.error(errText(e)); }
  };
  const status = (r: Room) => r.status === 'running' ? <Badge variant="outline" className="border-success/40 text-success">Running</Badge> : <Badge variant="outline">Lobby</Badge>;
  const actions = (r: Room) => (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => setLog(r.id)}><ScrollText /> Log</Button>
      <Button size="sm" variant="outline" onClick={() => void say(r)}><Megaphone /> Message</Button>
      <Button size="sm" variant="destructive" onClick={() => void close(r)}><X /> Close</Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro actions={<Button variant="outline" size="sm" onClick={() => void reload()}><RefreshCw className={loading ? 'animate-spin' : ''} /> Refresh</Button>}>
        Shifts open right now. Read a shift's log (chat included), message everyone in it, or close it. Refreshes every 10 seconds.
      </PageIntro>
      <StatGrid>
        <Stat label="Open" value={rooms.length} />
        <Stat label="Running" value={rooms.filter((x) => x.status === 'running').length} />
        <Stat label="In the lobby" value={rooms.filter((x) => x.status === 'lobby').length} />
        <Stat label="Nurses playing" value={rooms.reduce((a, x) => a + (x.members?.length || 0), 0)} />
      </StatGrid>
      <Card>
        <CardContent className="p-0 md:p-0">
          {rooms.length === 0 ? <Empty>No co-op shifts open right now.</Empty> : (
            <>
              <Table className="hidden md:table">
                <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Unit</TableHead><TableHead>Status</TableHead><TableHead>Charge nurse</TableHead><TableHead>Team</TableHead><TableHead>Opened</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {rooms.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono font-semibold">{r.code}</TableCell><TableCell>{r.unit}</TableCell><TableCell>{status(r)}</TableCell><TableCell>{r.host}</TableCell>
                      <TableCell className="max-w-48 whitespace-normal text-xs">{(r.members || []).join(', ')}</TableCell><TableCell className="whitespace-nowrap text-xs text-muted-foreground">{ago(new Date(r.createdAt).toISOString())}</TableCell>
                      <TableCell>{actions(r)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ul className="divide-y md:hidden">
                {rooms.map((r) => (
                  <li key={r.id} className="space-y-2 p-4">
                    <div className="flex items-center gap-2"><b className="font-mono text-base">{r.code}</b>{status(r)}<span className="text-sm text-muted-foreground">{r.unit}</span><span className="ml-auto text-xs text-muted-foreground">{ago(new Date(r.createdAt).toISOString())}</span></div>
                    <p className="text-sm">Charge nurse <b>{r.host}</b></p>
                    {r.members?.length > 0 && <p className="text-xs text-muted-foreground">{r.members.join(', ')}</p>}
                    {actions(r)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
      <RoomLogSheet id={log} onClose={() => setLog(null)} />
    </div>
  );
}
