// Ward Round rules (src/game/round.ts): run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, MEDS } from '../src/data/meds';
import {
  buildRound, splitVitals, heartRate, medOptions, enterBay, handHygiene, checkBand, give, leaveBay,
  bayPoints, roundStars, NOTE, POINTS, MONITOR_KEYS,
} from '../src/game/round';

/** A seeded random so rounds are repeatable. */
function seeded(n = 1) {
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}

test('a round puts a different med and a different patient in every bay', () => {
  for (const dept of ['icu', 'ccu', 'hd', 'er', 'mh'] as const) {
    const bays = buildRound(dept, seeded(7));
    assert.ok(bays.length >= 3, `${dept} has ${bays.length} bays`);
    assert.equal(new Set(bays.map((b) => b.c.med)).size, bays.length);
    assert.equal(new Set(bays.map((b) => b.p.name)).size, bays.length);
    assert.equal(new Set(bays.map((b) => b.mrn)).size, bays.length);
    assert.ok(bays.every((b) => b.c.dept === dept));
  }
});

test('the monitor only shows values the case gives; the rest goes on the chart', () => {
  for (const c of CASES) {
    const s = splitVitals(c);
    assert.equal(Object.keys(s.monitor).length + s.chart.length, c.vitals.length);
    for (const [k, v] of Object.entries(s.monitor)) {
      assert.ok((MONITOR_KEYS as readonly string[]).includes(k));
      assert.equal(v!.v, c.vitals.find((x) => x.k === k)!.v);
    }
  }
  const sepsis = CASES.find((c) => c.id === 'icu-sepsis')!;
  assert.equal(heartRate(sepsis), 122);
  assert.equal(heartRate(CASES.find((c) => c.id === 'icu-dka')!), null); // no HR in that case: none is made up
});

test('the cabinet offers the right med and two others, never a "notWith" med', () => {
  const bays = buildRound('icu', seeded(3));
  const unit = MEDS.filter((m) => m.depts.includes('icu')).map((m) => m.id);
  for (const b of bays) {
    const opts = medOptions(b, unit, seeded(5));
    assert.equal(opts.length, 3);
    assert.ok(opts.includes(b.c.med));
    assert.ok(!opts.some((id) => (b.c.notWith ?? []).includes(id)));
  }
});

test('a clean, by-the-book bedside visit scores every step and 3 stars', () => {
  const bays = buildRound('ccu', seeded(11));
  for (const b of bays) {
    enterBay(b);
    handHygiene(b);
    b.steps.monitor = b.steps.chart = true;
    assert.deepEqual(checkBand(b, b.mrn), { match: true, note: null });
    const r = give(b, b.c.med, b.mrn); // same contact as the band check: no new hand hygiene needed
    assert.deepEqual(r, { ok: true, notes: [] });
    handHygiene(b);
    assert.equal(leaveBay(b), null);
    assert.equal(bayPoints(b), POINTS.right + POINTS.handsIn + POINTS.handsOut + POINTS.band + POINTS.monitor + POINTS.chart);
  }
  assert.equal(roundStars(bays), 3);
});

test('missed safety steps are noted once each and cost the third star', () => {
  const bays = buildRound('icu', seeded(2));
  const [b, ...rest] = bays;
  enterBay(b);
  const r = give(b, b.c.med, b.mrn); // no hand hygiene, no band check
  assert.equal(r.ok, true);
  assert.deepEqual(r.notes, [NOTE.handsIn, NOTE.band]);
  assert.equal(leaveBay(b), NOTE.handsOut);
  assert.equal(leaveBay(b), null);
  for (const x of rest) { enterBay(x); handHygiene(x); checkBand(x, x.mrn); give(x, x.c.med, x.mrn); handHygiene(x); leaveBay(x); }
  assert.equal(roundStars(bays), 2);
});

test('the wristband catches a med labelled for another patient', () => {
  const [a, b] = buildRound('er', seeded(4));
  enterBay(a);
  handHygiene(a);
  assert.equal(checkBand(a, b.mrn).match, false);
  const r = give(a, a.c.med, b.mrn);
  assert.equal(r.ok, false);
  assert.ok(r.notes.includes(NOTE.wrongClient));
});

test('no stars until every bay has had its med', () => {
  const bays = buildRound('hd', seeded(9));
  enterBay(bays[0]); handHygiene(bays[0]); checkBand(bays[0], bays[0].mrn); give(bays[0], bays[0].c.med, bays[0].mrn);
  assert.equal(roundStars(bays), 0);
});

test('hands cleaned at the bay entrance still count after stepping in; other bays need their own', () => {
  const bays = buildRound('icu', seeded(6));
  const [a, b] = bays;
  handHygiene(a, bays); // at bay 1's dispenser, outside the curtain
  enterBay(a);
  assert.equal(checkBand(a, a.mrn).note, null);
  handHygiene(b, bays); // cleaned for bay 2: bay 1 now needs it again
  enterBay(a);
  assert.equal(checkBand(a, a.mrn).note, NOTE.handsIn);
});
