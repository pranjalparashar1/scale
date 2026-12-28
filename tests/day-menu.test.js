import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLD, RULERS, STEPS_BY, changedKinds, findUnusual, isLogged, lineAt, patchBetween, patchFor, readDay, timeLeft } from '../day-menu.js';
import { detentRaw, detentValue, dialGain, holdTier, stepValue } from '../scale-core.js';

const targets = { sleepTarget: 8 };
const entries = {
  '2026-01-01': { weightKg: 70.25, calories: 2045, sleepHours: 7, sleepBed: 1385, sleepWake: 365 },
  '2026-01-02': { weightKg: 70.1 },
};

test('a row shows the day’s own reading, or the last one logged', () => {
  const { values, isKnown } = readDay(entries, '2026-01-02', targets);
  assert.deepEqual(values, { steps: null, weight: 70.1, bed: 1385, wake: 365 });
  assert.deepEqual(isKnown, { weight: true, sleep: true, steps: false });
  assert.equal(isLogged(entries['2026-01-02'], 'weight'), true);
  assert.equal(isLogged(entries['2026-01-02'], 'sleep'), false);
  assert.equal(isLogged(undefined, 'weight'), false);
});

test('before anything is logged the rulers start at a plain weight and the sleep target, and nothing is offered to log', () => {
  const { values, isKnown } = readDay({}, '2026-01-02', targets);
  assert.deepEqual(values, { weight: 74, bed: 23 * 60, wake: 7 * 60, steps: null });
  assert.deepEqual(isKnown, { weight: false, sleep: false, steps: false });
});

test('1.180.0: steps are the day’s own, never the last day’s', () => {
  const walked = { '2026-01-01': { steps: 8432 } };
  assert.equal(readDay(walked, '2026-01-01', targets).values.steps, 8432);
  assert.equal(readDay(walked, '2026-01-02', targets).values.steps, null);
  assert.equal(isLogged(walked['2026-01-01'], 'steps'), true);
  assert.deepEqual(patchFor('steps', { steps: 0 }), { steps: 0 });
});

test('every reading comes back from its place on the ruler as it was', () => {
  for (const [name, value] of [['weight', 70.25], ['weight', 104.07]]) {
    const ruler = RULERS[name];
    assert.equal(ruler.value(ruler.place(value)), value, `${name} ${value}`);
  }
});

test('the value it opened with stays though it is between two lines, and the ends hold', () => {
  assert.equal(lineAt(204.5, 204.5, 0, 2500), 204.5);
  assert.equal(lineAt(206.2, 204.5, 0, 2500), 206);
  assert.equal(lineAt(-3, 204.5, 0, 2500), 0);
  assert.equal(lineAt(2600, 204.5, 0, 2500), 2500);
});

test('a finger leaves the opening value only after the hold, on either side', () => {
  const raw = detentRaw(100, 100, HOLD);
  assert.equal(detentValue(raw + HOLD, 100, HOLD), 100);
  assert.equal(detentValue(raw + HOLD + 1, 100, HOLD), 101);
  assert.equal(detentValue(raw - HOLD - 1, 100, HOLD), 99);
  assert.equal(detentValue(detentRaw(108, 100, HOLD), 100, HOLD), 108, 'taken up again where it was');
});

test('a fast finger covers up to ten times as much', () => {
  assert.equal(dialGain(0.6), 1);
  assert.equal(dialGain(2.6), 10);
  assert.equal(dialGain(9), 10);
});

test('what is stored for each row', () => {
  const values = { weight: 70.1, bed: 1385, wake: 420 };
  assert.deepEqual(patchFor('weight', values), { weightKg: 70.1 });
  assert.deepEqual(patchFor('sleep', values), { sleepHours: 7.92, sleepBed: 1385, sleepWake: 420 });
  assert.equal(patchFor('sleep', { ...values, wake: 1385 }), null);
});

test('1.199.0: the save button has something to save once a row differs from how the menu found it', () => {
  const at = '2026-01-02';
  const { values: opened } = readDay(entries, at, targets);
  const kinds = (entry, values = opened) => changedKinds(entry, entries[at], values, opened);
  assert.deepEqual(kinds(entries[at]), []);
  assert.deepEqual(kinds(entries[at], { ...opened, steps: 2000 }), ['steps'], 'still being typed');
  assert.deepEqual(kinds({ ...entries[at], sleepHours: 7, sleepBed: 1385, sleepWake: 365 }), ['sleep'], 'logged at the value that was shown');
  assert.deepEqual(kinds({ sleepHours: 8, sleepBed: 1385, sleepWake: 425 }, { ...opened, wake: 425 }), ['weight', 'sleep'], 'cleared, and set');
  assert.deepEqual(changedKinds(undefined, undefined, opened, opened), []);
});

