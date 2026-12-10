// A pretend engine for local development and tests: answers instantly, for free, by
// quoting the first document. Only the local server uses it (MOCK_LLM=1).
import type { AnswerFn } from './engine.js';
import { sourcesOf } from './prompt.js';

export const mockAnswer: AnswerFn = async (_keys, e, docs) => {
  const quote = docs[0].text.split(/(?<=\.)\s/).find((x) => x.length > 40)?.slice(0, 200) || docs[0].text.slice(0, 120);
  return {
    parts: [{ text: `[test answer from ${e.model}] ${quote}`, cites: [0] }],
    sources: sourcesOf(docs, { 0: [quote] }),
    usage: { input: 1200, output: 90 },
    provider: e.provider, model: e.model, ms: 300,
  };
};
