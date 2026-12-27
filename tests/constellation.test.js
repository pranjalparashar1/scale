import test from 'node:test';
import assert from 'node:assert/strict';
import { planStars } from '../constellation.js';

const spots = (n, last = n - 1) => Array.from({ length: n }, (_, i) => ({ x: (i % 7) * 50, y: Math.floor(i / 7) * 40, isLast: i === last }));

test('stars light by date, and the logged night’s last wherever it stands', () => {
  const { stars, flareAt } = planStars(spots(5, 1));
  assert.deepEqual(stars.map(({ x }) => x), [0, 100, 150, 200, 50]);
  assert.ok(stars.every((star, i) => i === 0 || star.at > stars[i - 1].at));
  assert.equal(stars.at(-1).at, flareAt);
});

test('every star is joined into one figure, and no line comes before the stars it joins', () => {
  const { stars, lines } = planStars(spots(23));
  assert.equal(lines.length, 22);
  const seen = new Set([stars.at(-1)]);
  for (let round = 0; round < 23; round += 1) for (const { from, to } of lines) if (seen.has(from) || seen.has(to)) seen.add(from).add(to);
  assert.equal(seen.size, 23);
  for (const { from, to, at, ms } of lines) {
    assert.ok(at >= from.at && ms > 0);
    assert.ok(Math.abs(at + ms - to.at) < 1e-9);
  }
});

test('a full month takes hardly longer than half of one, and one night is a figure too', () => {
  assert.ok(planStars(spots(31)).endAt < 4300);
  const { stars, lines } = planStars(spots(1));
  assert.equal(stars.length, 1);
  assert.equal(lines.length, 0);
});
