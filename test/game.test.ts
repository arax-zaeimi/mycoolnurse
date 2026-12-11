// Tests for the game's pure logic (no browser needed): run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc } from '../src/ui/html';
import { save, levelInfo, bestOf, recordBest, type SaveData } from '../src/core/store';
import { merge } from '../src/net/sync';
import { searchIndex, searchCatalog, norm } from '../src/library/search';
import type { IndexDrug, CatDrug } from '../src/library/data';

test('esc makes any text safe inside HTML', () => {
  assert.equal(esc('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(esc("Sam's & co"), 'Sam&#39;s &amp; co');
  assert.equal(esc(undefined), '');
});

test('levels: 150 XP for level 2, then 60 more per level', () => {
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(149).level, 1);
  assert.equal(levelInfo(150).level, 2);
  assert.equal(levelInfo(150 + 210).level, 3);
  assert.equal(levelInfo(0).title, 'Fresh Grad');
});

test('best scores only go up, and keep the old save keys', () => {
  assert.equal(bestOf('lesson', 'icu-vent'), undefined);
  assert.equal(recordBest('lesson', 'icu-vent', 2), true);
  assert.equal(recordBest('lesson', 'icu-vent', 1), false);
  assert.equal(bestOf('lesson', 'icu-vent'), 2);
  assert.equal(save.best['acad:icu-vent'], 2); // phones already store it under this key
  assert.equal(recordBest('lesson', 'icu-sepsis', 0), true); // a first try counts, even with 0 stars
});

test('merging progress never loses any: each number keeps the higher copy', () => {
  const local: SaveData = {
    name: 'Sam', xp: 300, meds: { lasix: { seen: 5, correct: 2, mastery: 1 } }, best: { icu: 2, 'acad:a': 3 },
    smashBest: 10, sound: false, haptics: true, shifts: 4, unlockAll: false, simLevel: 0, simCases: 2, simRecent: [],
  };
  const remote: Partial<SaveData> = {
    name: 'Other', xp: 200, meds: { lasix: { seen: 3, correct: 3, mastery: 4 }, heparin: { seen: 1, correct: 1, mastery: 1 } },
    best: { icu: 3, 'acad:b': 1 }, smashBest: 50, shifts: 2, simLevel: 3.4, simCases: 5,
  };
  const m = merge(local, remote);
  assert.equal(m.name, 'Sam'); // this phone's name wins
  assert.equal(m.sound, false); // and its settings
  assert.equal(m.xp, 300);
  assert.equal(m.smashBest, 50);
  assert.deepEqual(m.meds.lasix, { seen: 5, correct: 3, mastery: 4 });
  assert.ok(m.meds.heparin);
  assert.deepEqual(m.best, { icu: 3, 'acad:a': 3, 'acad:b': 1 });
  assert.equal(m.simLevel, 3.4); // no level on this phone yet: take the account's
  assert.equal(m.simCases, 5);
});

const drug = (name: string, more: Partial<IndexDrug> = {}): IndexDrug => ({
  id: norm(name).replace(/ /g, '-'), name, units: [], brandsCA: [], brandsUS: [], epc: [], atc: '', ha: false, boxed: false, nIx: 0, ...more,
});

test('library search ranks exact names, then prefixes, brands and classes', () => {
  const drugs = [drug('Metoprolol', { epc: ['beta-Adrenergic Blocker'] }), drug('Furosemide', { brandsCA: ['Lasix'] }), drug('Metformin')];
  assert.deepEqual(searchIndex(drugs, 'met').map((d) => d.name), ['Metformin', 'Metoprolol']);
  assert.equal(searchIndex(drugs, 'lasix')[0].name, 'Furosemide');
  assert.equal(searchIndex(drugs, 'blocker')[0].name, 'Metoprolol');
  assert.equal(searchIndex(drugs, 'Furosémide')[0].name, 'Furosemide'); // accents ignored
  assert.equal(searchIndex(drugs, '').length, 3);
});

test('catalogue search skips drugs that already have an in-depth page', () => {
  const cat: CatDrug[] = [
    { n: 'Metoprolol', b: ['Lopresor'], s: ['Prescription'], r: [], f: [], a: null, c: 30 },
    { n: 'Baclofen', b: ['Lioresal'], s: ['Prescription'], r: [], f: [], a: null, c: 12 },
  ];
  assert.deepEqual(searchCatalog(cat, 'lioresal', new Set()).map((d) => d.n), ['Baclofen']);
  assert.equal(searchCatalog(cat, 'metoprolol', new Set(['metoprolol'])).length, 0);
});