test('1.199.1: what the save button stores is what the menu changed, with null for what was cleared', () => {
  const found = { weightKg: 70.1, weighedAt: 420, sleepHours: 7, sleepBed: 1385, sleepWake: 365 };
  assert.deepEqual(patchBetween(found, found), {});
  assert.deepEqual(patchBetween(undefined, undefined), {});
  assert.deepEqual(patchBetween(undefined, { weightKg: 78.65 }), { weightKg: 78.65 });
  assert.deepEqual(patchBetween(found, { weightKg: 70.1, steps: 0 }), { sleepHours: null, sleepBed: null, sleepWake: null, steps: 0 }, 'cleared and set again to the same weight keeps its time');
});

test('1.206.0: calories are logged as food, so the menu neither shows nor stores them', () => {
  const day = { weightKg: 70.25, calories: 2045 };
  assert.equal('calories' in readDay({ '2026-01-01': day }, '2026-01-01', targets).values, false);
  assert.deepEqual(patchBetween(day, { ...day, weightKg: 70 }), { weightKg: 70 });
});

test('1.207.0: held, the steps go up by one at first and reach a day’s thousands within seconds', () => {
  const { sizes, tiers, min, max } = STEPS_BY;
  const heldFor = (ms) => {
    let value = 0;
    for (let at = 500; at <= ms; at += tiers[holdTier(at, tiers)].everyMs) {
      const tier = holdTier(at, tiers);
      value = stepValue(value, 1, sizes[tier], tier > 0, min, max);
    }
    return value;
  };
  assert.equal(sizes.length, tiers.length);
  assert.equal(sizes[0], 1);
  assert.equal(heldFor(1000), 6);
  assert.deepEqual([3500, 5500].map((ms) => Math.round(heldFor(ms) / 1000)), [1, 10]);
});

test('1.235.1: a night with one time set still needs the other, and midnight counts as a time', () => {
  assert.equal(timeLeft({}), null);
  assert.equal(timeLeft({ bed: 1400 }), 'wake');
  assert.equal(timeLeft({ bed: 0 }), 'wake');
  assert.equal(timeLeft({ wake: 390 }), 'bed');
  assert.equal(timeLeft({ bed: 1400, wake: 390 }), null);
});

test('1.237.0: a slipped digit in a weight or the steps is found, a usual number and an old one are not', () => {
  const kinds = (day, before, key = '2026-01-31') => findUnusual({ ...past, [key]: day }, key, before).map(({ kind }) => kind);
  const past = Object.fromEntries([7000, 8200, 9100, 8000, 150000].map((steps, n) => [`2026-01-2${n + 5}`, { steps }]));
  past['2026-01-30'] = { weightKg: 71.6 };
  assert.deepEqual(kinds({ weightKg: 171.4 }), ['weight']);
  assert.deepEqual(kinds({ weightKg: 71.4 }), []);
  assert.deepEqual(kinds({ weightKg: 74.6 }), []); // 3 kg exactly
  assert.deepEqual(kinds({ weightKg: 74.61 }), ['weight']);
  assert.deepEqual(kinds({ weightKg: 171.4 }, { weightKg: 171.4 }), []); // stored before
  assert.deepEqual(kinds({ steps: 74930 }), ['steps']); // also with one wrong day among the last
  assert.deepEqual(kinds({ steps: 29000 }), []);
  assert.deepEqual(kinds({ weightKg: 17.4 + 20, steps: 74930 }), ['weight', 'steps']);
  // After a break more is allowed, up to 8 kg, and a day before all others goes by the first weigh-in
  assert.deepEqual(kinds({ weightKg: 66 }, undefined, '2026-02-28'), []);
  assert.deepEqual(kinds({ weightKg: 63.5 }, undefined, '2027-01-30'), ['weight']);
  assert.deepEqual(kinds({ weightKg: 171.4 }, undefined, '2026-01-29'), ['weight']);
  // Nothing to go by
  assert.deepEqual(findUnusual({ '2026-01-31': { weightKg: 171.4 } }, '2026-01-31'), []);
});
