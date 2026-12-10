// Who is calling. Signed-in nurses and admins send a Cognito access token; guests send nothing.
import { CognitoJwtVerifier } from 'aws-jwt-verify';

export interface Caller { sub: string; username: string; admin: boolean }

const inLambda = !!process.env.AWS_LAMBDA_FUNCTION_NAME;
let verifier: ReturnType<typeof CognitoJwtVerifier.create<{ userPoolId: string; tokenUse: 'access'; clientId: string }>> | null = null;

function getVerifier() {
  if (!verifier && process.env.USER_POOL_ID && process.env.USER_POOL_CLIENT_ID) {
    verifier = CognitoJwtVerifier.create({ userPoolId: process.env.USER_POOL_ID, tokenUse: 'access', clientId: process.env.USER_POOL_CLIENT_ID });
  }
  return verifier;
}

/** Returns the caller, null for a guest, or 'invalid' for a bad or expired token. */
export async function callerFrom(authHeader: string | undefined): Promise<Caller | null | 'invalid'> {
  if (!authHeader) return null;
  // Local development only: "Dev <sub>[:admin]" stands in for a Cognito token.
  if (!inLambda && process.env.DEV_AUTH === '1' && authHeader.startsWith('Dev ')) {
    const [sub, role] = authHeader.slice(4).split(':');
    return sub ? { sub, username: sub, admin: role === 'admin' } : 'invalid';
  }
  const token = authHeader.replace(/^Bearer\s+/i, '');
  const v = getVerifier();
  if (!v) return 'invalid';
  try {
    const p = await v.verify(token);
    const groups = (p['cognito:groups'] as string[] | undefined) || [];
    return { sub: p.sub, username: String(p.username || p.sub), admin: groups.includes('admin') };
  } catch { return 'invalid'; }
}
