// Email + password sign-in straight against Cognito's API, so nurses never leave the game.
//
//   Sign in:        InitiateAuth (USER_PASSWORD_AUTH)
//   Create account: SignUp, then ConfirmSignUp with the 6-digit code Cognito emails, then sign in
//   Forgot:         ForgotPassword emails a code, ConfirmForgotPassword sets the new password
// The emails come from Cognito's own sender, so no email service has to be set up.

export interface AuthResult { access: string; id: string; refresh?: string; exp: number }

export class CognitoError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

let target = { region: '', clientId: '' };
export const useCognito = (region: string, clientId: string) => { target = { region, clientId }; };

async function call<T>(action: string, body: Record<string, unknown>): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`https://cognito-idp.${target.region}.amazonaws.com/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': `AWSCognitoIdentityProviderService.${action}` },
      body: JSON.stringify({ ClientId: target.clientId, ...body }),
    });
  } catch { throw new CognitoError(navigator.onLine ? 'network' : 'offline', 'No connection'); }
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  if (!r.ok) throw new CognitoError(String(j.__type || 'http_' + r.status).split('#').pop()!, String(j.message || ''));
  return j as T;
}

interface AuthResponse {
  AuthenticationResult?: { AccessToken: string; IdToken: string; RefreshToken?: string; ExpiresIn: number };
  ChallengeName?: string;
}
const tokens = (a: NonNullable<AuthResponse['AuthenticationResult']>, refresh?: string): AuthResult =>
  ({ access: a.AccessToken, id: a.IdToken, refresh: a.RefreshToken || refresh, exp: Date.now() + (a.ExpiresIn - 60) * 1000 });

export const normalEmail = (s: string) => s.trim().toLowerCase();
export const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
/** Mirrors the pool's password policy (infra/stack/auth.tf), so most mistakes are caught before a round trip. */
export const PASSWORD_RULE = 'At least 8 characters, with a number.';
export const passwordOk = (p: string) => p.length >= 8 && /\d/.test(p);

export async function signInPassword(email: string, password: string): Promise<AuthResult> {
  const r = await call<AuthResponse>('InitiateAuth', { AuthFlow: 'USER_PASSWORD_AUTH', AuthParameters: { USERNAME: normalEmail(email), PASSWORD: password } });
  if (r.AuthenticationResult) return tokens(r.AuthenticationResult);
  // A password set by an admin must be changed first: send them through "Forgot password".
  throw new CognitoError(r.ChallengeName === 'NEW_PASSWORD_REQUIRED' ? 'PasswordResetRequiredException' : 'unexpected', r.ChallengeName || '');
}

/** Creates the account; Cognito emails a 6-digit code to confirm it. */
export const signUp = (email: string, password: string) =>
  call('SignUp', { Username: normalEmail(email), Password: password, UserAttributes: [{ Name: 'email', Value: normalEmail(email) }] });
export const confirmSignUp = (email: string, code: string) =>
  call('ConfirmSignUp', { Username: normalEmail(email), ConfirmationCode: code.replace(/\D/g, '') });
export const resendSignUpCode = (email: string) => call('ResendConfirmationCode', { Username: normalEmail(email) });

export const forgotPassword = (email: string) => call('ForgotPassword', { Username: normalEmail(email) });
export const resetPassword = (email: string, code: string, password: string) =>
  call('ConfirmForgotPassword', { Username: normalEmail(email), ConfirmationCode: code.replace(/\D/g, ''), Password: password });

export async function refresh(refreshToken: string): Promise<AuthResult | null> {
  try {
    const r = await call<AuthResponse>('InitiateAuth', { AuthFlow: 'REFRESH_TOKEN_AUTH', AuthParameters: { REFRESH_TOKEN: refreshToken } });
    return r.AuthenticationResult ? tokens(r.AuthenticationResult, refreshToken) : null;
  } catch (e) {
    // Offline is not a sign-out: keep the tokens and try again later.
    if (e instanceof CognitoError && (e.code === 'network' || e.code === 'offline')) throw e;
    return null;
  }
}

/** Ends the session on the server too, so a copied refresh token stops working. */
export const revoke = (refreshToken: string) => call('RevokeToken', { Token: refreshToken }).catch(() => {});

/** A message for the nurse, in plain words. */
export function explain(e: unknown): string {
  const code = e instanceof CognitoError ? e.code : '';
  const msg = e instanceof CognitoError ? e.message : '';
  switch (code) {
    case 'NotAuthorizedException':
      return /disabled/i.test(msg) ? 'This account is switched off. Contact us if you think that’s a mistake.' : 'Wrong email or password.';
    case 'UsernameExistsException': return 'There’s already an account with this email. Sign in instead.';
    case 'InvalidPasswordException': return `That password is too simple. ${PASSWORD_RULE}`;
    case 'CodeMismatchException': return "That code doesn't match. Check the newest email and try again.";
    case 'ExpiredCodeException': return 'That code has expired. Tap “Send a new code”.';
    case 'LimitExceededException':
      return /email/i.test(msg) ? 'We can’t send more emails today. Please try again tomorrow.' : 'Too many tries. Wait a few minutes, then try again.';
    case 'TooManyRequestsException': case 'TooManyFailedAttemptsException': return 'Too many tries. Wait a few minutes, then try again.';
    case 'CodeDeliveryFailureException': return "We couldn't send an email to that address. Check it for typos.";
    case 'InvalidParameterException': return 'That email address doesn’t look right.';
    case 'UserNotFoundException': return 'Wrong email or password.';
    case 'offline': return "You're offline. Connect to the internet and try again.";
    case 'network': return "Couldn't reach the sign-in server. Try again in a moment.";
    default: return 'Something went wrong. Try again in a moment.';
  }
}
