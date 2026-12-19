// Rhythm strips, drawn by the app on standard ECG paper (25 mm/s, 10 mm/mV): six seconds of a
// rhythm as a schematic. Each wave is a smooth bump placed in time, so intervals are exact.

const SECONDS = 6, MM_S = 25, MM_MV = 10, BASE = 25, H = 40;

type Wave = [at: number, mv: number, width: number]; // centre (s), height (mV), width (s)

const P = (r: number, pr = 0.16): Wave => [r - pr + 0.04, 0.15, 0.022];
const QRS = (r: number): Wave[] => [[r - 0.028, -0.1, 0.008], [r, 1.15, 0.011], [r + 0.03, -0.25, 0.01]];
const T = (r: number, mv = 0.3, width = 0.045): Wave => [r + 0.27, mv, width];
const WIDE = (r: number): Wave[] => [[r, 1.1, 0.04], [r + 0.11, -0.35, 0.04], [r + 0.3, -0.4, 0.06]];

/** R-wave times at a steady rate. */
const beats = (bpm: number) => Array.from({ length: Math.ceil((SECONDS * bpm) / 60) + 1 }, (_, i) => 0.35 + (i * 60) / bpm).filter((t) => t < SECONDS + 0.4);
// "Random" but the same every time, so a strip never changes between two looks.
const wobble = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

interface Strip { waves: Wave[]; base?: (t: number) => number }

