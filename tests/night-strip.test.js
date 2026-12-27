import test from 'node:test';
import assert from 'node:assert/strict';
import { besideNight, marksFor, moveNight, nightOf, partAt, restView, stretchView, wheelView, wrapClock } from '../night-strip.js';

test('a night runs up to its waking time, whichever side of midnight it began on', () => {
  assert.deepEqual(nightOf(23 * 60, 7 * 60), { bed: -60, wake: 420 });
  assert.deepEqual(nightOf(30, 7 * 60), { bed: 30, wake: 420 });
  assert.equal(wrapClock(-60), 23 * 60);
});

test('an end goes to the nearest 5 minutes and never past the other one', () => {
  const night = { bed: -60, wake: 420 };
  assert.deepEqual(moveNight(night, 'bed', -83), { bed: -85, wake: 420 });
  assert.deepEqual(moveNight(night, 'wake', 432.6), { bed: -60, wake: 435 });
  assert.deepEqual(moveNight(night, 'bed', 600), { bed: 405, wake: 420 }, 'a quarter of an hour at least');
  assert.deepEqual(moveNight(night, 'wake', -300), { bed: -60, wake: -45 });
  assert.equal(moveNight(night, 'wake', 5000).wake, -60 + 24 * 60 - 15, 'and less than a day');
});

test('dragged by its middle the night keeps its length', () => {
  assert.deepEqual(moveNight({ bed: -57, wake: 420 }, 'both', -22), { bed: -20, wake: 457 });
});

test('at rest the whole night is in view, and stretching keeps the minute under the finger', () => {
  const night = { bed: -60, wake: 420 };
  const { from, scale } = restView(night, 326);
  assert.ok((night.bed - from) * scale > 0 && (night.wake - from) * scale < 326);
  for (const share of [0, 0.4, 1]) {
    const view = stretchView(scale, share, 420, 260);
    assert.ok(Math.abs((420 - view.from) * view.scale - 260) < 1e-9);
  }
  assert.ok(Math.abs(stretchView(scale, 1, 420, 260).scale - 1.5) < 1e-9);
});

test('a finger takes the nearer end, the middle, or nothing beside the night', () => {
  assert.equal(partAt(50, 40, 280), 'bed');
  assert.equal(partAt(275, 40, 280), 'wake');
  assert.equal(partAt(160, 40, 280), 'both');
  assert.equal(partAt(2, 40, 280), null);
  assert.equal(partAt(55, 40, 90), 'bed', 'a short sleep still has two ends');
  assert.equal(partAt(85, 40, 90), 'wake');
});

test('names of hours never stand closer than they are wide', () => {
  for (const scale of [0.2, 0.3, 0.5, 0.7, 1, 1.5]) assert.ok(marksFor(scale).named * scale >= 31, `${scale}`);
});

test('on the time wheel the other end stays where it is, and the one being set stays in view', () => {
  const width = 310;
  const night = { bed: -45, wake: 405 };
  const view = restView(night, width);
  const place = (v, minute) => (minute - v.from) * v.scale;
  assert.equal(wheelView(view, { bed: 0, wake: 405 }, 'bed', width), view, 'the bar itself moves');
  for (const [part, still, set] of [['bed', 'wake', { bed: -900, wake: 405 }], ['wake', 'bed', { bed: -45, wake: 1300 }]]) {
    const wider = wheelView(view, set, part, width);
    assert.ok(Math.abs(place(wider, night[still]) - place(view, night[still])) < 1e-9, part);
    const x = place(wider, set[part]);
    assert.ok(x > 5.9 && x < width - 5.9, `${part} at ${x}`);
  }
});

test('on the time wheel the night keeps the day of the end that is not being set', () => {
  const night = { bed: -45, wake: 405 };
  assert.deepEqual(besideNight(nightOf(1395, 1410), night, 'wake'), { bed: -45, wake: -30 });
  assert.deepEqual(besideNight(nightOf(1395, 1125), night, 'wake'), { bed: -45, wake: 1125 });
  assert.deepEqual(besideNight(nightOf(60, 405), night, 'bed'), { bed: 60, wake: 405 });
});
