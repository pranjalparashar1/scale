import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blendAt, buildLapse, paceOf, placeAt, posAt, weightAt } from '../lapse.js';

const entries = {
  '2026-11-28': { weightKg: 79 },
  '2026-12-01': { weightKg: 78.4 },
  '2026-12-02': { calories: 2100 },
  '2026-12-04': { weightKg: 78.05 },
  '2026-12-07': { weightKg: 77.9 },
  '2026-12-09': { weightKg: 60 },
};
const keys = ['2026-12-04/body', '2026-12-01/body', '2026-12-01/face', '2026-12-02/body', '2026-12-08/body'];

test('the time-lapse takes one kind of photo, oldest first, on the days it was taken', () => {
  const { photos, dayCount } = buildLapse(entries, new Set(keys), 'body');
  assert.deepEqual(photos.map((p) => [p.dateKey, p.i]), [['2026-12-01', 0], ['2026-12-02', 1], ['2026-12-04', 3], ['2026-12-08', 7]]);
  assert.equal(dayCount, 8);
  assert.equal(buildLapse(entries, keys, 'face').photos.length, 1);
  assert.deepEqual(buildLapse(entries, [], 'body'), { dayCount: 0, photos: [], weighIns: [] });
});

test('each photo has its day’s weight and the change since the first, or the weigh-in before it and its day', () => {
  const [first, second, third, last] = buildLapse(entries, keys, 'body').photos;
  assert.deepEqual([first.weightKg, first.weighedKey, first.changeKg], [78.4, '2026-12-01', null]);
  assert.deepEqual([second.weightKg, second.weighedKey, second.changeKg], [78.4, '2026-12-01', null]);
  assert.deepEqual([third.weightKg, third.changeKg], [78.05, -0.35]);
  // Never a weight from a day after the photo
  assert.deepEqual([last.weightKg, last.weighedKey, last.changeKg], [77.9, '2026-12-07', null]);
});

test('photos from before any weigh-in have no weight, and the change starts at the first that has one', () => {
  const { photos, weighIns } = buildLapse({ '2026-12-03': { weightKg: 80 }, '2026-12-04': { weightKg: 80.5 } }, ['2026-12-01/body', '2026-12-03/body', '2026-12-04/body'], 'body');
  assert.deepEqual(photos.map((p) => [p.weightKg, p.weighedKey, p.changeKg]), [[null, null, null], [80, '2026-12-03', null], [80.5, '2026-12-04', 0.5]]);
  assert.deepEqual(weighIns, [{ i: 2, kg: 80 }, { i: 3, kg: 80.5 }]);
});

test('the line has the weigh-ins between the first photo and the last, on other days too', () => {
  assert.deepEqual(buildLapse(entries, keys, 'body').weighIns.map((w) => w.i), [0, 3, 6]);
});

test('days count right across the end of a month, a year and a leap day', () => {
  assert.equal(buildLapse({}, ['2027-12-30/body', '2028-03-01/body'], 'body').dayCount, 63);
});

test('the strip and the photos agree: a place on one is the same position on the other', () => {
  const { photos } = buildLapse(entries, keys, 'body');
  for (const pos of [0, 0.4, 1, 1.5, 2, 2.75, 3]) assert.ok(Math.abs(posAt(photos, placeAt(photos, pos)) - pos) < 1e-9, String(pos));
  assert.equal(posAt(photos, -4), 0);
  assert.equal(posAt(photos, 40), 3);
  // Days 3 to 7 have no photo between: the finger is nearer to the 4th day until day 5
  assert.equal(Math.round(posAt(photos, 4.9)), 2);
  assert.equal(Math.round(posAt(photos, 5.1)), 3);
});

test('the point on the line follows it, and is away outside the weigh-ins', () => {
  const line = [{ i: 2, kg: 80 }, { i: 4, kg: 79 }];
  assert.deepEqual([1, 2, 3, 4, 5].map((place) => weightAt(line, place)), [null, 80, 79.5, 79, null]);
  assert.equal(weightAt([], 0), null);
});

test('a photo stands still around its day and the next comes through it only on the way', () => {
  assert.deepEqual(blendAt(2), { from: 2, mix: 0 });
  assert.equal(blendAt(2.29).mix, 0);
  assert.ok(Math.abs(blendAt(2.5).mix - 0.5) < 1e-9);
  assert.equal(blendAt(2.71).mix, 1);
});

test('a few photos play slowly, a year still ends within 15 seconds', () => {
  assert.equal(paceOf(2), 600);
  assert.equal(paceOf(41), 200);
  assert.ok(paceOf(365) * 364 < 15000);
});
