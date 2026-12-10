import type { DeptId } from './meds';

export type Prop = 'vent' | 'cart' | 'dialysis' | 'iv' | 'calm';

export interface Dept {
  id: DeptId;
  name: string;
  full: string;
  emoji: string;
  color: string;
  dark: string;
  floor: string;
  tag: string;
  diff: number;
  prop: Prop;
  caseTime: number;
}

export const DEPTS: Dept[] = [
  { id: 'icu', name: 'ICU', full: 'Intensive Care Unit', emoji: '🫁', color: '#4cc9ff', dark: '#1d6fd1', floor: '#cfe3ff',
    tag: 'Vents, drips & big saves', diff: 3, prop: 'vent', caseTime: 34 },
  { id: 'ccu', name: 'CCU', full: 'Cardiac Care Unit', emoji: '🫀', color: '#ff5d8f', dark: '#c9306a', floor: '#ffdce7',
    tag: 'Rhythms gone wild', diff: 3, prop: 'cart', caseTime: 32 },
  { id: 'hd', name: 'Hemodialysis', full: 'Dialysis Unit', emoji: '💧', color: '#8f7bff', dark: '#5a43e0', floor: '#e4dfff',
    tag: 'Filters, fluids & phosphorus', diff: 2, prop: 'dialysis', caseTime: 38 },
  { id: 'er', name: 'ER', full: 'Emergency Room', emoji: '🚑', color: '#ffb020', dark: '#d97a00', floor: '#ffeccc',
    tag: 'Pure beautiful chaos', diff: 4, prop: 'iv', caseTime: 29 },
  { id: 'mh', name: 'Mental Health', full: 'Inpatient Mental Health Unit', emoji: '🧠', color: '#2ec4b6', dark: '#13807a', floor: '#d7f5ef',
    tag: 'Calm voices, steady minds', diff: 2, prop: 'calm', caseTime: 36 },
];

export const DEPT: Record<string, Dept> = Object.fromEntries(DEPTS.map((d) => [d.id, d]));

/** Short labels for every unit the app mentions: the playable ones and the Drug Library's extra filters. */
export const UNIT_LABEL: Record<string, string> = {
  icu: 'ICU', ccu: 'CCU', hd: 'HD', er: 'ER', mh: 'MH', ms: 'Med-Surg', ob: 'L&D', onc: 'Onc',
};

export const COMING_SOON = [
  { name: 'Pediatrics', emoji: '🧸' },
  { name: 'Labor & Delivery', emoji: '👶' },
  { name: 'Med-Surg', emoji: '🩹' },
  { name: 'Operating Room', emoji: '😷' },
];
