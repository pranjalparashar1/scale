import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOLD_PX, amountAt, createDial, placeOf, rawOf, rulerOf } from '../food-dial.js';
import { COMMON_FOODS } from '../food-common.js';
import { TYPED_FOOD, formatAmount } from '../food-core.js';

test('1.62.0: the ruler has a number at round amounts, far enough apart to read', () => {
  assert.deepEqual(rulerOf({ u: 'g', s: 5 }), { step: 5, tick: 10, every: 10 });
  assert.deepEqual(rulerOf({ u: 'g', s: 25, w: 25 }), { step: 25, tick: 10, every: 4 });
  assert.deepEqual(rulerOf({ u: 'ml', s: 50, a: 200 }), { step: 10, tick: 10, every: 10 });
  assert.deepEqual(rulerOf({ u: 'egg', s: 1 }), { step: 1, tick: 48, every: 1 });
  assert.deepEqual(rulerOf({ u: 'slice', s: 0.5 }), { step: 0.5, tick: 48, every: 2 });
  for (const [id, food] of Object.entries(COMMON_FOODS)) {
    const { tick, every } = rulerOf(food);
    assert.ok(tick * every >= 40, id);
  }
});

test('1.62.0: a place on the ruler means the nearest step, or an amount logged before between two steps', () => {
  const ruler = rulerOf({ u: 'g', s: 5 });
  assert.equal(amountAt(ruler, 100, []), 50);
  assert.equal(amountAt(ruler, 104, []), 50);
  assert.equal(amountAt(ruler, 106, []), 55);
  assert.equal(amountAt(ruler, 124, [62]), 62);
  assert.equal(amountAt(ruler, 121, [62]), 60);
  // Never nothing, and never more than an amount may be
  assert.equal(amountAt(ruler, -50, []), 5);
  assert.equal(amountAt(ruler, 99999, []), 5000);
  // Less than one step only if that is what was logged
  assert.equal(amountAt(ruler, 4, [2]), 2);
});

test('1.62.0: the ruler stands still under a finger at each stop, and never goes back', () => {
  const holds = [100, 124];
  assert.equal(placeOf(90, holds), 90);
  assert.equal(placeOf(100, holds), 100);
  assert.equal(placeOf(100 + HOLD_PX, holds), 100);
  assert.equal(placeOf(100 + HOLD_PX + 5, holds), 105);
  assert.equal(placeOf(124 + HOLD_PX * 2, holds), 124);
  assert.equal(placeOf(124 + HOLD_PX * 2 + 7, holds), 131);
  let last = 0;
  for (let raw = 0; raw < 300; raw += 1) {
    const place = placeOf(raw, holds);
    assert.ok(place >= last && place - last <= 1);
    last = place;
  }
  // A finger that lands anywhere carries on from the same place
  for (const place of [0, 50, 100, 110, 124, 200]) assert.equal(placeOf(rawOf(place, holds), holds), place);
});

test('1.140.1: closed while it glides after a flick, the ruler sets nothing any more', (t) => {
  const frames = new Map();
  let id = 0;
  let now = 0;
  const saved = { raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame };
  globalThis.requestAnimationFrame = (step) => { frames.set(id += 1, step); return id; };
  globalThis.cancelAnimationFrame = (n) => frames.delete(n);
  t.mock.method(performance, 'now', () => now);
  t.after(() => Object.assign(globalThis, { requestAnimationFrame: saved.raf, cancelAnimationFrame: saved.caf }));
  const el = { style: { setProperty() {} }, setAttribute() {}, addEventListener() {} };
  const amounts = [];
  let finger;
  const dial = createDial({ querySelector: () => el }, {
    attachDrag: (host, hx, on) => { finger = on; },
    changed: (amount) => amounts.push(amount),
    text: String,
  });
  const flick = () => {
    dial.open({ u: 'g', s: 5 }, 90, []);
    finger.start(200, 0);
    for (let x = 180; x >= 100; x -= 20) {
      now += 16;
      finger.move(x, 0, { tick() {} });
    }
    finger.end(false);
  };
  const run = () => {
    for (let n = 0; n < 100; n += 1) {
      now += 16;
      const steps = [...frames.values()];
      frames.clear();
      steps.forEach((step) => step(now));
    }
  };

  flick();
  const atLift = amounts.length;
  run();
  assert.ok(amounts.length > atLift, 'left alone it glides on');

  flick();
  const atClose = amounts.length;
  dial.close();
  run();
  assert.equal(amounts.length, atClose);
});

test('the calories typed in turn by 10 kcal, close together like grams', () => {
  assert.deepEqual(rulerOf(TYPED_FOOD), { step: 10, tick: 10, every: 10 });
  assert.equal(formatAmount(TYPED_FOOD, 1200), '1200 kcal');
});
