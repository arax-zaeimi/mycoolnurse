import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { api, config, me, signIn, signOut, completeSignIn } from '@/net/api';
import { App } from './App';
import { Gate } from './components/gate';

const root = createRoot(document.getElementById('root')!);
const saved = localStorage.getItem('mcn.console.theme');
if (saved === 'dark' || (!saved && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');

async function boot() {
  await completeSignIn().catch(() => false);
  const c = await config();
  const show = (node: React.ReactNode) => root.render(<StrictMode>{node}</StrictMode>);
  if (!c) return show(<Gate title="No server configured" text="This build has no MyCoolNurse server address (config.json or VITE_API_URL)." />);
  const u = me();
  if (!u) return show(<Gate title="MyCoolNurse Admin" text="Sign in with an admin account." action="Sign in" onAction={() => void signIn()} />);
  if (!u.admin) return show(<Gate title="Not an admin" text={`${u.email} is not in the admin group. Ask an admin to add you, then sign in again.`} action="Sign out" onAction={() => void signOut()} />);
  show(<App email={u.email} onSignOut={() => void signOut()} />);
  void api('/admin/health').catch(() => {});
}
void boot();
