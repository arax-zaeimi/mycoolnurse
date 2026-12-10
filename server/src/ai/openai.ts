// OpenAI: the model returns structured JSON with a quote for each part. A quote is kept
// only if it really appears in that source, so a made-up quote is never shown.
import OpenAI from 'openai';
import type { Doc } from '../sources.js';
import type { EngineChoice, Reply } from './types.js';
import { SYSTEM, AI_TIMEOUT_MS, sourcesOf, refusedReply } from './prompt.js';

const client = (key: string) => new OpenAI({ apiKey: key, timeout: AI_TIMEOUT_MS, maxRetries: 1 });

const SCHEMA = {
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
};

interface Parsed { refused: boolean; parts: { text: string; citations: { source: number; quote: string }[] }[] }

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const sourceBlock = (d: Doc, k: number) => `<source number="${k + 1}" title="${d.title.replace(/"/g, "'")}" url="${d.url}">\n${d.text}\n</source>`;

export async function askOpenAI(key: string, e: EngineChoice, docs: Doc[], q: string): Promise<Reply> {
  const res = await client(key).responses.create({
    model: e.model,
    instructions: SYSTEM + '\n\nCite every factual part with the source number and an exact quote copied from that source.',
    input: `${docs.map(sourceBlock).join('\n\n')}\n\nQuestion: ${q}`,
    max_output_tokens: e.maxTokens,
    ...(e.effort !== 'default' ? { reasoning: { effort: e.effort } } : {}),
    text: { format: { type: 'json_schema', name: 'nova_answer', strict: true, schema: SCHEMA } },
  });
  const usage = { input: res.usage?.input_tokens || 0, output: res.usage?.output_tokens || 0 };
  const truncated = res.status === 'incomplete';

  let data: Parsed;
  try { data = JSON.parse(res.output_text); } catch {
    const text = truncated ? 'The answer was cut off. Try a narrower question.' : 'Nova could not form an answer. Try again.';
    return { parts: [{ text, cites: [] }], sources: sourcesOf(docs, {}), truncated, usage };
  }
  if (data.refused) return refusedReply(usage);

  const quotes: Record<number, string[]> = {};
  const parts = data.parts.map((p, i) => {
    const cites = new Set<number>();
    for (const c of p.citations) {
      const k = c.source - 1;
      const real = k >= 0 && k < docs.length && c.quote.trim() && squash(docs[k].text).includes(squash(c.quote));
      if (!real) continue;
      cites.add(k);
      (quotes[k] ||= []).push(c.quote.trim().slice(0, 300));
    }
    // Parts arrive as separate sentences: join them the way Claude's text reads.
    const text = i && !/^\s/.test(p.text) && !p.text.startsWith('- ') ? ' ' + p.text : p.text;
    return { text, cites: [...cites] };
  });
  return { parts, sources: sourcesOf(docs, quotes), truncated, usage };
}

export async function openaiModels(key: string): Promise<string[]> {
  const ids: string[] = [];
  for await (const m of client(key).models.list()) ids.push(m.id);
  return ids;
}
