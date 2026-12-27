import test from 'node:test';
import assert from 'node:assert/strict';
import { coinAt, drumAt } from '../goal-words.js';

const atRest = { y: 0, scale: 1, opacity: 1 };

test('the hours turn into the words, stay so for two seconds, and come back', () => {
  assert.deepEqual(drumAt(0, 40).reading, { ...atRest, y: -0 });
  assert.equal(drumAt(0, 40).words, null);
  for (const t of [600, 1500, 2200]) {
    assert.ok(Math.abs(drumAt(t, 40).words.scale - 1) < 1e-9, `${t}`);
    assert.equal(drumAt(t, 40).reading, null);
  }
  assert.equal(drumAt(2560, 40).words, null);
  assert.ok(Math.abs(drumAt(2560, 40).reading.scale - 1) < 1e-9);
});

test('with reduced motion they change at once', () => {
  assert.equal(drumAt(131, 40, { isStill: true }).reading, null);
  assert.equal(drumAt(131, 40, { isStill: true }).words.scale, 1);
  assert.deepEqual(coinAt(491, { isStill: true }), { width: 1, isTick: true });
});

test('the sun beside the words turns over to a tick once they are in place, and stays one', () => {
  assert.deepEqual(coinAt(490), { width: 1, isTick: false });
  assert.equal(coinAt(850).isTick, true);
  assert.ok(Math.abs(coinAt(2560).width - 1) < 1e-9);
});