export const RHYTHMS: Record<string, { name: string; rate: number; draw: (bpm: number) => Strip }> = {
  sinus: { name: 'Normal sinus rhythm', rate: 75, draw: (b) => ({ waves: beats(b).flatMap((r) => [P(r), ...QRS(r), T(r)]) }) },
  sinus_brady: { name: 'Sinus bradycardia', rate: 45, draw: (b) => ({ waves: beats(b).flatMap((r) => [P(r), ...QRS(r), T(r)]) }) },
  sinus_tachy: { name: 'Sinus tachycardia', rate: 120, draw: (b) => ({ waves: beats(b).flatMap((r) => [P(r, 0.13), ...QRS(r), [r + 0.2, 0.25, 0.035] as Wave]) }) },
  afib: {
    name: 'Atrial fibrillation', rate: 100, draw: (b) => {
      const rs: number[] = [];
      for (let t = 0.3, i = 0; t < SECONDS + 0.3; i++) { rs.push(t); t += (60 / b) * (0.65 + wobble(i + 1) * 0.75); }
      return { waves: rs.flatMap((r) => [...QRS(r), [r + 0.24, 0.16, 0.04] as Wave]), base: (t) => 0.045 * Math.sin(t * 41) + 0.035 * Math.sin(t * 57 + 1) + 0.025 * Math.sin(t * 33 + 2) };
    },
  },
  aflutter: { name: 'Atrial flutter', rate: 75, draw: (b) => ({ waves: beats(b).flatMap((r) => QRS(r)), base: (t) => { const x = ((t - 0.35) * b * 4) / 60; return 0.28 * (0.5 - (x - Math.floor(x))); } }) },
  svt: { name: 'Supraventricular tachycardia', rate: 180, draw: (b) => ({ waves: beats(b).flatMap((r) => [...QRS(r), [r + 0.16, 0.2, 0.03] as Wave]) }) },
  vt: { name: 'Ventricular tachycardia', rate: 170, draw: (b) => ({ waves: [], base: (t) => { const x = Math.sin((t * b * 2 * Math.PI) / 60); return 0.95 * x + 0.22 * Math.sin((t * b * 4 * Math.PI) / 60 + 0.9); } }) },
  vf: { name: 'Ventricular fibrillation', rate: 0, draw: () => ({ waves: [], base: (t) => (0.42 + 0.2 * Math.sin(t * 1.9)) * (Math.sin(t * 27 + 2 * Math.sin(t * 3.1)) + 0.55 * Math.sin(t * 41 + 1.5 * Math.sin(t * 5.3)) + 0.3 * Math.sin(t * 17)) * 0.75 }) },
  torsades: { name: 'Torsades de pointes', rate: 220, draw: (b) => ({ waves: [], base: (t) => 1.15 * Math.sin((t * Math.PI) / 1.7) * Math.sin((t * b * 2 * Math.PI) / 60) }) },
  asystole: { name: 'Asystole', rate: 0, draw: () => ({ waves: [], base: (t) => 0.025 * Math.sin(t * 2.1) + 0.012 * Math.sin(t * 7) }) },
  av1: { name: 'First-degree AV block', rate: 70, draw: (b) => ({ waves: beats(b).flatMap((r) => [P(r, 0.32), ...QRS(r), T(r)]) }) },
  mobitz1: {
    name: 'Second-degree AV block, Mobitz I (Wenckebach)', rate: 80, draw: (b) => ({
      waves: Array.from({ length: 9 }, (_, i) => 0.2 + (i * 60) / b).flatMap((p, i) => { const k = i % 4, r = p + [0.18, 0.28, 0.36, 0][k]; return [[p + 0.04, 0.15, 0.022] as Wave, ...(k < 3 ? [...QRS(r), T(r)] : [])]; }),
    }),
  },
  mobitz2: {
    name: 'Second-degree AV block, Mobitz II', rate: 80, draw: (b) => ({
      waves: Array.from({ length: 9 }, (_, i) => 0.2 + (i * 60) / b).flatMap((p, i) => { const r = p + 0.18; return [[p + 0.04, 0.15, 0.022] as Wave, ...(i % 3 < 2 ? [...QRS(r), T(r)] : [])]; }),
    }),
  },
  av3: { name: 'Third-degree (complete) AV block', rate: 36, draw: (b) => ({ waves: [...beats(86).map((t): Wave => [t - 0.2, 0.15, 0.022]), ...beats(b).flatMap((r) => WIDE(r + 0.25))] }) },
  pvc: {
    name: 'Sinus rhythm with a premature ventricular complex (PVC)', rate: 75, draw: (b) => ({
      waves: beats(b).flatMap((r, i) => (i % 4 === 2 ? WIDE(r - 0.25) : [P(r), ...QRS(r), T(r)])),
    }),
  },
  st_elevation: { name: 'ST elevation', rate: 80, draw: (b) => ({ waves: beats(b).flatMap((r) => [P(r), ...QRS(r).slice(0, 2), [r + 0.07, 0.3, 0.035] as Wave, [r + 0.14, 0.34, 0.05] as Wave, [r + 0.25, 0.45, 0.055] as Wave]) }) },
  peaked_t: { name: 'Peaked T waves', rate: 75, draw: (b) => ({ waves: beats(b).flatMap((r) => [P(r), ...QRS(r), [r + 0.26, 0.95, 0.032] as Wave]) }) },
};

export function ecgPath(id: string, bpm?: number): string {
  const r = RHYTHMS[id];
  const { waves, base } = r.draw(bpm || r.rate);
  const pts: string[] = [];
  for (let t = 0; t <= SECONDS; t += 0.006) {
    let mv = base ? base(t) : 0;
    for (const [at, h, w] of waves) { const d = (t - at) / w; if (d > -4 && d < 4) mv += h * Math.exp(-d * d / 2); }
    pts.push(`${(t * MM_S).toFixed(2)} ${(BASE - mv * MM_MV).toFixed(2)}`);
  }
  return 'M' + pts.join('L');
}

