// The handbook's rule: nothing without proof, and no link that leads nowhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONDITIONS, CONDITION, CLASS, CLASS_OF, MED_CATS, MED_CLASSES, SOURCES, drugsFor, usesOf } from '../src/data/handbook';
import { ALL_FACTS } from '../src/data/handbook/facts';
import { SYSTEMS, SYSTEM } from '../src/data/handbook/systems';
import { findClasses, findDiseases, findSkills } from '../src/data/handbook/find';
import { bodyHTML } from '../src/ui/body';
import { flat, numbersHold, quoted } from '../server/src/evidence';
import type { DrugData, LibIndex } from '../src/library/data';

const json = <T>(path: string) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8')) as T;
const DRUGS = json<LibIndex>('library/index.json').drugs.map((d) => d.id);
const ATLAS = json<{ pages: { id: string; figures: { id: string; caption: string }[] }[] }>('atlas/atlas.json').pages;
const none = (bad: unknown[]) => assert.deepEqual(bad, []);

test('every statement has a quote long enough to be proof', () => {
  assert.ok(ALL_FACTS.length > 1500);
  none(ALL_FACTS.filter((f) => !f.text.trim() || flat(f.quote).length < 12));
});

test('every number in a statement is in its quote', () => {
  none(ALL_FACTS.filter((f) => !numbersHold(f.text, f.quote)));
});

test('Canadian units: no mg/dL, °F or pounds', () => {
  none(ALL_FACTS.filter((f) => /mg\/dl|°\s?f\b|fahrenheit|\bpounds?\b|\blbs?\b/i.test(f.text)));
});

test('label quotes are in the label, word for word', () => {
  const labels = new Map<string, { title: string; url: string; text: string }>();
  const label = (id: string) => {
    if (!labels.has(id)) labels.set(id, { title: id, url: '', text: (json<DrugData>(`library/drugs/${id}.json`).us?.sections || []).map((s) => s.text).join('\n') });
    return labels.get(id);
  };
  none(ALL_FACTS.filter((f) => f.src.startsWith('fda:') && !quoted(label(f.src.slice(4)), f.quote)));
});

test('every source is an official page, and a disease lists all the ones it quotes', () => {
  const HOSTS = /^https:\/\/([\w-]+\.)*(nih\.gov|medlineplus\.gov|cdc\.gov|canada\.ca|heartandstroke\.ca|who\.int|thrombosiscanada\.ca|wtcs\.pressbooks\.pub)\//;
  none(Object.keys(SOURCES).filter((k) => !ALL_FACTS.some((f) => f.src === k)));
  none(Object.values(SOURCES).filter((s) => !HOSTS.test(s.url) || !s.title || !s.by));
  for (const c of CONDITIONS) {
    none(c.src.filter((k) => !SOURCES[k]));
    none(ALL_FACTS.filter((f) => f.where === c.id && CONDITION[f.where] && !f.src.startsWith('fda:') && !c.src.includes(f.src) && !CLASS[f.where]));
  }
});

test('every drug of the library is in exactly one class, and every class in a category', () => {
  assert.deepEqual(MED_CLASSES.flatMap((c) => c.drugs).sort(), [...DRUGS].sort());
  none(MED_CLASSES.filter((c) => !MED_CATS.some((k) => k.id === c.cat)));
  none(MED_CATS.filter((k) => !MED_CLASSES.some((c) => c.cat === k.id)));
  none(MED_CLASSES.filter((c) => !c.what && !c.note && !c.check.length));
  assert.equal(new Set(MED_CLASSES.map((c) => c.id)).size, MED_CLASSES.length);
});

test('every disease page is complete, and its links lead somewhere', () => {
  assert.equal(new Set(CONDITIONS.map((c) => c.id)).size, CONDITIONS.length);
  const figures = new Map(ATLAS.flatMap((p) => p.figures.map((f) => [f.id, f.caption])));
  for (const c of CONDITIONS) {
    assert.ok(SYSTEM[c.sys], c.id);
    for (const part of [c.what, c.flow, c.signs, c.urgent, c.care.watch, c.care.act, c.care.teach, c.tests]) assert.ok(part.length, c.id);
    assert.ok(c.meds.length || c.medsNote, c.id);
    none(c.meds.filter((m) => !CLASS[m.cls] || !drugsFor(m).length || drugsFor(m).some((d) => !CLASS[m.cls].drugs.includes(d))));
    none(c.skills.filter((s) => !ATLAS.some((p) => p.id === s)));
    if (c.picture) assert.ok(figures.has(c.picture) && !/QR code/i.test(figures.get(c.picture)!), `${c.id}: ${c.picture}`);
    assert.equal(new Set([c.example.right, ...c.example.wrong]).size, 3, c.id);
  }
  none(SYSTEMS.filter((s) => !CONDITIONS.some((c) => c.sys === s.id)));
});

test('a disease lists no drug that is only for something else', () => {
  // Cathflo clears a blocked catheter. It is never the treatment of a clot in a vessel.
  none(CONDITIONS.filter((c) => c.meds.some((m) => drugsFor(m).includes('alteplase-cathflo'))).map((c) => c.id));
});

test('a drug page knows the diseases it is used for', () => {
  assert.ok(usesOf('furosemide').some((u) => u.c.id === 'heart-failure'));
  assert.equal(CLASS_OF.furosemide.id, 'loop');
});

test('search finds a disease by its name, its short name and its signs', () => {
  const ids = (q: string) => findDiseases(CONDITIONS, q).map((h) => h.c.id);
  assert.equal(ids('Heart failure')[0], 'heart-failure');
  assert.equal(ids('chf')[0], 'heart-failure');
  assert.equal(ids('high blood pressure')[0], 'hypertension');
  assert.equal(ids('claudication')[0], 'peripheral-artery-disease', 'a search word that is not another name');
  assert.ok(!CONDITION['peripheral-artery-disease'].aka?.includes('claudication'));
  assert.ok(ids('swollen legs').includes('heart-failure'));
  assert.ok(ids('swollen legs').includes('dvt-pe'), 'the page says "swelling" and "leg"');
  assert.ok(findDiseases(CONDITIONS, 'swollen legs')[0].sign);
  assert.equal(findDiseases(CONDITIONS, 'heart failure')[0].sign, undefined);
  none(ids(''));
  none(ids('the of'));
  none(ids('zzzz'));
});

test('search finds classes by the ending of a name, and skills by title', () => {
  assert.ok(findClasses(MED_CLASSES, 'pril').some((c) => c.id === 'acei'));
  assert.ok(findClasses(MED_CLASSES, 'water pill').some((c) => c.id === 'loop'));
  const pages = [{ title: 'Oral Suctioning', group: 'skills' }, { title: 'Oral Cavity', group: 'body' }];
  assert.deepEqual(findSkills(pages, 'oral').map((p) => p.title), ['Oral Suctioning']);
});

test('the body figure numbers every place, and lights up for the whole body', () => {
  const html = bodyHTML(['lungs', 'leg', 'whole']);
  assert.equal(html.match(/data-pin=/g)?.length, 2);
  assert.match(html, /class="body-fig on"/);
  assert.match(html, /aria-label="Where the signs show: Chest and breathing, Legs, Whole body"/);
});
