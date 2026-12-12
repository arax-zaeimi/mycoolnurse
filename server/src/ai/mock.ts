// A pretend engine for local development and tests: answers instantly, for free, by
// quoting the first document. Only the local server uses it (MOCK_LLM=1).
import type { AnswerFn } from './engine.js';
import type { JsonFn } from './json.js';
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

/** Pretend structured replies for the clinical simulation: a short three-question case. */
export const mockJson: JsonFn = async (_keys, e, a) => {
  const base = { usage: { input: 3000, output: 600 }, provider: e.provider, model: e.model, ms: 200 };
  if (a.name === 'sim_plan') {
    return { ...base, data: {
      title: 'Quiet on the monitor', setting: 'ICU bed 4, night shift, 0300',
      patient: { name: 'Test Patient', age: 68, sex: /must be a man/.test(a.prompt) ? 'male' : 'female', weight_kg: 72, allergies: 'None known', code_status: 'Full code', background: 'Day 2 after a bowel resection, admitted to ICU for septic shock.' },
      handover: 'S: on norepinephrine. B: bowel resection. A: MAP 66. R: wean as tolerated.', hidden_course: 'Evolving septic shock.',
      drugs: ['norepinephrine'], procedures: [], stages_planned: 3,
    } };
  }
  if (a.name === 'sim_grade') return { ...base, data: { score: 0.8, feedback: '[test grade] Mostly complete.', missed: ['Lactate trend'] } };
  const n = (a.prompt.match(/^Stage \d+ /gm) || []).length;
  const end = /This is the end of the case/.test(a.prompt);
  const quote = a.docs[0]?.text.split(/(?<=\.)\s/).find((x) => x.length > 40)?.slice(0, 120) || '';
  return { ...base, data: {
    time: `03${String(15 + n * 10).padStart(2, '0')}`, narrative: `[test stage ${n + 1}] MAP drifts down; the patient is cool and mottled.`,
    patient_says: n === 0 ? 'I feel cold, and a bit dizzy when I lift my head.' : 'Everything feels far away…',
    status: { stability: 60 - n * 5, trend: 'worse' },
    vitals: [{ label: 'MAP', value: '58 mmHg', flag: 'low' }, { label: 'HR', value: '118', flag: 'high' }],
    data: [{ kind: 'lab', label: 'Lactate', value: '4.2 mmol/L', flag: 'high' }],
    question: end ? null : {
      type: 'single', prompt: 'What do you do first?', ncjmm: 'Take action',
      options: [{ text: 'Titrate the vasopressor to the ordered MAP', why: 'Right: the order has a MAP target.' }, { text: 'Recheck in an hour', why: 'Wrong: MAP is below target now.' }, { text: 'Stop the infusion', why: 'Wrong.' }, { text: 'Call the family', why: 'Not first.' }],
      correct: [0], calc: null, rubric: '', teaching: 'Act on the titration order before calling.',
      evidence: quote ? [{ source: 1, quote }] : [], expected_seconds: 45,
    },
    debrief: end ? { outcome: 'Stabilised.', summary: '[test debrief] Septic shock managed.', strengths: ['Fast titration'], gaps: [], pearls: ['Trend lactate.'], evidence: [] } : null,
  } };
};