/** The strip with its paper. `bpm`: the patient's own rate; without it, a typical one. */
export function ecgHTML(id: string, bpm?: number): string {
  const r = RHYTHMS[id];
  if (!r) return '';
  const w = SECONDS * MM_S, u = `ecg-${id}`;
  return `<figure class="ecg"><div class="ecg-x"><svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Schematic rhythm strip: ${r.name}">
    <defs><pattern id="${u}-s" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" class="g1"/></pattern>
      <pattern id="${u}-b" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#${u}-s)"/><path d="M5 0H0V5" class="g5"/></pattern></defs>
    <rect width="${w}" height="${H}" class="paper"/><rect width="${w}" height="${H}" fill="url(#${u}-b)"/>
    <path d="${ecgPath(id, bpm)}" class="trace"/></svg></div>
    <figcaption><b>${r.name}</b> Schematic drawing by the app, 6 seconds at 25 mm/s: 1 small square is 0.04 s, 1 large square 0.2 s. Not a patient's recording.</figcaption></figure>`;
}

// What a chart entry may call each rhythm.
const NAMES: [string, RegExp][] = [
  ['torsades', /torsade/], ['vf', /\bventricular fib|\bvf\b|\bv-?fib/], ['vt', /\bventricular tachy|\bvt\b|\bv-?tach/], ['asystole', /asystol/],
  ['av3', /(third|3rd).degree|complete (heart|av) block/], ['mobitz2', /mobitz (ii|2)\b/], ['mobitz1', /mobitz (i|1)\b|wenckebach/], ['av1', /(first|1st).degree/],
  ['afib', /\batrial fib|\baf\b|\ba-?fib/], ['aflutter', /atrial flutter|\ba-?flutter/], ['svt', /supraventricular|\bp?svt\b/],
  ['st_elevation', /st.(segment )?elevation|stemi/], ['peaked_t', /(peaked|tented) t/], ['pvc', /\bpvcs?\b|premature ventricular/],
  ['sinus_tachy', /sinus tachy/], ['sinus_brady', /sinus brady/], ['sinus', /sinus rhythm|\bnsr\b/],
];
const AV_BLOCK = /(third|3rd|second|2nd|first|1st).degree( \(complete\))?( av| heart)? block|complete (heart|av) block|mobitz \w+ block/g;
const UNSURE = /\b(no|not|without|versus|vs|or|possible|probable|suspected|resolved|converted|previous|previously|history|former|paced|pacing|now|then|alternating|runs?|block|bundle|prolonged|depression|inversion)\b|\?|→/;
/**
 * The rhythm a chart entry names, or null. A strip may never show something else than the
 * case says, so anything uncertain (two rhythms, a negation, another finding) gets no drawing.
 */
export function rhythmIn(text: string): string | null {
  const t = text.toLowerCase();
  if (UNSURE.test(t.replace(AV_BLOCK, ''))) return null;
  const hits = NAMES.filter(([, re]) => re.test(t)).map(([id]) => id);
  if (hits.length === 1) return hits[0];
  // Normal sinus rhythm with one added finding is one picture.
  return hits.length === 2 && hits[1] === 'sinus' && ['pvc', 'st_elevation', 'peaked_t', 'av1'].includes(hits[0]) ? hits[0] : null;
}

/** The strip for a stage's data: what its ECG entry names, at the patient's own heart rate where it can be drawn. */
export function stageStrip(data: { kind?: string; label: string; value: string }[], vitals: { label: string; value: string }[]): string {
  const e = data.find((d) => d.kind === 'ecg');
  const id = e && rhythmIn(e.value);
  if (!id) return '';
  const hr = Number(vitals.find((v) => /^(hr|heart rate|pulse)\b/i.test(v.label))?.value.match(/\d+/)?.[0]);
  const ok: Record<string, [number, number]> = { sinus: [50, 100], sinus_brady: [25, 60], sinus_tachy: [100, 150], afib: [50, 180], svt: [140, 230], vt: [120, 240], st_elevation: [50, 120], peaked_t: [50, 110], pvc: [50, 100], av1: [45, 95] };
  const r = ok[id];
  return ecgHTML(id, r && hr >= r[0] && hr <= r[1] ? hr : undefined);
}
