import test from 'node:test';
import assert from 'node:assert/strict';
import { coinAt, drumAt, isOver } from '../goal-words.js';
import { dipAt, restOnTarget } from '../night-strip.js';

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
  assert.equal(isOver(2559), false);
  assert.equal(isOver(2560), true);
});

test('with reduced motion they change at once', () => {
  assert.equal(drumAt(131, 40, { isStill: true }).reading, null);
  assert.equal(drumAt(131, 40, { isStill: true }).words.scale, 1);
  assert.deepEqual(coinAt(131, { isStill: true }), { width: 1, isTick: true });
});

test('the sun shows its tick with the words and is a sun again after them', () => {
  assert.equal(coinAt(0).isTick, false);
  assert.equal(coinAt(1500).isTick, true);
  assert.deepEqual(coinAt(2560), { width: 1, isTick: false });
  assert.equal(coinAt(1300, { end: 900 }).isTick, false, 'also when a finger ends it early');
});

test('an end rests on the target for a little of the finger’s way, from either side', () => {
  const night = { bed: -60, wake: 400 }; // the target of 8 hours is met at 420
  const rest = (part, minute) => restOnTarget(night, part, minute, 480, 20);
  assert.equal(rest('wake', 415), 415);
  assert.equal(rest('wake', 432), 420);
  assert.equal(rest('wake', 445), 425);
  assert.equal(rest('bed', -90), -80);
  assert.equal(rest('bed', -105), -85);
  assert.equal(rest('both', 500), 500);
  assert.equal(restOnTarget({ bed: -53, wake: 400 }, 'wake', 440, 480, 20), 430, 'on the first step that meets it');
});

test('the night is pushed in and comes back as it meets the target', () => {
  assert.equal(dipAt(-1), 0);
  assert.equal(dipAt(200), 1);
  assert.equal(dipAt(460), 0);
  assert.equal(dipAt(Infinity), 0);
});
