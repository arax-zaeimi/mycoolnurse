// The AI engine behind Nova. Two providers behind one interface, so the admin can switch
// between Claude and OpenAI models, or run both side by side to compare them.
//
// Both answer only from the official documents passed in, and both return the exact
// lines they relied on. Claude does this with its built-in document citations. OpenAI
// returns structured JSON with quotes, and the server keeps only quotes that really
// appear in the source text, so a made-up quote is never shown.
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import type { Doc } from './sources.js';

export type Provider = 'anthropic' | 'openai';
/** 'default' leaves the model's own default (some OpenAI models take no reasoning effort). */
export type Effort = 'default' | 'low' | 'medium' | 'high';
export interface EngineChoice { provider: Provider; model: string; effort: Effort; maxTokens: number }
export interface Answer {
  parts: { text: string; cites: number[] }[];
  sources: { title: string; url: string; quotes: string[] }[];
  refused?: boolean; truncated?: boolean;
  usage: { input: number; output: number };
  provider: Provider; model: string; ms: number;
}
export type Keys = Partial<Record<Provider, string>>;

export const SYSTEM = `You are Nova, the study tutor inside MyCoolNurse, a learning game for registered nurses in Canada.

Answer the nurse's question using only the official documents provided. Every factual sentence must be supported by those documents. If the documents do not answer the question, say so plainly in one sentence and name the kind of official source that would (for example the Canadian product monograph, the provincial nursing regulator, or the hospital's own policy). Do not fill gaps from general knowledge.

This is education, not clinical advice. Do not give a dose, rate or decision for a specific real patient; for those, point the nurse to the prescriber, pharmacist, their hospital policy and the product monograph.

Write for a tired nurse on a phone: plain words, short sentences, at most about 150 words. Use a short list only when it makes steps or signs easier to scan. No headings.`;

const REFUSED_TEXT = 'I can\'t help with that one. Ask your educator, pharmacist or charge nurse.';

function sourcesOf(docs: Doc[], quotes: Record<number, string[]>) {
  return docs.map((d, k) => ({ title: d.title, url: d.url, quotes: [...new Set(quotes[k] || [])].slice(0, 3) }));
}

async function askClaude(key: string, e: EngineChoice, docs: Doc[], q: string): Promise<Omit<Answer, 'ms' | 'provider' | 'model'>> {
  const client = new Anthropic({ apiKey: key });
  const msg = await client.messages.create({
    model: e.model,
    max_tokens: e.maxTokens,
    ...(e.effort !== 'default' ? { output_config: { effort: e.effort } } : {}),
    system: SYSTEM,
    messages: [{
      role: 'user',
      content: [
        ...docs.map((d, k) => ({
          type: 'document' as const,
          source: { type: 'text' as const, media_type: 'text/plain' as const, data: d.text },
          title: d.title,
          context: `Official source ${k + 1}: ${d.url}`,
          citations: { enabled: true },
          ...(k === docs.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
        })),
        { type: 'text' as const, text: q },
      ],
    }],
  });
  const usage = { input: msg.usage.input_tokens + (msg.usage.cache_read_input_tokens || 0) + (msg.usage.cache_creation_input_tokens || 0), output: msg.usage.output_tokens };
  if (msg.stop_reason === 'refusal') return { refused: true, parts: [{ text: REFUSED_TEXT, cites: [] }], sources: [], usage };
  const parts: Answer['parts'] = [];
  const quotes: Record<number, string[]> = {};
  for (const b of msg.content) {
    if (b.type !== 'text') continue;
    const cites = new Set<number>();
    for (const c of b.citations || []) {
      if (!('document_index' in c)) continue;
      cites.add(c.document_index);
      (quotes[c.document_index] ||= []).push(c.cited_text.trim().slice(0, 300));
    }
    parts.push({ text: b.text, cites: [...cites] });
  }
  return { parts, sources: sourcesOf(docs, quotes), truncated: msg.stop_reason === 'max_tokens', usage };
}

const OPENAI_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['refused', 'parts'],
  properties: {
    refused: { type: 'boolean', description: 'true only if the question asks for something you must not help with' },
    parts: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['text', 'citations'],
        properties: {
          text: { type: 'string', description: 'One sentence or list item of the answer, in order. Include line breaks as needed.' },
          citations: {
            type: 'array',
            items: {
              type: 'object', additionalProperties: false, required: ['source', 'quote'],
              properties: {
                source: { type: 'integer', description: 'Number of the source document, starting at 1' },
                quote: { type: 'string', description: 'A short exact quote copied character for character from that document' },
              },
            },
          },
        },
      },
    },
  },
} as const;

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

