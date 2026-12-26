import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../scale-core.js';
import { kcalPerStep, listWalking } from '../walking.js';

// Made-up days: 8,000 steps a day at 72 kg and 175 cm, where 1,000 steps are 19.9 kcal
const TODAY = '2026-03-31';
function days(n, more = {}) {
  const entries = {};
  for (let back = n; back >= 1; back -= 1) entries[addDays(TODAY, -back)] = { weightKg: 72, steps: 8000 };
  return { ...entries, ...more };
}
const change = (entries, day = TODAY, height = 175) => listWalking(entries, height, TODAY).get(day) ?? 0;

test('1.181.0: 1,000 steps are about 20 kcal at 175 cm and 72 kg', () => {
  assert.equal(Math.round(kcalPerStep(175, 72) * 10000) / 10, 19.9);
});

test('1.181.0: only steps above the usual add calories, never every step', () => {
  assert.equal(change(days(28, { [TODAY]: { steps: 14000 } })), 120);
  assert.equal(change(days(28, { [TODAY]: { steps: 8000 } })), 0);
  assert.equal(change(days(28, { [TODAY]: { steps: 8200 } })), 0); // 4 kcal
});

test('1.181.0: a short day takes calories off once it is over, never today', () => {
  const yesterday = addDays(TODAY, -1);
  const entries = days(28, { [yesterday]: { weightKg: 72, steps: 3000 }, [TODAY]: { steps: 100 } });
  assert.equal(change(entries, yesterday), -100);
  assert.equal(change(entries), 0);
  assert.equal(listWalking(entries, 175, addDays(TODAY, 1)).get(TODAY) < -100, true);
});

test('1.181.0: nothing changes without 14 days of steps in the last 28, a height, a weight or steps', () => {
  const walk = { [TODAY]: { steps: 20000 } };
  assert.equal(change(days(13, walk)), 0);
  assert.equal(change(days(14, walk)) > 0, true);
  assert.equal(change(days(28, walk), TODAY, null), 0);
  assert.equal(change(days(28)), 0);
  // 28 days of steps, but all of them more than 28 days ago
  const old = Object.fromEntries(Object.entries(days(28)).map(([key, entry]) => [addDays(key, -28), entry]));
  assert.equal(change({ ...old, ...walk }), 0);
  const unweighed = Object.fromEntries(Object.entries(days(28, walk)).map(([key, { steps }]) => [key, { steps }]));
  assert.equal(change(unweighed), 0);
  assert.equal(listWalking({}, 175, TODAY).size, 0);
});

test('1.181.0: the weight of the day counts, or the last one before it', () => {
  const entries = days(28, { [TODAY]: { steps: 18000 } });
  assert.equal(change(entries), 200);
  entries[TODAY].weightKg = 90;
  assert.equal(change(entries), 250);
});
