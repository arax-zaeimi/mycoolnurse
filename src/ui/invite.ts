// Inviting friends to a co-op shift: the phone's share sheet, else the clipboard.
import { inviteUrl } from '../net/room';

/** Shares the invite: the phone's share sheet where there is one, else the clipboard. */
export async function shareInvite(code: string, toast: (m: string) => void) {
  const url = inviteUrl(code);
  const text = `Help me cover a shift on MyCoolNurse! Code ${code}`;
  try {
    if (navigator.share) { await navigator.share({ title: 'MyCoolNurse co-op shift', text, url }); return; }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast('📋 Invite link copied. Paste it to your friends!');
  } catch {
    // Old browsers and non-HTTPS pages: show the link to copy by hand.
    window.prompt('Copy this invite link:', url);
  }
}
