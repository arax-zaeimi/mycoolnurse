// The sign-in sheet: sign in, create an account, confirm it with the emailed code, or reset a
// forgotten password, all without leaving the page. Used by the game and the admin page, so it
// carries its own styles.
import {
  signInPassword, signUp, confirmSignUp, resendSignUpCode, forgotPassword, resetPassword,
  explain, looksLikeEmail, normalEmail, passwordOk, PASSWORD_RULE, CognitoError, type AuthResult,
} from '../net/cognito';

const CSS = `
.si-back{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center;background:rgba(6,8,30,.62);
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:si-fade .2s ease-out}
.si{box-sizing:border-box;width:100%;max-width:440px;margin:0 auto;padding:22px 22px calc(env(safe-area-inset-bottom,0px) + 22px);
  border-radius:26px 26px 0 0;background:#1b2160;color:#fff;font-family:inherit;box-shadow:0 -12px 40px rgba(0,0,0,.4);
  animation:si-up .28s cubic-bezier(.2,.9,.3,1.1);position:relative;text-align:left}
@media (min-width:600px){.si-back{align-items:center}.si{border-radius:26px;padding-bottom:26px}}
.si *{box-sizing:border-box}
.si h2{margin:2px 40px 6px 0;font-size:22px;line-height:1.2}
.si p{margin:0 0 14px;color:rgba(255,255,255,.78);font-size:15px;line-height:1.45}
.si p b{color:#fff;word-break:break-all}
.si .si-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.1);
  color:#fff;font-size:20px;line-height:1;cursor:pointer}
.si input{display:block;width:100%;padding:14px 16px;margin:0 0 12px;border-radius:16px;border:2px solid rgba(255,255,255,.18);
  background:rgba(0,0,0,.25);color:#fff;font-family:inherit;font-size:18px;font-weight:600;line-height:1.2;outline:none}
.si input:focus{border-color:#2ee6c5;box-shadow:0 0 0 4px rgba(46,230,197,.2)}
.si input.si-code{font-size:28px;letter-spacing:.35em;text-align:center;font-variant-numeric:tabular-nums}
.si .si-go{display:block;width:100%;min-height:52px;border:0;border-radius:16px;background:#8f7bff;color:#fff;font-family:inherit;font-size:17px;font-weight:700;cursor:pointer}
.si .si-go:disabled{opacity:.55;cursor:default}
.si .si-err{margin:-4px 0 12px;color:#ff9b9b;font-size:14px}
.si .si-note{margin:14px 0 0;font-size:13px;color:rgba(255,255,255,.6)}
.si .si-links{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:14px}
.si .si-link{padding:6px 0;border:0;background:none;color:#9fd9ff;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;text-decoration:underline}
.si .si-link:disabled{color:rgba(255,255,255,.45);text-decoration:none;cursor:default}
.si .si-spam{margin:14px 0 0;padding:10px 12px;border-radius:12px;background:rgba(255,206,84,.12);color:#ffe3a3;font-size:14px}
.si .si-pw{position:relative}
.si .si-pw input{padding-right:58px}
.si .si-eye{position:absolute;right:6px;top:6px;height:44px;min-width:48px;border:0;border-radius:12px;background:none;color:#9fd9ff;
  font-family:inherit;font-size:13px;font-weight:700;cursor:pointer}
.si label{display:block;margin:0 0 6px;font-size:14px;font-weight:600;color:rgba(255,255,255,.78)}
.si .si-hint{margin:-6px 0 12px;font-size:13px;color:rgba(255,255,255,.6)}
.si .si-alt{margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.12);text-align:center;font-size:15px;color:rgba(255,255,255,.78)}
.si .si-alt .si-link{font-size:15px}
.si .si-done{text-align:center;font-size:44px;margin:6px 0}
.si [hidden]{display:none!important}
@keyframes si-up{from{transform:translateY(40px);opacity:0}}
@keyframes si-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){.si,.si-back{animation:none}}
`;


const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const RESEND_WAIT = 30;

const emailField = (v: string, focus = false) => `
  <label for="si-email">Email</label>
  <input id="si-email" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false"
    placeholder="you@example.com" value="${esc(v)}"${focus ? ' data-focus' : ''} />`;
const passwordField = (label: string, fresh: boolean, focus = false) => `
  <label for="si-pw">${label}</label>
  <div class="si-pw">
    <input id="si-pw" type="password" name="password" autocomplete="${fresh ? 'new-password' : 'current-password'}"${focus ? ' data-focus' : ''} />
    <button class="si-eye" type="button" aria-label="Show password" aria-pressed="false">Show</button>
  </div>
  ${fresh ? `<p class="si-hint">${PASSWORD_RULE}</p>` : ''}`;
