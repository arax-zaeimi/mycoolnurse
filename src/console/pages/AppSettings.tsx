import { useEffect, useState } from 'react';
import { Button } from '@/console/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/console/components/ui/card';
import { Input } from '@/console/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/console/components/ui/select';
import { Field, LoadError, PageIntro, PageSkeleton, SwitchRow } from '../components/page';
import { saveSettings, useSettings, type Settings } from '../lib/settings';

const SWITCHES: { key: keyof Settings; label: string; help: string; danger?: boolean }[] = [
  { key: 'maintenance', label: 'Maintenance mode', help: 'Nurses see a notice; AI features and co-op pause. Admins still get through.', danger: true },
  { key: 'tutorEnabled', label: 'Ask Nova', help: 'The AI tutor and its illustrated guides' },
  { key: 'simEnabled', label: 'Live cases', help: 'AI-written patients in shifts' },
  { key: 'coopEnabled', label: 'Co-op shifts', help: 'Starting and joining shifts with friends' },
  { key: 'chatEnabled', label: 'Team chat', help: 'Typed messages in co-op (one-tap phrases stay on)' },
  { key: 'voiceEnabled', label: 'Voice messages', help: "Walkie-talkie clips. They aren't AI-checked: teammates can report them." },
  { key: 'contentCache', label: 'Reuse AI content', help: 'Guides and cases already made are shown again instead of paid for again. A nurse never gets the same case twice. Reports of wrong content remove it at once.' },
  { key: 'flagsEnabled', label: 'Content reports', help: '"Report a problem" buttons' },
];

function SettingsForm({ s, onSaved }: { s: Settings; onSaved: () => void }) {
  const init = () => ({ announcement: s.announcement, maxRoomSize: String(s.maxRoomSize), maxRooms: String(s.maxRooms), cacheDays: String(s.cacheDays), logRetentionDays: String(s.logRetentionDays), logRequests: s.logRequests, grafanaUrl: s.grafanaUrl || '' });
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(init()), [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = (k: keyof ReturnType<typeof init>) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await saveSettings({
      announcement: f.announcement.trim(), maxRoomSize: Number(f.maxRoomSize), maxRooms: Number(f.maxRooms), cacheDays: Number(f.cacheDays),
      logRetentionDays: Number(f.logRetentionDays), logRequests: f.logRequests, grafanaUrl: f.grafanaUrl.trim(),
    });
    setBusy(false);
    if (ok) onSaved();
  };
  return (
    <form onSubmit={save}>
      <Card>
        <CardHeader><CardTitle className="text-base">Settings</CardTitle><CardDescription>Changes reach the app within 30 seconds.</CardDescription></CardHeader>
        <CardContent className="space-y-6">
          <Field label="Home screen notice" htmlFor="announcement" hint="Shown on everyone's home screen; empty = none.">
            <Input id="announcement" maxLength={200} value={f.announcement} onChange={text('announcement')} placeholder="e.g. 🎉 New: co-op shifts! Invite a friend." />
          </Field>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Co-op shifts</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nurses per shift" htmlFor="maxRoomSize" hint="2 to 6. Each nurse opens two beds (up to 8)."><Input id="maxRoomSize" type="number" min="2" max="6" value={f.maxRoomSize} onChange={text('maxRoomSize')} /></Field>
              <Field label="Shifts running at once" htmlFor="maxRooms" hint="Caps the AI load from co-op."><Input id="maxRooms" type="number" min="1" max="500" value={f.maxRooms} onChange={text('maxRooms')} /></Field>
            </div>
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Saved AI content</h3>
            <Field label="Keep guides and cases for (days)" htmlFor="cacheDays" hint="Then they are made again from the current official documents." className="sm:max-w-xs"><Input id="cacheDays" type="number" min="1" max="365" value={f.cacheDays} onChange={text('cacheDays')} /></Field>
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Logging</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Keep the log for (days)" htmlFor="logRetentionDays"><Input id="logRetentionDays" type="number" min="1" max="365" value={f.logRetentionDays} onChange={text('logRetentionDays')} /></Field>
              <Field label="Log requests" htmlFor="logRequests">
                <Select value={f.logRequests} onValueChange={(v) => setF((x) => ({ ...x, logRequests: v as Settings['logRequests'] }))}>
                  <SelectTrigger id="logRequests" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="errors">Problems only (errors, slow, AI, admin)</SelectItem><SelectItem value="all">Every request (busier, for debugging)</SelectItem></SelectContent>
                </Select>
              </Field>
              <Field label="Grafana address" htmlFor="grafanaUrl" hint="Logs and traces are sent to Grafana. This is only the link the Logs page shows." className="sm:col-span-2"><Input id="grafanaUrl" type="url" maxLength={200} placeholder="https://yourname.grafana.net" value={f.grafanaUrl} onChange={text('grafanaUrl')} /></Field>
            </div>
          </div>
        </CardContent>
        <CardFooter><Button type="submit" disabled={busy}>Save</Button></CardFooter>
      </Card>
    </form>
  );
}

export function AppSettings() {
  const { data, error, reload } = useSettings();
  const [busy, setBusy] = useState<string | null>(null);
  if (error && !data) return <LoadError error={error} />;
  if (!data) return <PageSkeleton rows={3} />;
  const s = data.settings;
  const flip = async (key: keyof Settings, on: boolean, label: string) => {
    setBusy(key);
    if (await saveSettings({ [key]: on } as Partial<Settings>, `${label}: ${on ? 'on' : 'off'}`)) await reload(true);
    setBusy(null);
  };
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageIntro>Switch features on and off for everyone, post a notice on the home screen, and set limits for co-op shifts and the log.</PageIntro>
      <Card>
        <CardHeader><CardTitle className="text-base">Features</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {SWITCHES.map((x) => <SwitchRow key={x.key} id={`app-${x.key}`} label={x.label} help={x.help} danger={x.danger} checked={s[x.key] as boolean} disabled={busy === x.key} onChange={(v) => void flip(x.key, v, x.label)} />)}
        </CardContent>
      </Card>
      <SettingsForm s={s} onSaved={() => void reload(true)} />
    </div>
  );
}
