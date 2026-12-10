// AI provider keys. In AWS they live in SSM Parameter Store as encrypted SecureStrings,
// read with the Lambda's own IAM role; they are never sent to the app or the dashboard.
// Locally they come from environment variables.
import { SSMClient, GetParametersCommand } from '@aws-sdk/client-ssm';
import type { Keys } from './ai/types.js';

let cache: { at: number; keys: Keys } | null = null;
const PLACEHOLDER = 'unset';
const CACHE_MS = 5 * 60_000;

export async function getKeys(): Promise<Keys> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.keys;
  let keys: Keys;
  const prefix = process.env.KEY_PARAM_PREFIX;
  if (prefix) {
    const r = await new SSMClient({}).send(new GetParametersCommand({ Names: [`${prefix}/anthropic_api_key`, `${prefix}/openai_api_key`], WithDecryption: true }));
    const val = (n: string) => r.Parameters?.find((p) => p.Name === `${prefix}/${n}`)?.Value;
    keys = { anthropic: val('anthropic_api_key'), openai: val('openai_api_key') };
  } else {
    keys = { anthropic: process.env.ANTHROPIC_API_KEY, openai: process.env.OPENAI_API_KEY };
  }
  for (const k of Object.keys(keys) as (keyof Keys)[]) if (!keys[k] || keys[k] === PLACEHOLDER) delete keys[k];
  cache = { at: Date.now(), keys };
  return keys;
}

/** Which providers have a key, without revealing the keys. */
export async function keyStatus() {
  const k = await getKeys();
  return { anthropic: !!k.anthropic, openai: !!k.openai };
}
