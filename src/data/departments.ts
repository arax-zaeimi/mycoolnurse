import type { DeptId } from './meds';

export type Prop = 'vent' | 'cart' | 'dialysis' | 'iv' | 'calm';

/** A unit you can work a shift on. Its cases are written live by the AI (server/src/sim/catalog.ts has the same ids). */
export interface Dept {
  id: DeptId;
  name: string;
  full: string;
  emoji: string;
  color: string;
  dark: string;
  floor: string;
  tag: string;
  prop: Prop;
}

export const DEPTS: Dept[] = [
  { id: 'icu', name: 'ICU', full: 'Intensive Care Unit', emoji: '🫁', color: '#4cc9ff', dark: '#1d6fd1', floor: '#cfe3ff',
    tag: 'Vents, drips, CRRT and shock', prop: 'vent' },
  { id: 'ccu', name: 'CCU', full: 'Cardiac Care Unit', emoji: '🫀', color: '#ff5d8f', dark: '#c9306a', floor: '#ffdce7',
    tag: 'ACS, rhythms, pacing and failing pumps', prop: 'cart' },
  { id: 'er', name: 'ER', full: 'Emergency Department', emoji: '🚑', color: '#ffb020', dark: '#d97a00', floor: '#ffeccc',
    tag: 'Undifferentiated, unstable, all at once', prop: 'iv' },
  { id: 'hd', name: 'Hemodialysis', full: 'Dialysis Unit', emoji: '💧', color: '#8f7bff', dark: '#5a43e0', floor: '#e4dfff',
    tag: 'Access, fluid shifts and electrolytes', prop: 'dialysis' },
  { id: 'mh', name: 'Mental Health', full: 'Inpatient Mental Health Unit', emoji: '🧠', color: '#2ec4b6', dark: '#13807a', floor: '#d7f5ef',
    tag: 'Risk, capacity and psychotropics', prop: 'calm' },
  { id: 'ms', name: 'Med-Surg', full: 'Medical-Surgical Unit', emoji: '🩹', color: '#3ddc84', dark: '#1f9a57', floor: '#d9f7e6',
    tag: 'Six patients, one of them is crashing', prop: 'iv' },
  { id: 'ob', name: 'L&D', full: 'Labour & Delivery / Postpartum', emoji: '👶', color: '#ff9ecf', dark: '#d1488f', floor: '#ffe3f1',
    tag: 'Two patients in one: tracings and bleeds', prop: 'calm' },
  { id: 'peds', name: 'Pediatrics', full: 'Pediatric Unit', emoji: '🧸', color: '#ffd23f', dark: '#c99a00', floor: '#fff4cc',
    tag: 'mg/kg, small reserves, big families', prop: 'calm' },
  { id: 'periop', name: 'OR / PACU', full: 'Perioperative & PACU', emoji: '😷', color: '#5ad1e6', dark: '#2a8fa3', floor: '#d6f3f8',
    tag: 'Airways, emergence and rare emergencies', prop: 'cart' },
  { id: 'onc', name: 'Oncology', full: 'Oncology & Hematology', emoji: '🎗️', color: '#c39bff', dark: '#7d4fd1', floor: '#efe4ff',
    tag: 'Neutropenia, TLS and chemo safety', prop: 'iv' },
];

export const DEPT: Record<string, Dept> = Object.fromEntries(DEPTS.map((d) => [d.id, d]));

/** Short labels for every unit the app mentions. */
export const UNIT_LABEL: Record<string, string> = {
  icu: 'ICU', ccu: 'CCU', hd: 'HD', er: 'ER', mh: 'MH', ms: 'Med-Surg', ob: 'L&D', onc: 'Onc', peds: 'Peds', periop: 'OR',
};
