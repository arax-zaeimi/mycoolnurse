// The rules of a Ward Round: the realistic, walk-around mode seen through the nurse's eyes.
// Pure logic, no DOM and no 3D, so it can be tested on its own (test/round.test.ts).
//
// Clinical content rule: nothing here invents a clinical fact. Patient values come only from the
// case (src/data/meds.ts); a monitor shows "--" for anything the case doesn't give. The safety
// steps the round scores are taken from official sources, listed in SAFETY_SOURCES.
import { CASES, PATIENTS, type Case, type DeptId, type Patient, type Vital } from '../data/meds';

/** Values a bedside monitor displays. Everything else in a case goes on the chart. */
export const MONITOR_KEYS = ['HR', 'BP', 'MAP', 'SpO₂', 'RR', 'Temp'] as const;
export type MonitorKey = (typeof MONITOR_KEYS)[number];

export interface SplitVitals {
  /** Monitor values from the case; a key is missing when the case doesn't give it. */
  monitor: Partial<Record<MonitorKey, { v: string; bad: boolean }>>;
  /** Everything else (labs, scores, notes): read on the chart at the foot of the bed. */
  chart: Vital[];
}

export function splitVitals(c: Case): SplitVitals {
  const out: SplitVitals = { monitor: {}, chart: [] };
  for (const v of c.vitals) {
    if ((MONITOR_KEYS as readonly string[]).includes(v.k)) out.monitor[v.k as MonitorKey] = { v: v.v, bad: !!v.bad };
    else out.chart.push(v);
  }
  return out;
}

/** The heart rate to pace the drawn ECG trace, when the case gives one. */
export function heartRate(c: Case): number | null {
  const hr = c.vitals.find((v) => v.k === 'HR');
  const n = hr ? parseInt(hr.v, 10) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** A made-up medical record number for the game: it only has to differ between patients. */
export function mrnFor(name: string, bed: number) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 900000;
  return String(100000 + ((h + bed * 7919) % 900000)).padStart(7, '0');
}

export interface Steps {
  monitor: boolean; // looked at the monitor
  chart: boolean; // read the chart
  handsIn: boolean; // hand hygiene before touching the patient
  band: boolean; // checked the wristband against the med label
  given: boolean;
  handsOut: boolean; // hand hygiene after touching the patient or their surroundings
}

export interface Bay {
  bed: number;
  c: Case;
  p: Patient;
  mrn: string;
  steps: Steps;
  /** The med given, if any, and whether it was the right one. */
  gave?: string;
  ok?: boolean;
  /** Hands cleaned since stepping into the bay. */
  clean: boolean;
  /** Touched the patient since the last hand hygiene (one contact can be several touches). */
  touched: boolean;
  notes: string[];
}

export const BAYS = 4;