const codeField = `
  <label for="si-code">Code from the email</label>
  <input id="si-code" class="si-code" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]*" maxlength="6" data-focus />`;

/** Opens the sheet. Resolves with the tokens, or null if the nurse closes it. */
export function signInSheet(): Promise<AuthResult | null> {
  if (!document.getElementById('si-css')) {
    const s = document.createElement('style');
    s.id = 'si-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'si-back';
    back.innerHTML = '<div class="si" role="dialog" aria-modal="true" aria-labelledby="si-title"></div>';
    const box = back.firstElementChild as HTMLElement;
    document.body.appendChild(back);
    const lastFocus = document.activeElement as HTMLElement | null;

    let busy = false;
    let timers: number[] = [];
    const clearTimers = () => { timers.forEach((t) => clearTimeout(t)); timers = []; };
    const finish = (r: AuthResult | null) => {
      clearTimers();
      document.removeEventListener('keydown', onKey);
      back.remove();
      lastFocus?.focus?.();
      resolve(r);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) finish(null); };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', (e) => { if (e.target === back && !busy) finish(null); });

    const q = <T extends HTMLElement>(s: string) => box.querySelector(s) as T;
    const val = (name: string) => box.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value ?? '';
    const showErr = (msg: string) => { const e = q('.si-err'); e.textContent = msg; e.hidden = !msg; };

    /** Draws one step. `go` runs on submit; a thrown error shows under the fields. */
    const step = (title: string, lead: string, fields: string, button: string, go: () => Promise<void>, extra = '') => {
      clearTimers();
      busy = false;
      box.innerHTML = `
        <button class="si-x" type="button" aria-label="Close">×</button>
        <h2 id="si-title">${title}</h2>
        ${lead ? `<p>${lead}</p>` : ''}
        <form novalidate>
          ${fields}
          <p class="si-err" role="alert" hidden></p>
          <button class="si-go" type="submit">${button}</button>
        </form>
        ${extra}`;
      q('.si-x').onclick = () => finish(null);
      box.querySelectorAll<HTMLButtonElement>('.si-eye').forEach((b) => b.onclick = () => {
        const i = b.previousElementSibling as HTMLInputElement;
        const show = i.type === 'password';
        i.type = show ? 'text' : 'password';
        b.textContent = show ? 'Hide' : 'Show';
        b.setAttribute('aria-pressed', String(show));
        b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
      const focus = box.querySelector<HTMLInputElement>('[data-focus]');
      if (focus) setTimeout(() => focus.focus(), 50);
      const btn = q<HTMLButtonElement>('.si-go');
      // An old error goes away as soon as the nurse starts fixing it.
      q('form').addEventListener('input', () => { if (!busy) showErr(''); });
      q<HTMLFormElement>('form').onsubmit = async (e) => {
        e.preventDefault();
        if (busy) return;
        showErr('');
        busy = true;
        btn.disabled = true;
        btn.textContent = 'One moment…';
        try { await go(); } catch (err) {
          busy = false;
          if (!btn.isConnected) return;
          btn.disabled = false;
          btn.textContent = button;
          showErr(err instanceof Error && err.message.startsWith('!') ? err.message.slice(1) : explain(err));
        }
      };
    };
    /** A mistake the nurse can fix without asking the server. */
    const fix = (msg: string) => new Error('!' + msg);
    const checkEmail = (email: string) => { if (!looksLikeEmail(email)) throw fix('Type your full email address, like name@example.com.'); };

    const done = (t: AuthResult) => {
      busy = true;
      box.innerHTML = '<div class="si-done" aria-hidden="true">✅</div><h2 id="si-title" style="text-align:center;margin-right:0">You\'re in!</h2>';
      setTimeout(() => finish(t), 700);
    };

    /** Wires "Send a new code" with a short wait, and the spam hint. */
    const resendLink = (send: () => Promise<unknown>) => {
      const b = q<HTMLButtonElement>('[data-resend]');
      let wait = RESEND_WAIT;
      const tick = () => {
        b.disabled = wait > 0;
        b.textContent = wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code';
        if (wait-- > 0) timers.push(window.setTimeout(tick, 1000));
      };
      tick();
      timers.push(window.setTimeout(() => { const s = box.querySelector<HTMLElement>('.si-spam'); if (s) s.hidden = false; }, 30000));
      b.onclick = async () => {
        if (busy) return;
        b.disabled = true;
        try { await send(); showErr(''); wait = RESEND_WAIT; } catch (err) { showErr(explain(err)); wait = 0; }
        tick();
      };
    };
    const codeExtras = (back: string) => `
      <p class="si-spam" hidden>Can't find it? Check your spam or junk folder. The email comes from no-reply@verificationemail.com.</p>
      <div class="si-links">
        <button class="si-link" type="button" data-resend disabled></button>
        <button class="si-link" type="button" data-back>${back}</button>
      </div>`;

    const signIn = (email = '') => {
      step('Sign in', 'Welcome back! Your progress follows you to every device.',
        emailField(email, !email) + passwordField('Password', false, !!email), 'Sign in', async () => {
          const e = val('email'), p = val('password');
          checkEmail(e);
          if (!p) throw fix('Type your password.');
          try { done(await signInPassword(e, p)); } catch (err) {
            const code = err instanceof CognitoError ? err.code : '';
            // Created an account but never typed the code: send a fresh one.
            if (code === 'UserNotConfirmedException') { await resendSignUpCode(e); confirm(e, p); return; }
            if (code === 'PasswordResetRequiredException') { forgot(e, 'Please choose a new password first.'); return; }
            throw err;
          }
        },
        `<div class="si-links"><button class="si-link" type="button" data-forgot>Forgot password?</button></div>
         <div class="si-alt">New here? <button class="si-link" type="button" data-new>Create an account</button></div>`);
      q('[data-forgot]').onclick = () => { if (!busy) forgot(val('email')); };
      q('[data-new]').onclick = () => { if (!busy) signUpStep(val('email')); };
    };

    const signUpStep = (email = '') => {
      step('Create your account', 'Free. It keeps your progress safe and lets you play co-op shifts with friends.',
        emailField(email, true) + passwordField('Choose a password', true), 'Create account', async () => {
          const e = val('email'), p = val('password');
          checkEmail(e);
          if (!passwordOk(p)) throw fix(PASSWORD_RULE);
          await signUp(e, p);
          confirm(e, p);
        },
        '<div class="si-alt">Already have an account? <button class="si-link" type="button" data-old>Sign in</button></div>');
      q('[data-old]').onclick = () => { if (!busy) signIn(val('email')); };
    };

    const confirm = (email: string, password: string) => {
      step('Check your email', `We sent a 6-digit code to <b>${esc(normalEmail(email))}</b>. Type it here to finish.`,
        codeField, 'Finish', async () => {
          const c = val('code');
          if (c.replace(/\D/g, '').length !== 6) throw fix('Type the 6-digit code from the email.');
          await confirmSignUp(email, c);
          done(await signInPassword(email, password));
        }, codeExtras('Use a different email'));
      resendLink(() => resendSignUpCode(email));
      q('[data-back]').onclick = () => { if (!busy) signUpStep(email); };
      autoSubmit();
    };

    const forgot = (email = '', note = '') => {
      step('Reset your password', note || 'Type your email and we’ll send you a code to choose a new password.',
        emailField(email, true), 'Email me a code', async () => {
          const e = val('email');
          checkEmail(e);
          await forgotPassword(e);
          reset(e);
        },
        '<div class="si-alt"><button class="si-link" type="button" data-old>Back to sign in</button></div>');
      q('[data-old]').onclick = () => { if (!busy) signIn(val('email')); };
    };

    const reset = (email: string) => {
      step('Check your email', `If there’s an account for <b>${esc(normalEmail(email))}</b>, we sent it a 6-digit code.`,
        codeField + passwordField('New password', true), 'Save and sign in', async () => {
          const c = val('code'), p = val('password');
          if (c.replace(/\D/g, '').length !== 6) throw fix('Type the 6-digit code from the email.');
          if (!passwordOk(p)) throw fix(PASSWORD_RULE);
          await resetPassword(email, c, p);
          done(await signInPassword(email, p));
        }, codeExtras('Back to sign in'));
      resendLink(() => forgotPassword(email));
      q('[data-back]').onclick = () => { if (!busy) signIn(email); };
    };

    /** On the sign-up code step, a full code (typed, pasted or autofilled) submits by itself. */
    const autoSubmit = () => {
      const i = q<HTMLInputElement>('[name="code"]');
      i.addEventListener('input', () => {
        i.value = i.value.replace(/\D/g, '').slice(0, 6);
        if (i.value.length === 6) q<HTMLFormElement>('form').requestSubmit();
      });
    };

    signIn();
  });
}
