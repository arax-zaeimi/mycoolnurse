// Every statement of the handbook with its proof, in one list: for the tests and for
// scripts/check-handbook.ts. The app doesn't load this.
import { CONDITIONS } from './index';
import { MED_CLASSES, labelOf } from './meds';

export interface Proven { where: string; text: string; quote: string; /** A key of SOURCES, or "fda:<drug>". */ src: string }

export const ALL_FACTS: Proven[] = [
  ...CONDITIONS.flatMap((c) => [
    ...c.what, ...c.flow.map(([, ...f]) => f), ...c.signs.map(([, ...f]) => f), ...c.urgent, ...c.care.watch, ...c.care.act, ...c.care.teach,
    ...c.tests.map(([, ...f]) => f), ...c.meds.map((m) => m.why), ...(c.medsNote ? [c.medsNote] : []), c.example.why,
  ].map(([text, quote, src]) => ({ where: c.id, text, quote, src: src || c.src[0] }))),
  ...MED_CLASSES.flatMap((k) => [...(k.what ? [k.what] : []), ...k.check].map((f) => ({ where: k.id, text: f[0], quote: f[1], src: `fda:${labelOf(k, f)}` }))),
];