async function askOpenAI(key: string, e: EngineChoice, docs: Doc[], q: string): Promise<Omit<Answer, 'ms' | 'provider' | 'model'>> {
  const client = new OpenAI({ apiKey: key });
  const docText = docs.map((d, k) => `<source number="${k + 1}" title="${d.title.replace(/"/g, "'")}" url="${d.url}">\n${d.text}\n</source>`).join('\n\n');
  const res = await client.responses.create({
    model: e.model,
    instructions: SYSTEM + '\n\nCite every factual part with the source number and an exact quote copied from that source.',
    input: `${docText}\n\nQuestion: ${q}`,
    max_output_tokens: e.maxTokens,
    ...(e.effort !== 'default' ? { reasoning: { effort: e.effort } } : {}),
    text: { format: { type: 'json_schema', name: 'nova_answer', strict: true, schema: OPENAI_SCHEMA as unknown as Record<string, unknown> } },
  });
  const usage = { input: res.usage?.input_tokens || 0, output: res.usage?.output_tokens || 0 };
  const truncated = res.status === 'incomplete';
  let data: { refused: boolean; parts: { text: string; citations: { source: number; quote: string }[] }[] };
  try { data = JSON.parse(res.output_text); } catch {
    return { parts: [{ text: truncated ? 'The answer was cut off. Try a narrower question.' : 'Nova could not form an answer. Try again.', cites: [] }], sources: sourcesOf(docs, {}), truncated, usage };
  }
  if (data.refused) return { refused: true, parts: [{ text: REFUSED_TEXT, cites: [] }], sources: [], usage };
  const quotes: Record<number, string[]> = {};
  const parts = data.parts.map((p) => {
    const cites = new Set<number>();
    for (const c of p.citations) {
      const k = c.source - 1;
      // Keep a quote only if it really is in that document.
      if (k < 0 || k >= docs.length || !c.quote.trim() || !squash(docs[k].text).includes(squash(c.quote))) continue;
      cites.add(k);
      (quotes[k] ||= []).push(c.quote.trim().slice(0, 300));
    }
    return { text: p.text, cites: [...cites] };
  });
  // Join list items and sentences the way Claude's text blocks read.
  const joined = parts.map((p, i) => ({ ...p, text: i && !/^\s/.test(p.text) && !p.text.startsWith('- ') ? ' ' + p.text : p.text }));
  return { parts: joined, sources: sourcesOf(docs, quotes), truncated, usage };
}

export async function answer(keys: Keys, e: EngineChoice, docs: Doc[], q: string): Promise<Answer> {
  // Local testing only (never in AWS): a canned answer quoting the first document.
  if (process.env.MOCK_LLM === '1' && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const quote = docs[0].text.split(/(?<=\.)\s/).find((x) => x.length > 40)?.slice(0, 200) || docs[0].text.slice(0, 120);
    return { parts: [{ text: `[test answer from ${e.model}] ${quote}`, cites: [0] }], sources: sourcesOf(docs, { 0: [quote] }), usage: { input: 1200, output: 90 }, provider: e.provider, model: e.model, ms: 300 };
  }
  const key = keys[e.provider];
  if (!key) throw Object.assign(new Error(`No API key for ${e.provider}`), { code: 'no_key' });
  const t0 = Date.now();
  const a = e.provider === 'anthropic' ? await askClaude(key, e, docs, q) : await askOpenAI(key, e, docs, q);
  return { ...a, provider: e.provider, model: e.model, ms: Date.now() - t0 };
}

/** The models each provider offers this key, for the admin's model picker. */
export async function listModels(keys: Keys, provider: Provider): Promise<string[]> {
  const key = keys[provider];
  if (!key) return [];
  const ids: string[] = [];
  if (provider === 'anthropic') {
    for await (const m of new Anthropic({ apiKey: key }).models.list({ limit: 100 })) ids.push(m.id);
  } else {
    for await (const m of new OpenAI({ apiKey: key }).models.list()) ids.push(m.id);
  }
  return ids.sort();
}
