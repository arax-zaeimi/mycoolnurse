// A pretend engine for local development and tests: answers instantly, for free, by
// quoting the first document. Only the local server uses it (MOCK_LLM=1).
import type { AnswerFn } from './engine.js';
import type { JsonFn, JsonDoc } from './json.js';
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

/**
 * A pretend illustrated guide that uses every kind of block. It quotes the documents it is
 * given, like the real one must, so the server's checks run for real.
 */
function mockLesson(docs: JsonDoc[]) {
  const doc = docs[0], body = doc.text.split('Pictures on this page')[0];
  const lines = body.split(/(?<=\.)\s+|\n/).map((x) => x.trim()).filter((x) => x.length > 40 && x.length < 300);
  const plain = lines.filter((x) => !/\d/.test(x)), numbered = lines.filter((x) => /\d/.test(x));
  const pictures = [...doc.text.matchAll(/^\[([\w.-]+)\]/gm)].map((m) => m[1]);
  let used = 0, shown = 0;
  const row = (over: Record<string, unknown> = {}) => {
    const quote = plain[used++ % plain.length];
    return { label: quote.split(' ').slice(0, 3).join(' '), text: quote, cells: [] as string[], low: 0, high: 0, picture: '', source: 1, quote, ...over };
  };
  const block = (kind: string, heading: string, rows: unknown[], over: Record<string, unknown> = {}) => ({ kind, heading, rows, columns: [], unit: '', rhythm: 'none', pictures: [], calc: null, ...over });
  const bars = numbered.slice(0, 4).map((quote) => { const n = Number(quote.match(/\d+(\.\d+)?/)![0]); return { ...row(), label: 'Value', text: '', quote, low: n, high: n }; });
  return {
    title: `[test guide] ${doc.title.split(' (')[0]}`, summary: { text: plain[0], source: 1, quote: plain[0] },
    blocks: [
      block('steps', 'Step by step', Array.from({ length: 5 }, () => row({ picture: pictures[shown++] || '' }))),
      block('flow', 'How it works', [row(), row(), row(), row()]),
      ...(bars.length ? [block('chart', 'Numbers to know', bars, { unit: 'units' })] : []),
      block('table', 'Side by side', [row({ cells: ['One', 'Two'] }), row({ cells: ['Three', 'Four'] })], { columns: ['What', 'Sign', 'Action'] }),
      block('ecg', 'On the monitor', [row()], { rhythm: 'afib' }),
      block('photos', 'The equipment', [], { pictures: pictures.slice(shown, shown + 4) }),
      block('points', 'Remember', [row(), row({ text: 'This sentence is made up and must be dropped.', quote: 'nobody ever wrote this in a document' })]),
    ],
    quiz: [{ q: 'Which one is in the source?', options: [plain[1], 'Something else', 'None of these'], correct: 0, why: plain[1], source: 1, quote: plain[1] }],
    missing: '[test] The device manual of your own pump.',
  };
}

/** A pretend Med Squad card. It quotes the label like the real one must, plus one claim nobody wrote, which the server must drop. */
function mockMed(docs: JsonDoc[]) {
  const lines = docs[0].text.split(/(?<=\.)\s+|\n/).map((x) => x.trim()).filter((x) => x.length > 40 && x.length < 300 && !/\d/.test(x));
  const claim = (i: number, over: Record<string, unknown> = {}) => ({ text: lines[i], source: 1, quote: lines[i], ...over });
  const word = lines[5].split(/[^A-Za-z]+/).find((w) => w.length >= 5) || 'drug';
  return {
    cls: { text: 'Test class', source: 1, quote: lines[0] }, units: ['icu', 'moon'], shape: 'bag', emoji: '🧪', color1: '#336699', color2: 'blue',
    nickname: 'The Tester', catchphrase: 'Test me!', hook: 'TEST it twice.',
    power: claim(1), watch: [claim(2), claim(3), claim(4, { text: 'This sentence is made up and must be dropped.', quote: 'nobody ever wrote this on a label' })],
    sidekick: null,
    quiz: { question: 'What do you do first?', right: 'Read the label', wrong: 'Guess', source: 1, quote: lines[6] },
    conflicts: [{ with: word, level: 'caution', why: 'Needs care.', source: 1, quote: lines[5] }],
    diagram: { title: 'How it works', steps: [{ label: 'First', text: lines[7], source: 1, quote: lines[7] }, { label: 'Then', text: lines[8], source: 1, quote: lines[8] }] },
  };
}