/** Pick a case per bed for a unit: different meds and different patients in each bay. */
export function buildRound(dept: DeptId, rand: () => number = Math.random, beds = BAYS): Bay[] {
  const pool = CASES.filter((c) => c.dept === dept);
  const order = pool.map((c) => ({ c, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.c);
  const usedMeds = new Set<string>();
  const cases: Case[] = [];
  for (const c of order) {
    if (cases.length >= beds) break;
    if (usedMeds.has(c.med)) continue;
    usedMeds.add(c.med);
    cases.push(c);
  }
  const people = PATIENTS.map((p) => ({ p, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.p);
  return cases.map((c, i) => ({
    bed: i,
    c,
    p: people[i],
    mrn: mrnFor(people[i].name, i),
    steps: { monitor: false, chart: false, handsIn: false, band: false, given: false, handsOut: false },
    clean: false,
    touched: false,
    notes: [],
  }));
}

/** The three meds offered in the dispensing cabinet for a bay: the right one and two from the unit. */
export function medOptions(b: Bay, unitMeds: string[], rand: () => number = Math.random): string[] {
  const others = unitMeds.filter((id) => id !== b.c.med && !(b.c.notWith ?? []).includes(id));
  const shuffled = <T>(a: T[]) => a.map((x) => ({ x, k: rand() })).sort((p, q) => p.k - q.k).map((o) => o.x);
  return shuffled([b.c.med, ...shuffled(others).slice(0, 2)]);
}

// ── Events. Each returns what the player should be told, if anything. ──

export const POINTS = { right: 100, handsIn: 30, handsOut: 20, band: 30, monitor: 10, chart: 10, safety: 50 };

/** Stepped into the bay. Hands cleaned at its entrance just before still count. */
export function enterBay(b: Bay) {
  b.touched = false;
}

/** Cleaned hands at this bay's dispenser. Hands are no longer clean for any other bay. */
export function handHygiene(b: Bay, all: Bay[] = []) {
  for (const o of all) if (o !== b) o.clean = false;
  if (b.touched || b.steps.given) b.steps.handsOut = true;
  else b.steps.handsIn = true;
  b.clean = true;
  b.touched = false;
}

/**
 * Touching the patient (wristband, giving a med). The first touch of a contact needs clean hands;
 * later touches in the same contact don't. Returns a safety note when hands weren't cleaned first.
 */
export function touch(b: Bay, all: Bay[] = []): string | null {
  for (const o of all) if (o !== b) o.clean = false; // these hands have now touched a patient
  if (b.touched) return null;
  b.touched = true;
  if (b.clean) return null;
  b.steps.handsIn = false;
  if (b.notes.includes(NOTE.handsIn)) return null;
  b.notes.push(NOTE.handsIn);
  return NOTE.handsIn;
}

/** Scanned the wristband with a med in hand. True when it matches the label. */
export function checkBand(b: Bay, labelMrn: string): { match: boolean; note: string | null } {
  const note = touch(b);
  const match = labelMrn === b.mrn;
  if (match) b.steps.band = true;
  return { match, note };
}

export interface GiveResult { ok: boolean; notes: string[] }

/** Gave the med in hand to this bay's patient. */
export function give(b: Bay, medId: string, labelMrn: string): GiveResult {
  const notes: string[] = [];
  const t = touch(b);
  if (t) notes.push(t);
  if (!b.steps.band) { notes.push(NOTE.band); b.notes.push(NOTE.band); }
  if (labelMrn !== b.mrn) { notes.push(NOTE.wrongClient); b.notes.push(NOTE.wrongClient); }
  const ok = medId === b.c.med && labelMrn === b.mrn;
  b.steps.given = true;
  b.gave = medId;
  b.ok = ok;
  return { ok, notes };
}

/** Left the bay. Returns a note when the patient was touched and hands weren't cleaned after. */
export function leaveBay(b: Bay): string | null {
  const missed = b.touched;
  b.clean = false;
  b.touched = false;
  if (!missed || b.notes.includes(NOTE.handsOut)) return null;
  b.notes.push(NOTE.handsOut);
  return NOTE.handsOut;
}

export function bayPoints(b: Bay): number {
  let p = 0;
  if (b.ok) p += POINTS.right;
  if (b.steps.handsIn) p += POINTS.handsIn;
  if (b.steps.handsOut) p += POINTS.handsOut;
  if (b.steps.band) p += POINTS.band;
  if (b.steps.monitor) p += POINTS.monitor;
  if (b.steps.chart) p += POINTS.chart;
  return p;
}

/** Stars: 1 for finishing, +1 when every med was right, +1 when no safety step was missed. */
export function roundStars(bays: Bay[]): number {
  if (!bays.every((b) => b.steps.given)) return 0;
  const allRight = bays.every((b) => b.ok);
  const clean = bays.every((b) => b.notes.length === 0 && b.steps.handsIn && b.steps.band);
  return 1 + (allRight ? 1 : 0) + (allRight && clean ? 1 : 0);
}

export const NOTE = {
  handsIn: 'Hands weren\'t cleaned immediately before touching the patient.',
  handsOut: 'Hands weren\'t cleaned after touching the patient or their surroundings.',
  band: 'The wristband wasn\'t checked against the med label before giving it (right client).',
  wrongClient: 'This med was labelled for another patient.',
};

/** Where each safety step comes from. */
export const SAFETY_SOURCES = [
  {
    step: 'Hand hygiene immediately before touching a patient, and after touching a patient or their surroundings',
    title: 'CDC: Clinical Safety: Hand Hygiene for Healthcare Workers',
    url: 'https://www.cdc.gov/clean-hands/hcp/clinical-safety/index.html',
  },
  {
    step: 'The rights of medication administration, including the right client',
    title: 'CRNS: Medication Management Guideline (Nov 2026)',
    url: 'https://www.crns.ca/wp-content/uploads/2026/02/Medication-Management-Guideline.pdf',
  },
];
