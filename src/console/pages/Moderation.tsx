import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/net/api';
import { Alert, AlertDescription } from '@/console/components/ui/alert';
import { Badge } from '@/console/components/ui/badge';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Checkbox } from '@/console/components/ui/checkbox';
import { Input } from '@/console/components/ui/input';
import { Label } from '@/console/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/console/components/ui/table';
import { Textarea } from '@/console/components/ui/textarea';
import { useDialogs } from '../components/confirm';
import { useNurse } from '../components/nurse-sheet';
import { Empty, Field, LoadError, PageIntro, PageSkeleton, Stat, StatGrid } from '../components/page';
import { saveSettings, useSettings, type Settings } from '../lib/settings';
import { ago, errText, useApi } from '../lib/use-api';
import { when, timeOf } from '../lib/format';

interface ModRow { sub: string; name?: string; strikes: number; banned: boolean; mutedUntil?: string; at: string }
interface Report { id: string; at: string; code: string; type: string; text?: string; clip?: { audio: string; mime: string } | null; from: string; fromName?: string; byName?: string; reason?: string; status: string }
interface TestOut { normalised: string; word: string | null; ai: { allow: boolean; category: string; severity: number; reason: string } | null; mode: string }
const isMuted = (x: ModRow) => !!x.mutedUntil && Date.parse(x.mutedUntil) > Date.now();
const AUDIO_TYPES = /^audio\/(mp4|mpeg|webm|ogg|wav|x-m4a|aac)$/;

function PolicyForm({ s, onSaved }: { s: Settings; onSaved: () => void }) {
  const init = () => ({ modMode: s.modMode, modModel: s.modModel, strikesToBan: String(s.strikesToBan), strikeDays: String(s.strikeDays), muteMinutes: String(s.muteMinutes), banDisablesAccount: s.banDisablesAccount, blockWords: s.blockWords.join('\n') });
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(init()), [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = (k: 'modModel' | 'strikesToBan' | 'strikeDays' | 'muteMinutes') => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await saveSettings({
      modMode: f.modMode, modModel: f.modModel.trim(), strikesToBan: Number(f.strikesToBan), strikeDays: Number(f.strikeDays), muteMinutes: Number(f.muteMinutes),
      banDisablesAccount: f.banDisablesAccount, blockWords: f.blockWords.split('\n').map((x) => x.trim()).filter(Boolean),
    }, 'Policy saved');
    setBusy(false);
    if (ok) onSaved();
  };
  return (
    <form onSubmit={save}>
      <Card className="h-full">
        <CardHeader><CardTitle className="text-base">Policy</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Field label="Checking" htmlFor="modMode">
            <Select value={f.modMode} onValueChange={(v) => setF((x) => ({ ...x, modMode: v as Settings['modMode'] }))}>
              <SelectTrigger id="modMode" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="ai">Word list + AI (recommended)</SelectItem><SelectItem value="words">Word list only (no AI cost)</SelectItem><SelectItem value="off">Off (not recommended)</SelectItem></SelectContent>
            </Select>
          </Field>
          <Field label="Moderation model" htmlFor="modModel" hint="The cheapest model that follows the policy; empty = the case model."><Input id="modModel" value={f.modModel} onChange={text('modModel')} placeholder="e.g. claude-haiku-5-5" autoComplete="off" /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Strikes to ban" htmlFor="strikesToBan"><Input id="strikesToBan" type="number" min="1" max="10" value={f.strikesToBan} onChange={text('strikesToBan')} /></Field>
            <Field label="Strikes expire after (days)" htmlFor="strikeDays"><Input id="strikeDays" type="number" min="1" max="365" value={f.strikeDays} onChange={text('strikeDays')} /></Field>
            <Field label="Mute after final warning (min)" htmlFor="muteMinutes"><Input id="muteMinutes" type="number" min="0" max="10080" value={f.muteMinutes} onChange={text('muteMinutes')} /></Field>
          </div>
          <div className="flex items-start gap-2"><Checkbox id="banDisables" checked={f.banDisablesAccount} onCheckedChange={(v) => setF((x) => ({ ...x, banDisablesAccount: v === true }))} className="mt-0.5" /><Label htmlFor="banDisables" className="font-normal leading-snug">A ban also disables the account (signs them out everywhere)</Label></div>
          <Field label="Extra blocked words" htmlFor="blockWords" hint="One per line, on top of the built-in list. Spacing, l33t and repeated letters are caught."><Textarea id="blockWords" rows={4} value={f.blockWords} onChange={(e) => setF((x) => ({ ...x, blockWords: e.target.value }))} /></Field>
        </CardContent>
        <CardFooter><Button type="submit" disabled={busy}>Save policy</Button></CardFooter>
      </Card>
    </form>
  );
}

