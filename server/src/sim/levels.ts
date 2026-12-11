// How hard a case is, and how that changes with the nurse's answers.
//
// The five tiers follow Benner's novice-to-expert stages. The server, not the AI, decides
// the level: it is computed from how well and how fast the nurse answered, then handed to
// the AI with a description of what that tier means. So the same answers always move the
// level the same way, whichever model writes the cases.

export interface Tier { n: number; name: string; brief: string }

export const TIERS: Tier[] = [
  { n: 1, name: 'Novice', brief:
    'One body system, a textbook presentation, and one clear priority. Values are clearly abnormal. Single-best-answer questions with plausible but distinguishable options. Basic dose calculation (tablets, mL from mg/mL).' },
  { n: 2, name: 'Advanced beginner', brief:
    'Two interacting problems (for example a cardiac patient who is also hypokalemic). Some normal values mixed in as distractors. Select-all-that-apply and prioritisation questions. Calculations with weight-based doses and IV rates in mL/h.' },
  { n: 3, name: 'Competent', brief:
    'Multi-system illness with an atypical or evolving presentation. Requires interpreting trends, an ABG, a 12-lead or rhythm strip description, or a lab panel together. High-alert drugs with titration orders and hold parameters. Infusion calculations in mcg/kg/min or units/h. The best answer depends on reading the whole picture.' },
  { n: 4, name: 'Proficient', brief:
    'Competing priorities across several problems; early, subtle deterioration hidden in trends (rising lactate with a normal BP, a narrowing pulse pressure, a quietly rising creatinine). An order that is unsafe, ambiguous or contradicts another order or a label warning, which the nurse must catch and escalate. Drug-drug and drug-disease interactions. Scope of practice, consent, capacity or ethical tension. Several drips running at once.' },
  { n: 5, name: 'Expert', brief:
    'Rapid, multi-organ deterioration in a complex patient (for example septic shock with AKI on CRRT, ARDS on the ventilator, mixed acid-base disorders, or a post-op patient with a rare complication). Look-alike syndromes that must be told apart (serotonin syndrome vs NMS, HIT vs DIC, euglycemic DKA). Conflicting data, equipment or ventilator alarms to troubleshoot, team and resource constraints, and handover or escalation under pressure (SBAR). Every option is something a reasonable nurse might do; only one is the best next action.' },
];

export const clampLevel = (x: number) => Math.min(5, Math.max(1, Math.round(x * 100) / 100));
export const tierOf = (level: number): Tier => TIERS[Math.min(4, Math.max(0, Math.round(clampLevel(level)) - 1))];

/** How long a question should take, from the AI's estimate, kept in a sane range. */
export const expectedSeconds = (x: unknown) => Math.min(240, Math.max(20, Number(x) || 60));

export type Pace = 'fast' | 'steady' | 'slow';
export function paceOf(seconds: number, expected: number): Pace {
  if (seconds <= expected * 0.6) return 'fast';
  if (seconds > expected * 1.5) return 'slow';
  return 'steady';
}

/**
 * The new level after one answer. score runs from 0 to 1 (partial credit for
 * select-all-that-apply and ordering questions).
 * Right and fast moves up most: that nurse needs harder cases.
 */
export function adapt(level: number, score: number, pace: Pace): number {
  let d: number;
  if (score >= 0.99) d = pace === 'fast' ? 0.5 : pace === 'slow' ? 0.15 : 0.3;
  else if (score >= 0.6) d = pace === 'fast' ? 0.1 : 0;
  else d = score < 0.3 ? -0.5 : -0.25;
  return clampLevel(level + d);
}

export interface Answered { score: number; pace: Pace }
export type Trend = 'escalate' | 'hold' | 'ease';

/** What the next stage of the case should do, from the last answers. */
export function trendOf(history: Answered[]): Trend {
  const last = history.slice(-2);
  if (!last.length) return 'hold';
  if (last[last.length - 1].score < 0.5) return 'ease';
  if (last.length === 2 && last.every((a) => a.score >= 0.99 && a.pace !== 'slow')) return 'escalate';
  if (last[last.length - 1].score >= 0.99 && last[last.length - 1].pace === 'fast') return 'escalate';
  return 'hold';
}

export const TREND_TEXT: Record<Trend, string> = {
  escalate: 'The nurse is answering correctly and quickly. Make the case harder now: add a complication, a competing priority, a subtle cue that changes the picture, an unsafe or conflicting order to catch, or a second problem. The next question should be noticeably harder than the last.',
  hold: 'Keep the difficulty where it is and let the case evolve naturally from the nurse\'s last action.',
  ease: 'The nurse got the last question wrong. Show the realistic consequence of that choice in the patient (without killing the patient), make the next cues clearer, and do not pile on new problems this step.',
};

/** Points for one answer: more for harder tiers and for speed. */
export function pointsFor(score: number, level: number, pace: Pace): number {
  const base = 100 * score * (0.6 + 0.2 * Math.round(level));
  return Math.round(base * (pace === 'fast' ? 1.3 : pace === 'slow' ? 0.85 : 1));
}
