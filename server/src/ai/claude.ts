// Claude: the documents go in as document blocks with citations switched on, so every
// quote in the answer is one Claude's API matched to the source text.
import Anthropic from '@anthropic-ai/sdk';
import type { Doc } from '../sources.js';
import type { EngineChoice, Reply } from './types.js';
import { SYSTEM, AI_TIMEOUT_MS, sourcesOf, refusedReply } from './prompt.js';

const client = (key: string) => new Anthropic({ apiKey: key, timeout: AI_TIMEOUT_MS, maxRetries: 1 });

export async function askClaude(key: string, e: EngineChoice, docs: Doc[], q: string): Promise<Reply> {
  const msg = await client(key).messages.create({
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
          // The same pages come up again and again, so cache them.
          ...(k === docs.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
        })),
        { type: 'text' as const, text: q },
      ],
    }],
  });
  const u = msg.usage;
  const usage = { input: u.input_tokens + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), output: u.output_tokens };
  if (msg.stop_reason === 'refusal') return refusedReply(usage);

  const parts: Reply['parts'] = [];
  const quotes: Record<number, string[]> = {};
  for (const block of msg.content) {
    if (block.type !== 'text') continue;
    const cites = new Set<number>();
    for (const c of block.citations || []) {
      if (!('document_index' in c)) continue;
      cites.add(c.document_index);
      (quotes[c.document_index] ||= []).push(c.cited_text.trim().slice(0, 300));
    }
    parts.push({ text: block.text, cites: [...cites] });
  }
  return { parts, sources: sourcesOf(docs, quotes), truncated: msg.stop_reason === 'max_tokens', usage };
}

export async function claudeModels(key: string): Promise<string[]> {
  const ids: string[] = [];
  for await (const m of client(key).models.list({ limit: 100 })) ids.push(m.id);
  return ids;
}
