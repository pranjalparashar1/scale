import test from 'node:test';
import assert from 'node:assert/strict';
import { BURN, describeBurn, estimateBurn, planTarget } from '../burn.js';
import { addDays } from '../scale-core.js';

/* Every number here is made up. The owner's own records must never be in this public repo. */
const START = '2026-01-01';
const day = (n) => addDays(START, n - 1);
const near = (value, want, off = 1) => assert.ok(Math.abs(value - want) <= off, `${value} is not within ${off} of ${want}`);

// kcal and kg by day, null for a day without; both can be functions of the day's number
function log(length, kcal, kg) {
  const entries = {};
  for (let n = 1; n <= length; n += 1) {
    const calories = typeof kcal === 'function' ? kcal(n) : kcal[n - 1];
    const weightKg = typeof kg === 'function' ? kg(n) : kg[n - 1];
    if (calories || weightKg) entries[day(n)] = { ...(calories && { calories }), ...(weightKg && { weightKg }) };
  }
  return entries;
}

// A person who burns 2,650 kcal at 91 kg and eats 500 kcal a day more from day 46
const KCAL = [
  2000, 2075, 1931, 1777, 1886, 1752, 2015, 2335, 1877, 1845, 2122, 2089, null, null, 1993, 2174, 1664,
  1886, 1525, 1678, 420, 1941, 1683, 2068, 2039, 1953, 1371, 1865, 1988, 2028, 1617, 1881, 1755, null,
  2265, 1798, 1992, 2221, 1854, 1972, 610, 2016, 1694, 2019, 2340, 2113, 2715, 2530, 2340, 3000, null,
  2200, 2519, 2644, 2453, 2671, 2483, 2667, 2860, 2331, 2551, null, 2532, 2203, 2355, 2451, 2725, 2786,
  2169, 2301, 2662, 2002, 2384, 2476, 2814,
];
const KG = [
  91.24, 90.8, 90.75, null, null, 90.26, 90.11, 90.37, 90.4, null, 89.63, 90.06, 89.87, 90.35, 89.9, 89.63,
  89.94, null, null, 88.95, 89.01, 88.14, 88.8, 87.92, 87.92, 88.53, null, 88.12, 88.86, 87.83, 87.92,
  null, 87.96, 87.58, 87.47, 88.01, 87.72, 87.15, 87.58, 87.41, 86.95, 87.37, 86.92, 87.28, null, 87.19,
  86.88, 87.4, 86.8, 87.01, 87.92, 87.07, null, null, 87.89, 87.26, 87.93, 87.64, 87.14, 88.3, 88.13,
  87.61, 87.43, 87.5, 87.01, 87.71, null, 87.55, 87.45, 87.18, 86.85, 87.92, 87.07, 87.51, 87.25,
];

test('gives the numbers of the tested method, from the separate program it was tested with', () => {
  for (const [length, kcal, spread] of [[28, 2643.7, 153.6], [42, 2562.5, 112], [60, 2539.4, 101.6], [75, 2523.1, 99.1]]) {
    const burn = estimateBurn(log(length, KCAL, KG), day(length));
    assert.equal(burn.ready, true);
    near(burn.kcal, kcal, 0.5);
    near((burn.high - burn.low) / 2, BURN.rangeWidth * spread, 0.5);
  }
});

test('finds the burn of someone who eats 1,900 and loses 100 g a day', () => {
  const burn = estimateBurn(log(35, () => 1900, (n) => (n % 3 === 1 ? 82 - 0.1 * (n - 1) : null)), day(35));
  assert.equal(burn.ready, true);
  near(burn.kcal, 1900 + 0.1 * BURN.kcalPerKg, 90);
  assert.equal(burn.skipped, 0);
});

test('a day with half its food logged is skipped and hardly moves the burn', () => {
  const whole = estimateBurn(log(60, KCAL, KG), day(60));
  const half = KCAL.map((kcal, i) => ({ 21: 450, 29: 600, 36: 520, 44: 700 })[i] ?? kcal);
  const burn = estimateBurn(log(60, half, KG), day(60));
  assert.equal(burn.skipped, whole.skipped + 4);
  near(burn.kcal, whole.kcal, 50);
  assert.ok(burn.high - burn.low > whole.high - whole.low);
});

test('says how many more days it needs, and is ready on that day and not before', () => {
  const steady = () => 2000;
  const cases = {
    'nothing logged': {},
    'food only': log(12, steady, () => null),
    'weight only': log(12, () => null, () => 80),
    'one day': log(1, steady, () => 80),
    'every day': log(14, steady, () => 80),
    'a weigh-in now and then': log(14, steady, (n) => (n % 5 === 0 ? 80 : null)),
    'food now and then': log(20, (n) => (n % 4 === 0 ? 2000 : null), () => 80),
  };
  for (const [name, entries] of Object.entries(cases)) {
    const { ready, daysLeft } = estimateBurn(entries, day(20));
    assert.equal(ready, false, name);
    assert.ok(daysLeft >= 1 && daysLeft <= 30, `${name}: ${daysLeft}`);
    const later = { ...entries, [day(20)]: { ...entries[day(20)], calories: 2000 } };
    for (let n = 1; n <= daysLeft; n += 1) {
      const today = day(20 + n);
      later[today] = { weightKg: 80 };
      assert.equal(estimateBurn(later, today).ready, n === daysLeft, `${name}, ${n} of ${daysLeft} days on`);
      later[today].calories = 2000;
    }
  }
});

