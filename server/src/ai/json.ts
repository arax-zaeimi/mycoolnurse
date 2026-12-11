// Structured JSON from either provider: the clinical simulation asks for a whole case stage
// at a time (narrative, vitals, labs, a question and its answer key) and needs it in one
// fixed shape. Both providers are held to the same JSON schema.
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { AiError, type EngineChoice, type Keys } from './types.js';
import { AI_TIMEOUT_MS } from './prompt.js';

/** One block of official text the model may quote. It is cached between calls of the same case. */
export interface JsonDoc { title: string; url: string; text: string }

export interface JsonAsk {
  /** A name for the shape, e.g. "sim_stage" (OpenAI needs one). */
  name: string;
  schema: Record<string, unknown>;
  system: string;
  /** Official documents, numbered from 1 in the order given. */
  docs: JsonDoc[];
  /** The case so far and what to write next. */
  prompt: string;
  /** How long to wait for the reply. Background jobs can wait minutes; a web request can't. */
  timeoutMs?: number;
}

export interface JsonResult { data: unknown; usage: { input: number; output: number }; provider: string; model: string; ms: number }
export type JsonFn = (keys: Keys, e: EngineChoice, ask: JsonAsk) => Promise<JsonResult>;

export const docBlock = (d: JsonDoc, k: number) => `<source number="${k + 1}" title="${d.title.replace(/"/g, "'")}" url="${d.url}">\n${d.text}\n</source>`;

function explain(e: unknown, provider: string): AiError {
  if (e instanceof AiError) return e;
  const status = (e as { status?: number }).status;
  const message = (e as Error)?.message?.slice(0, 300) || 'unknown error';
  if (status === 401 || status === 403) return new AiError('key_rejected', `${provider} rejected the API key: ${message}`);
  return new AiError('failed', message);
}

async function claudeJson(key: string, e: EngineChoice, a: JsonAsk) {
  // No retries: a retry after a long wait would outlive the request or the job.
  const client = new Anthropic({ apiKey: key, timeout: a.timeoutMs ?? AI_TIMEOUT_MS, maxRetries: 0 });
  const docs = a.docs.length ? a.docs.map(docBlock).join('\n\n') : '(no official documents for this case)';
  const msg = await client.messages.create({
    model: e.model,
    max_tokens: e.maxTokens,
    system: a.system,
    output_config: {
      format: { type: 'json_schema', schema: a.schema },
      ...(e.effort !== 'default' ? { effort: e.effort } : {}),
    },
    messages: [{
      role: 'user',
      content: [
        // The same documents come back on every step of a case: cache them.
        { type: 'text', text: `Official documents for this case:\n\n${docs}`, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: a.prompt },
      ],
    }],
  });
  const u = msg.usage;
  const usage = { input: u.input_tokens + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), output: u.output_tokens };
  if (msg.stop_reason === 'refusal') throw new AiError('failed', 'the model declined this request');
  if (msg.stop_reason === 'max_tokens') throw new AiError('failed', 'the reply was cut off (raise the simulation token limit)');
  const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  return { data: JSON.parse(text) as unknown, usage };
}

async function openaiJson(key: string, e: EngineChoice, a: JsonAsk) {
  const client = new OpenAI({ apiKey: key, timeout: a.timeoutMs ?? AI_TIMEOUT_MS, maxRetries: 0 });
  const res = await client.responses.create({
    model: e.model,
    instructions: a.system,
    input: `Official documents for this case:\n\n${a.docs.map(docBlock).join('\n\n') || '(none)'}\n\n${a.prompt}`,
    max_output_tokens: e.maxTokens,
    ...(e.effort !== 'default' ? { reasoning: { effort: e.effort } } : {}),
    text: { format: { type: 'json_schema', name: a.name, strict: true, schema: a.schema } },
  });
  const usage = { input: res.usage?.input_tokens || 0, output: res.usage?.output_tokens || 0 };
  if (res.status === 'incomplete') throw new AiError('failed', 'the reply was cut off (raise the simulation token limit)');
  return { data: JSON.parse(res.output_text) as unknown, usage };
}

export const completeJson: JsonFn = async (keys, e, a) => {
  const t0 = Date.now();
  try {
    const key = keys[e.provider];
    if (!key) throw new AiError('no_key', `No API key for ${e.provider}`);
    const r = e.provider === 'anthropic' ? await claudeJson(key, e, a) : await openaiJson(key, e, a);
    return { ...r, provider: e.provider, model: e.model, ms: Date.now() - t0 };
  } catch (err) {
    if (err instanceof SyntaxError) throw new AiError('failed', 'the model returned malformed JSON');
    throw explain(err, e.provider);
  }
};
