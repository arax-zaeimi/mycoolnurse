// The AI engine behind Nova: Claude or OpenAI behind one function, so the admin can switch
// between them, or run several side by side to compare. Both answer only from the official
// documents passed in, and both return the exact lines they relied on.
import type { Doc } from '../sources.js';
import { AiError, type Answer, type EngineChoice, type Keys, type Provider } from './types.js';
import { askClaude, claudeModels } from './claude.js';
import { askOpenAI, openaiModels } from './openai.js';

export type AnswerFn = (keys: Keys, e: EngineChoice, docs: Doc[], q: string) => Promise<Answer>;

function keyFor(keys: Keys, provider: Provider): string {
  const key = keys[provider];
  if (!key) throw new AiError('no_key', `No API key for ${provider}`);
  return key;
}

/** Turns a provider's error into one the app and dashboard can explain. */
function explain(e: unknown, provider: Provider): AiError {
  if (e instanceof AiError) return e;
  const status = (e as { status?: number }).status;
  const message = (e as Error)?.message?.slice(0, 300) || 'unknown error';
  if (status === 401 || status === 403) return new AiError('key_rejected', `${provider} rejected the API key: ${message}`);
  return new AiError('failed', message);
}

export const answer: AnswerFn = async (keys, e, docs, q) => {
  const t0 = Date.now();
  try {
    const key = keyFor(keys, e.provider);
    const reply = e.provider === 'anthropic' ? await askClaude(key, e, docs, q) : await askOpenAI(key, e, docs, q);
    return { ...reply, provider: e.provider, model: e.model, ms: Date.now() - t0 };
  } catch (err) {
    throw explain(err, e.provider);
  }
};

/** The models each provider offers this key, for the admin's model picker. */
export async function listModels(keys: Keys, provider: Provider): Promise<string[]> {
  if (!keys[provider]) return [];
  try {
    const key = keyFor(keys, provider);
    const ids = provider === 'anthropic' ? await claudeModels(key) : await openaiModels(key);
    return ids.sort();
  } catch (err) {
    throw explain(err, provider);
  }
}
