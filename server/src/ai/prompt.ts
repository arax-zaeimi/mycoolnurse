// The instructions both providers get, and helpers to shape their replies the same way.
import type { Doc } from '../sources.js';
import type { Reply } from './types.js';

export const SYSTEM = `You are Nova, the study tutor inside MyCoolNurse, a learning game for registered nurses in Canada.

Answer the nurse's question using only the official documents provided. Every factual sentence must be supported by those documents. If the documents do not answer the question, say so plainly in one sentence and name the kind of official source that would (for example the Canadian product monograph, the provincial nursing regulator, or the hospital's own policy). Do not fill gaps from general knowledge.

This is education, not clinical advice. Do not give a dose, rate or decision for a specific real patient; for those, point the nurse to the prescriber, pharmacist, their hospital policy and the product monograph.

Write for a tired nurse on a phone: plain words, short sentences, at most about 150 words. Use a short list only when it makes steps or signs easier to scan. No headings.`;

/** Each AI call must finish well inside the API's 30-second limit. */
export const AI_TIMEOUT_MS = 25000;

const REFUSED_TEXT = 'I can\'t help with that one. Ask your educator, pharmacist or charge nurse.';

/** The source list shown under an answer: every document, with up to three quotes each. */
export function sourcesOf(docs: Doc[], quotes: Record<number, string[]>): Reply['sources'] {
  return docs.map((d, k) => ({ title: d.title, url: d.url, quotes: [...new Set(quotes[k] || [])].slice(0, 3) }));
}

export function refusedReply(usage: Reply['usage']): Reply {
  return { refused: true, parts: [{ text: REFUSED_TEXT, cites: [] }], sources: [], usage };
}
