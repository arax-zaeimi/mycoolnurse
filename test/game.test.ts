// Tests for the game's pure logic (no browser needed): run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc } from '../src/ui/html';
import { save, levelInfo, bestOf, recordBest, type SaveData } from '../src/core/store';
import { merge } from '../src/net/sync';
import { searchIndex, searchCatalog, norm } from '../src/library/search';
import { rhythmIn, ecgPath, RHYTHMS } from '../src/ui/ecg';
import { rangeChart, embedUrl } from '../src/ui/visuals';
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

test('a rhythm strip is only drawn when the chart names exactly one rhythm', () => {
  const same: [string, string | null][] = [
    ['Sinus tachycardia', 'sinus_tachy'], ['Atrial fibrillation, rate 130', 'afib'], ['Supraventricular tachycardia', 'svt'], ['Monomorphic VT with a pulse', 'vt'],
    ['Normal sinus rhythm with occasional PVCs', 'pvc'], ['Sinus rhythm, ST elevation in II, III, aVF', 'st_elevation'], ['Third-degree AV block', 'av3'],
    ['Second-degree AV block, Mobitz II', 'mobitz2'], ['Mobitz I (Wenckebach)', 'mobitz1'], ['Sinus rhythm with first-degree AV block', 'av1'],
    // Anything uncertain, negated or with a second finding the drawing would not show:
    ['Sinus tachycardia, occasional PVCs', null], ['Sinus rhythm, no ST elevation', null], ['VT or SVT with aberrancy', null], ['AF converted to sinus rhythm', null],
    ['Ventricular paced', null], ['Sinus rhythm, prolonged QT', null], ['Sinus rhythm with left bundle branch block', null], ['? atrial flutter', null], ['Telemetry on', null],
  ];
  for (const [text, id] of same) assert.equal(rhythmIn(text), id, text);
});

test('every rhythm draws a strip that stays on the paper', () => {
  for (const id of Object.keys(RHYTHMS)) {
    const ys = [...ecgPath(id).matchAll(/ (-?[\d.]+)/g)].map((m) => Number(m[1]));
    assert.ok(ys.length > 900 && ys.every((y) => y > 0 && y < 40), id);
  }
});

test('range charts share one scale from zero, and say so when they switch to a log scale', () => {
  const html = rangeChart([{ label: 'A', text: '', low: 5, high: 10 }, { label: 'B', text: '', low: 20, high: 20 }], 'mg');
  assert.match(html, /left:25\.0%;width:25\.0%/);
  assert.match(html, /left:0\.0%;width:100\.0%/);
  assert.doesNotMatch(html, /log scale/);
  assert.match(rangeChart([{ label: 'A', text: '', low: 0.01, high: 0.1 }, { label: 'B', text: '', low: 100, high: 100 }], 'mg'), /log scale/);
});

test('videos only play inside the app from the known hosts', () => {
  assert.equal(embedUrl('https://www.youtube.com/watch?v=96KT3tK045U'), 'https://www.youtube-nocookie.com/embed/96KT3tK045U');
  assert.equal(embedUrl('https://barabus.tru.ca/nursing/x.html'), 'https://barabus.tru.ca/nursing/x.html');
  assert.equal(embedUrl('https://evil.example/x.html'), null);
});

test('the server\'s cards replace built-in ones, add new ones, and hide the ones the admin hid', async () => {
  const { applyMeds } = await import('../src/net/meds');
  const { MEDS, MED } = await import('../src/data/meds');
  const first = MEDS[0], count = MEDS.length;
  const changed = { ...first, nick: 'Renamed' };
  const added = { ...first, id: 'brand-new', name: 'Brand New' };
  const hide = MEDS[1].id;
  applyMeds([changed, added], [hide]);
  assert.equal(MED[first.id].nick, 'Renamed');
  assert.equal(MEDS.find((m) => m.id === first.id)!.nick, 'Renamed');
  assert.ok(MED['brand-new'] && MEDS.some((m) => m.id === 'brand-new'));
  assert.ok(!MED[hide] && !MEDS.some((m) => m.id === hide));
  assert.equal(MEDS.length, count, 'one added, one hidden');
  applyMeds([], []);
  assert.equal(MEDS.length, count, 'nothing to change when the server has nothing');
});

test('card extras: built-in cards show none, and anything from the server is escaped and links stay https', async () => {
  const { medExtrasHTML } = await import('../src/ui/medExtras');
  const { MEDS } = await import('../src/data/meds');
  assert.equal(medExtrasHTML(MEDS[0]), '');

  const html = medExtrasHTML({
    ...MEDS[0],
    diagram: { title: 'How <b>it</b> works', steps: [{ label: 'One', text: 'a <script>x</script>' }, { label: 'Two', text: 'b' }] },
    conflicts: [{ with: 'Drug <img src=x>', level: 'avoid', why: 'bad "mix"', quote: 'never <i>combine</i>', url: 'https://dailymed.nlm.nih.gov/x' }, { with: 'Other', level: 'monitor', why: 'w', quote: 'q', url: 'javascript:alert(1)' }],
    pictures: [{ url: 'https://dailymed.nlm.nih.gov/a.jpg', caption: 'Pic "1"', credit: 'DailyMed', page: 'https://dailymed.nlm.nih.gov/p' }, { url: 'http://insecure.example/a.jpg', caption: 'no', credit: 'x', page: 'x' }],
    sources: [{ name: 'Label', url: 'https://dailymed.nlm.nih.gov/l' }, { name: 'Bad', url: 'javascript:alert(1)' }],
  });
  assert.ok(!/<script|<img src=x|<b>it|<i>combine/.test(html), 'no markup gets through');
  assert.ok(html.includes('&lt;img src=x&gt;') && html.includes('Pic &quot;1&quot;'));
  assert.ok(!html.includes('javascript:') && !html.includes('insecure.example'));
  assert.equal((html.match(/<img /g) || []).length, 1, 'only the https picture');
  assert.ok(html.includes('Avoid') && html.includes('Monitor') && html.includes('DailyMed'));
  assert.ok(html.includes('class="chain"'), 'the diagram is a numbered chain');
});
