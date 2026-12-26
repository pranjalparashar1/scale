import test from 'node:test';
import assert from 'node:assert/strict';
import { rubber, springPath } from '../food-rows.js';

test('a row pulled past its end follows less and less, and never gets further than 120 px', () => {
  assert.equal(rubber(0), 0);
  const places = [10, 50, 100, 200, 400].map(rubber);
  places.forEach((place, n) => assert.ok(place > (places[n - 1] ?? 0)));
  assert.ok(rubber(10) > 5 && rubber(10) < 5.5);
  assert.ok(rubber(200) - rubber(100) < rubber(100));
  assert.ok(rubber(10000) < 120);
});

test('a row let go comes to rest where it should, opening a little past it and closing not', () => {
  const opening = springPath(-100, -46, 0, 0.72);
  assert.equal(opening[0], -100);
  assert.equal(opening.at(-1), -46);
  assert.ok(Math.max(...opening) > -46 && Math.max(...opening) < -40);
  const closing = springPath(-46, 0, 0, 1);
  assert.equal(closing.at(-1), 0);
  assert.ok(Math.max(...closing) <= 0.001);
  for (const path of [opening, closing, springPath(-20, -46, -2, 0.72)]) assert.ok(path.length > 10 && path.length < 62);
});