function TryMessage() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<TestOut | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setOut(null); setErr(null);
    try { setOut(await api<TestOut>('/admin/modtest', { method: 'POST', body: { text } })); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const blocked = !!out && (!!out.word || (!!out.ai && !out.ai.allow));
  return (
    <form onSubmit={check}>
      <Card className="h-full">
        <CardHeader><CardTitle className="text-base">Try a message</CardTitle><CardDescription>See what the filter would do, without a strike for anyone. Uses one AI call when the AI check is on.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Field label="Message" htmlFor="try"><Textarea id="try" rows={3} maxLength={500} placeholder="Type something to test…" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
          {out && (
            <Alert variant={blocked ? 'destructive' : 'default'} className={blocked ? undefined : 'border-success/40'}>
              <AlertDescription className="space-y-1">
                <p><b>{blocked ? 'Refused' : 'Allowed'}</b>
                  {out.word ? <> · word list: <code>{out.word}</code></> : null}
                  {out.ai ? <> · AI: {out.ai.category} (severity {out.ai.severity}){out.ai.reason ? ` · ${out.ai.reason}` : ''}</> : out.mode === 'ai' && !out.word ? ' · AI gave no answer (it allows on timeout)' : ''}</p>
                <p className="text-xs text-muted-foreground">Normalised: {out.normalised}</p>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter><Button type="submit" disabled={busy || !text.trim()}>{busy ? 'Checking…' : 'Check'}</Button></CardFooter>
      </Card>
    </form>
  );
}

export function Moderation() {
  const settings = useSettings();
  const mod = useApi<{ nurses: ModRow[]; reports: Report[] }>('/admin/moderation');
  const { confirm, prompt } = useDialogs();
  const openNurse = useNurse();

  if ((settings.error || mod.error) && !(settings.data && mod.data)) return <LoadError error={settings.error || mod.error!} />;
  if (!settings.data || !mod.data) return <PageSkeleton />;
  const s = settings.data.settings;
  const { nurses, reports } = mod.data;
  const open = reports.filter((r) => r.status === 'new');

  const act = async (sub: string, action: string, reason = '') => {
    try { await api('/admin/moderation/' + encodeURIComponent(sub), { method: 'POST', body: { action, reason } }); toast.success('Done'); return true; } catch (e) { toast.error(errText(e)); return false; }
  };
  const ban = async (sub: string, why: string) => {
    const reason = await prompt({ title: 'Ban this nurse?', description: "They are blocked from chat and co-op. They don't see your reason.", label: 'Reason', initial: why, action: 'Ban', destructive: true });
    return reason === null ? null : act(sub, 'ban', reason);
  };
  const banSender = async (r: Report) => {
    if (!(await confirm({ title: 'Ban the sender from chat and co-op?', action: 'Ban sender', destructive: true }))) return;
    if (await act(r.from, 'ban', 'reported message')) { await api('/admin/reports/' + encodeURIComponent(r.id), { method: 'POST', body: { status: 'actioned' } }).catch(() => {}); void mod.reload(true); }
  };
  const closeReport = async (r: Report, status: string) => {
    try { await api('/admin/reports/' + encodeURIComponent(r.id), { method: 'POST', body: { status } }); toast.success('Report closed'); void mod.reload(true); } catch (e) { toast.error(errText(e)); }
  };
  const state = (x: ModRow) => x.banned ? <Badge variant="destructive">Banned</Badge> : isMuted(x) ? <Badge variant="outline">Muted until {timeOf(x.mutedUntil!)}</Badge> : x.strikes ? <Badge variant="outline">Warned</Badge> : <Badge variant="outline" className="border-success/40 text-success">OK</Badge>;
  const nurseActions = (x: ModRow) => (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => openNurse(x.sub)}>Details</Button>
      {x.banned ? <Button size="sm" variant="outline" onClick={async () => { if (await act(x.sub, 'unban')) void mod.reload(true); }}>Unban</Button> : (
        <>
          <Button size="sm" variant="outline" onClick={async () => { if (await act(x.sub, 'clear')) void mod.reload(true); }}>Clear strikes</Button>
          <Button size="sm" variant="destructive" onClick={async () => { if (await ban(x.sub, 'community rules')) void mod.reload(true); }}>Ban</Button>
        </>
      )}
    </div>
  );
  const message = (r: Report) => r.type === 'voice'
    ? (r.clip?.audio && AUDIO_TYPES.test(r.clip.mime || 'audio/mp4') ? <audio controls preload="none" className="h-9 max-w-full" src={`data:${r.clip.mime || 'audio/mp4'};base64,${r.clip.audio}`} /> : <span className="text-muted-foreground">Voice clip expired</span>)
    : <>“{r.text}”</>;
  const reportActions = (r: Report) => r.status === 'new' && (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="destructive" onClick={() => void banSender(r)}>Ban sender</Button>
      <Button size="sm" variant="outline" onClick={() => void closeReport(r, 'actioned')}>Warned</Button>
      <Button size="sm" variant="outline" onClick={() => void closeReport(r, 'dismissed')}>Dismiss</Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageIntro>Every chat message and display name is checked before anyone sees it: a word list first (free, instant), then a small AI model for slurs, hate, threats, harassment, sexual content and dangerous advice. A refused message is a strike: the nurse is warned, then muted with a final warning, then banned.</PageIntro>
      <StatGrid>
        <Stat label="Open reports" value={open.length} tone={open.length ? 'warn' : undefined} />
        <Stat label="Nurses with warnings" value={nurses.filter((x) => x.strikes > 0 && !x.banned).length} />
        <Stat label="Muted now" value={nurses.filter(isMuted).length} />
        <Stat label="Banned" value={nurses.filter((x) => x.banned).length} />
      </StatGrid>

      <Card>
        <CardHeader><CardTitle className="text-base">Reports from nurses</CardTitle><CardDescription>Messages and voice clips a teammate reported.</CardDescription></CardHeader>
        <CardContent>
          {reports.length === 0 ? <Empty>No reports. 🎉</Empty> : (
            <>
              <Table className="hidden md:table">
                <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Message</TableHead><TableHead>From</TableHead><TableHead>Reported by</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {reports.map((r) => (
                    <TableRow key={r.id} className={r.status === 'new' ? '' : 'opacity-60'}>
                      <TableCell className="whitespace-nowrap text-xs">{when(r.at)}<br /><span className="text-muted-foreground">shift {r.code}</span></TableCell>
                      <TableCell className="max-w-72 whitespace-normal break-words">{message(r)}{r.reason && <p className="text-xs text-muted-foreground">{r.reason}</p>}</TableCell>
                      <TableCell className="whitespace-normal"><div>{r.fromName || r.from.slice(0, 8)}</div><Button size="sm" variant="link" className="h-auto p-0" onClick={() => openNurse(r.from)}>Details</Button></TableCell>
                      <TableCell>{r.byName}</TableCell>
                      <TableCell>{r.status === 'new' ? <Badge variant="destructive">New</Badge> : <Badge variant="outline">{r.status}</Badge>}</TableCell>
                      <TableCell>{reportActions(r)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ul className="divide-y md:hidden">
                {reports.map((r) => (
                  <li key={r.id} className={`space-y-2 py-3 ${r.status === 'new' ? '' : 'opacity-60'}`}>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">{r.status === 'new' ? <Badge variant="destructive">New</Badge> : <Badge variant="outline">{r.status}</Badge>}<span>shift {r.code}</span><span className="ml-auto">{when(r.at)}</span></div>
                    <div className="break-words text-sm">{message(r)}</div>
                    {r.reason && <p className="text-xs text-muted-foreground">{r.reason}</p>}
                    <p className="text-xs">From <b>{r.fromName || r.from.slice(0, 8)}</b>{r.byName ? <> · reported by {r.byName}</> : null} · <button className="text-primary underline-offset-4 hover:underline" onClick={() => openNurse(r.from)}>Details</button></p>
                    {reportActions(r)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Nurses with a record</CardTitle></CardHeader>
        <CardContent>
          {nurses.length === 0 ? <Empty>Nobody has been warned yet.</Empty> : (
            <>
              <Table className="hidden md:table">
                <TableHeader><TableRow><TableHead>Nurse</TableHead><TableHead className="text-right">Active strikes</TableHead><TableHead>State</TableHead><TableHead>Last change</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {nurses.map((x) => <TableRow key={x.sub}><TableCell className="font-medium">{x.name || x.sub.slice(0, 8)}</TableCell><TableCell className="text-right tabular-nums">{x.strikes} / {s.strikesToBan}</TableCell><TableCell>{state(x)}</TableCell><TableCell className="text-xs text-muted-foreground">{ago(x.at)}</TableCell><TableCell>{nurseActions(x)}</TableCell></TableRow>)}
                </TableBody>
              </Table>
              <ul className="divide-y md:hidden">
                {nurses.map((x) => (
                  <li key={x.sub} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-center gap-2"><b>{x.name || x.sub.slice(0, 8)}</b>{state(x)}<span className="ml-auto text-xs text-muted-foreground">{x.strikes} / {s.strikesToBan} strikes · {ago(x.at)}</span></div>
                    {nurseActions(x)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2"><PolicyForm s={s} onSaved={() => void settings.reload(true)} /><TryMessage /></div>
    </div>
  );
}