test('stays once it is there, between weigh-ins a week apart', () => {
  const entries = log(80, () => 2000, (n) => (n % 7 === 1 ? 80 : null));
  const ready = [];
  for (let n = 1; n <= 80; n += 1) {
    const soFar = Object.fromEntries(Object.entries(entries).filter(([key]) => key <= day(n)));
    ready.push(estimateBurn(soFar, day(n)).ready);
  }
  assert.ok(ready.includes(true));
  assert.ok(!ready.slice(ready.indexOf(true)).includes(false));
});

test('the food of a day that is not over changes nothing', () => {
  const entries = log(60, KCAL, KG);
  const morning = { ...entries, [day(60)]: { weightKg: KG[59] } };
  const evening = { ...entries, [day(60)]: { weightKg: KG[59], calories: 9000 } };
  assert.deepEqual(estimateBurn(morning, day(60)), estimateBurn(evening, day(60)));
});

test('is hidden after four weeks without food, and a break with more food does not lower it', () => {
  // 2,600 burned and eaten at 80 kg, then 45 days away at 3,100 with nothing logged
  const gained = (45 * 500) / BURN.kcalPerKg;
  const isAway = (n) => n > 60 && n <= 105;
  const entries = log(130, (n) => (isAway(n) ? null : 2600), (n) => (isAway(n) ? null : n > 105 ? 80 + gained : 80));
  const at = (n) => estimateBurn(Object.fromEntries(Object.entries(entries).filter(([key]) => key <= day(n))), day(n));
  assert.equal(at(60).ready, true);
  assert.equal(at(95).ready, false);
  near(at(60).kcal, 2600, 60);
  near(at(130).kcal, 2600 + gained * BURN.kcalPerKgLost, 100);
  assert.ok(at(130).high - at(130).low > at(60).high - at(60).low);
});

test('typing mistakes are left out', () => {
  const right = estimateBurn(log(60, KCAL, KG), day(60)).kcal;
  for (const i of [0, 24, 59]) {
    const typo = KG.map((kg, at) => (at === i ? (kg ?? KG[i - 1]) + 9 : kg));
    near(estimateBurn(log(60, KCAL, typo), day(60)).kcal, right, 60);
  }
  const extraDigit = KCAL.map((kcal, i) => (i === 48 ? 23400 : kcal));
  near(estimateBurn(log(60, extraDigit, KG), day(60)).kcal, right, 60);
});

test('what Settings says about it', () => {
  const say = (daysLeft) => describeBurn({ ready: false, daysLeft });
  assert.deepEqual(say(11), { value: '', status: 'Needs more data. Log food and weight for 11 more days.' });
  assert.equal(say(1).status, 'Needs more data. Log food and weight for 1 more day.');

  const burn = { ready: true, kcal: 2588, low: 2431, high: 2745, isEarly: true, skipped: 0, recentDays: 27 };
  assert.deepEqual(describeBurn(burn), { value: '2,450 to 2,750', status: 'Early estimate, with 2,600 in the middle.' });
  assert.equal(
    describeBurn({ ...burn, skipped: 1 }).status,
    'Early estimate, with 2,600 in the middle. 1 of the last 27 days was skipped because its food looked incomplete.',
  );
  assert.deepEqual(describeBurn({ ...burn, isEarly: false, skipped: 3, recentDays: 42 }), {
    value: 'About 2,600',
    status: 'Likely between 2,450 and 2,750. 3 of the last 42 days were skipped because their food looked incomplete.',
  });
});

test('it stops being early after six weeks of food', () => {
  const entries = log(60, () => 2200, () => 80);
  const at = (n) => estimateBurn(Object.fromEntries(Object.entries(entries).filter(([key]) => key <= day(n))), day(n));
  assert.equal(at(42).isEarly, true);
  assert.equal(at(43).isEarly, false);
});

test('1.88.0: the target from the burn is the burn less the gap, in the number Settings shows', () => {
  const burn = { kcal: 2338 };
  assert.equal(describeBurn({ ready: true, ...burn, low: 2200, high: 2480, skipped: 0 }).value, 'About 2,350');
  assert.deepEqual(planTarget(burn, 500), { gap: 500, mostGap: 1000, target: 1850, status: 'About 0.45 kg lost a week.' });
  assert.deepEqual(planTarget(burn, 0), { gap: 0, mostGap: 1000, target: 2350, status: 'Your weight stays about the same.' });
});

test('1.88.0: the button never sets a target under 1,200', () => {
  assert.deepEqual(planTarget({ kcal: 1890 }, 900), { gap: 700, mostGap: 700, target: 1200, status: 'About 0.64 kg lost a week.' });
  const small = planTarget({ kcal: 1120 }, 500);
  assert.equal(small.gap, 0);
  assert.equal(small.mostGap, 0);
  assert.equal(small.target, 1200);
});

test('a burn under the least target sets the least target, and says why', () => {
  const plan = planTarget({ kcal: 450 }, 500);
  assert.equal(plan.target, 1200);
  assert.equal(plan.gap, 0);
  assert.equal(plan.status, 'Scale doesn’t set a target under 1,200.');
  assert.equal(planTarget({ kcal: 1200 }, 500).status, 'Your weight stays about the same.');
});