/** Pretend structured replies for the clinical simulation: a short three-question case. */
export const mockJson: JsonFn = async (_keys, e, a) => {
  const base = { usage: { input: 3000, output: 600 }, provider: e.provider, model: e.model, ms: 200 };
  if (a.name === 'learn_route') return { ...base, data: { drugs: [], pages: ['chest-tube-drainage-systems', 'not-a-page'], web: ['sepsis', 'not-a-page'], topics: [] } };
  if (a.name === 'lesson') return { ...base, usage: { input: 40000, output: 6000 }, data: mockLesson(a.docs) };
  if (a.name === 'learn_check') return { ...base, data: { unsupported: [] } };
  if (a.name === 'med_card') return { ...base, usage: { input: 30000, output: 2500 }, data: mockMed(a.docs) };
  if (a.name === 'med_check') return { ...base, data: { unsupported: [] } };
  if (a.name === 'sim_plan') {
    return { ...base, data: {
      title: 'Quiet on the monitor', setting: 'ICU bed 4, night shift, 0300',
      patient: { name: 'Test Patient', age: 68, sex: /must be a man/.test(a.prompt) ? 'male' : 'female', weight_kg: 72, allergies: 'None known', code_status: 'Full code', background: 'Day 2 after a bowel resection, admitted to ICU for septic shock.' },
      handover: 'S: on norepinephrine. B: bowel resection. A: MAP 66. R: wean as tolerated.', hidden_course: 'Evolving septic shock.',
      drugs: ['norepinephrine'], procedures: ['intravenous-medications-by-direct-iv-route'], stages_planned: 3,
    } };
  }
  if (a.name === 'sim_shift') {
    const start = /start of the shift/.test(a.prompt);
    return { ...base, data: {
      huddle: start ? '[test huddle] Quiet so far. Emergency has one waiting for us.' : '[test huddle] That settled down. Catch up on your charting.',
      phases: [
        { minutes: 2, mood: 'steady', note: 'Bed 1 is coming up from Emergency.', admit: true, twist: 'none', twist_bed: 1 },
        { minutes: 3, mood: 'busy', note: 'Emergency is boarding; a second admission may come.', admit: true, twist: 'device_alarm', twist_bed: 1 },
        { minutes: 3, mood: 'chaotic', note: 'Everything at once.', admit: false, twist: 'deterioration', twist_bed: 2 },
        { minutes: 4, mood: 'quiet', note: 'A breather.', admit: false, twist: 'none', twist_bed: 1 },
      ],
    } };
  }
  if (a.name === 'chat_moderation') {
    const bad = /\[mock-block\]|i hate (all|every)/i.test(a.prompt);
    return { ...base, usage: { input: 400, output: 30 }, data: bad ? { allow: false, category: 'hate', severity: 2, reason: '[test] hateful' } : { allow: true, category: 'ok', severity: 0, reason: '' } };
  }
  if (a.name === 'sim_grade') return { ...base, data: { score: 0.8, feedback: '[test grade] Mostly complete.', missed: ['Lactate trend'] } };
  const n = (a.prompt.match(/^Stage \d+ /gm) || []).length;
  const end = /This is the end of the case/.test(a.prompt);
  const quote = a.docs[0]?.text.split(/(?<=\.)\s/).find((x) => x.length > 40)?.slice(0, 120) || '';
  return { ...base, data: {
    time: `03${String(15 + n * 10).padStart(2, '0')}`, narrative: `[test stage ${n + 1}] ${/Something unexpected happens/.test(a.prompt) ? '[twist] ' : ''}MAP drifts down; the patient is cool and mottled.`,
    patient_says: n === 0 ? 'I feel cold, and a bit dizzy when I lift my head.' : 'Everything feels far away…',
    status: { stability: 60 - n * 5, trend: 'worse' },
    vitals: [
      { label: 'HR', value: '118 bpm', flag: 'high' }, { label: 'BP', value: '86/48 mmHg', flag: 'low' }, { label: 'MAP', value: '58 mmHg', flag: 'critical' },
      { label: 'SpO2', value: '93% on 4 L NC', flag: 'low' }, { label: 'RR', value: '26 /min', flag: 'high' }, { label: 'Temp', value: '38.6 °C', flag: 'high' },
      { label: 'CVP', value: '4 mmHg', flag: 'low' }, { label: 'Urine output', value: '15 mL/h over 2 h', flag: 'low' },
    ],
    data: [
      { kind: 'ecg', label: 'Rhythm', value: 'Sinus tachycardia', flag: 'info' },
      { kind: 'device', label: 'Norepinephrine infusion', value: '0.12 mcg/kg/min (8.6 mL/h)', flag: 'info' },
      { kind: 'lab', label: 'Lactate', value: '4.2 mmol/L', flag: 'high' },
    ],
    question: end ? null : {
      type: 'single', prompt: 'What do you do first?', ncjmm: 'Take action',
      options: [{ text: 'Titrate the vasopressor to the ordered MAP', why: 'Right: the order has a MAP target.' }, { text: 'Recheck in an hour', why: 'Wrong: MAP is below target now.' }, { text: 'Stop the infusion', why: 'Wrong.' }, { text: 'Call the family', why: 'Not first.' }],
      correct: [0], calc: null, rubric: '', teaching: 'Act on the titration order before calling.',
      how: [{ label: 'MAP 58', text: 'The pressure is below the ordered target.' }, { label: 'Low flow', text: 'Organs get too little blood: urine output falls and lactate rises.' }, { label: 'Titrate', text: 'The order lets the nurse raise the vasopressor now.' }, { label: 'Reassess', text: 'Check the MAP again in minutes, then call.' }],
      pictures: [...(a.docs.find((d) => /Pictures on this page/.test(d.text))?.text.matchAll(/^\[([\w.-]+)\]/gm) || [])].slice(0, 2).map((m) => m[1]),
      evidence: quote ? [{ source: 1, quote }] : [], expected_seconds: 45,
    },
    debrief: end ? { outcome: 'Stabilised.', summary: '[test debrief] Septic shock managed.', strengths: ['Fast titration'], gaps: [], pearls: ['Trend lactate.'], evidence: [] } : null,
  } };
};
