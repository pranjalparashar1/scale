import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEED_STEP_PX,
  TEAR_THRESHOLD_PX,
  calcFeedPull,
  calcTearStretch,
  isPullOpen,
  isRetractClosed,
  snapFeed,
  scallopGeometry,
} from '../receipt.js';

test('snapFeed quantizes pull distances to discrete printer feed steps', () => {
  assert.equal(FEED_STEP_PX, 3);
  assert.equal(snapFeed(0), 0);
  assert.equal(snapFeed(4), 3);
  assert.equal(snapFeed(5), 6);
  assert.equal(snapFeed(10, 4), 12);
});

test('calcFeedPull snaps within the paper height and applies tension past it', () => {
  assert.equal(calcFeedPull(-15, 300), 0);
  assert.equal(calcFeedPull(0, 300), 0);
  assert.equal(calcFeedPull(61, 300), 60);
  assert.equal(calcFeedPull(300, 300), 300);
  const past = calcFeedPull(340, 300);
  assert.equal(past, 318);
  assert.equal(calcFeedPull(999, 300), 356);
});

test('isPullOpen latches past proportional distance or on a downward flick', () => {
  assert.equal(isPullOpen({ pull: 60, feedH: 300, speed: 0 }), false);
  assert.equal(isPullOpen({ pull: 108, feedH: 300, speed: 0 }), true);
  assert.equal(isPullOpen({ pull: 110, feedH: 500, speed: 0 }), true);
  assert.equal(isPullOpen({ pull: 72, feedH: 180, speed: 0 }), true);
  assert.equal(isPullOpen({ pull: 40, feedH: 300, speed: 0.6 }), true);
  assert.equal(isPullOpen({ pull: 20, feedH: 300, speed: 0.9 }), false);
});

test('calcTearStretch resists downward pulling and crosses the tear threshold', () => {
  assert.equal(TEAR_THRESHOLD_PX, 36);
  assert.equal(calcTearStretch(-20), 0);
  assert.equal(calcTearStretch(0), 0);
  assert.ok(calcTearStretch(40) > 0 && calcTearStretch(40) < TEAR_THRESHOLD_PX);
  assert.ok(calcTearStretch(100) >= TEAR_THRESHOLD_PX);
  assert.equal(calcTearStretch(5000), 72);
});

test('isRetractClosed closes on upward travel or upward flick', () => {
  assert.equal(isRetractClosed({ dy: -40, speed: 0 }), false);
  assert.equal(isRetractClosed({ dy: -80, speed: 0 }), true);
  assert.equal(isRetractClosed({ dy: -30, speed: -0.6 }), true);
  assert.equal(isRetractClosed({ dy: -15, speed: -0.9 }), false);
  assert.equal(isRetractClosed({ dy: 40, speed: 0.5 }), false);
});

test('scallopGeometry fits symmetric notches strictly inside the paper width', () => {
  for (const w of [300, 320, 340, 360, 375]) {
    const { count, step, r } = scallopGeometry(w, 12, 5.5);
    const firstLeft = 0.5 * step - r;
    const lastRight = (count - 0.5) * step + r;
    assert.ok(firstLeft > 0, `width ${w}: left edge ${firstLeft}`);
    assert.ok(lastRight < w, `width ${w}: right edge ${lastRight} exceeds ${w}`);
    assert.ok(Math.abs(firstLeft - (w - lastRight)) < 1e-9, `width ${w}: asymmetric margins`);
  }
});
