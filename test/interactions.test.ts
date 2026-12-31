import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mentions, type LevelRule } from '../src/library/ix-text.mjs';

const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../public/library/${f}`, import.meta.url), 'utf8'));
const LEVELS: LevelRule[] = read('rules.json').levels;
const level = (text: string, term: string) => mentions(text, term, LEVELS)?.level;
const saved = (drug: string, other: string) => read(`drugs/${drug}.json`).interactions.find((i: { with: string }) => i.with === other)?.level;

test('a warning about the next heading’s drug is not borrowed', () => {
  const label = 'On the basis of limited data, no dosage adjustment is recommended for patients on phenytoin. 7.2 Apomorphine The concomitant use of apomorphine with ondansetron is contraindicated.';
  assert.equal(level(label, 'phenytoin'), 'mention');
  assert.equal(level(label, 'apomorphine'), 'contraindicated');
});

test('"no dose adjustment" is not a warning', () => {
  assert.equal(level('Dose adjustment is not recommended when given with amitriptyline or erythromycin.', 'amitriptyline'), 'mention');
  assert.equal(level('Repeated doses did not affect the exposure or plasma concentrations of valproate.', 'valproate'), 'mention');
});

test('the instruction in the next sentence still counts', () => {
  const label = 'Digitalis and verapamil slow atrioventricular conduction in these patients. Avoid this combination where possible.';
  assert.equal(level(label, 'verapamil'), 'avoid');
});

test('a list of examples takes the instruction written before it', () => {
  const label = 'Intervention: The tablets are contraindicated in patients taking MAOIs. Examples phenelzine, tranylcypromine and isocarboxazid.';
  assert.equal(level(label, 'phenelzine'), 'contraindicated');
});

test('the worst sentence that names a drug decides, not the first', () => {
  const label = 'Lithium was given to some patients in the study. 7.3 Lithium Avoid concomitant use with lithium.';
  assert.equal(level(label, 'lithium'), 'avoid');
});

test('a timing rule is not a contraindication', () => {
  assert.equal(level('Antacids may bind it: do not administer such compounds within 2 hours of lisinopril.', 'lisinopril'), 'monitor');
});

test('saved pairs carry the level their label gives them', () => {
  assert.equal(saved('ondansetron', 'phenytoin'), 'monitor');
  assert.equal(saved('ramipril', 'lithium'), 'monitor');
  assert.equal(saved('sacubitril-valsartan', 'lisinopril'), 'contraindicated');
  assert.equal(saved('paroxetine', 'phenelzine'), 'contraindicated');
  assert.equal(saved('omeprazole', 'amoxicillin'), 'monitor');
  assert.equal(saved('morphine', 'fentanyl'), 'monitor', 'a warning about partial agonists is not about two full ones');
});
