import assert from 'node:assert/strict';
import test from 'node:test';
import { createLine, isSwipe } from '../food-draw.js';

// The grid's own spacing at 402 px: holes 97 px apart across and 74 px down
const COL = 97;
const ROW = 74;
const holes = Array.from({ length: 16 }, (_, n) => ({ x: (n % 4) * COL + 45, y: Math.floor(n / 4) * ROW + 10 }));
const at = (n, dx = 0, dy = 0) => ({ x: holes[n].x + dx, y: holes[n].y + dy });

// Moves the finger in steps of about px, as touch events arrive
function go(line, from, to, px = 9) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / px));
  for (let i = 1; i <= steps; i += 1) line.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
}
function draw(line, points, px) {
  for (let i = 1; i < points.length; i += 1) go(line, points[i - 1], points[i], px);
}

test('a line takes the holes it reaches and no food it only passes over', () => {
  // 0 to 9 goes over food 4 and 5, but near no hole of theirs
  const line = createLine(holes, 0);
  go(line, at(0), at(9));
  assert.deepEqual(line.end(), [0, 9]);
  // Maggi to butter with rice between them, going round rice's hole
  const round = createLine(holes, 0);
  draw(round, [at(0), at(1, 0, 34), at(2)]);
  assert.deepEqual(round.end(), [0, 2]);
});

test('a fast line across a row still takes every hole on its way', () => {
  for (const px of [4, 9, 40, 150, 400]) {
    const line = createLine(holes, 0);
    go(line, at(0), at(3), px);
    assert.deepEqual(line.end(), [0, 1, 2, 3], `${px} px between touches`);
  }
});

test('crossing a food already on the line on the way to the next one changes nothing', () => {
  // Three in a row: the middle one first, then the left, then back across the middle to the right
  for (const px of [3, 9, 25, 60, 200]) {
    for (const wobble of [0, 8, 15]) {
      const line = createLine(holes, 5);
      draw(line, [at(5), at(4), at(5, 0, wobble), at(6)], px);
      assert.deepEqual(line.end(), [5, 4, 6], `${px} px between touches, ${wobble} px off centre`);
    }
  }
});

test('resting on an earlier food undoes what came after it, still holding', () => {
  const line = createLine(holes, 5);
  draw(line, [at(5), at(4), at(5)]);
  assert.deepEqual(line.picks, [5, 4]);
  assert.equal(line.isVisiting(), true);
  assert.equal(line.rest(), true);
  assert.deepEqual(line.picks, [5]);
  go(line, at(5), at(6));
  assert.deepEqual(line.end(), [5, 6]);
});

test('letting go on an earlier food undoes what came after it too', () => {
  const line = createLine(holes, 0);
  draw(line, [at(0), at(1), at(6), at(1)]);
  assert.deepEqual(line.end(), [0, 1]);
});

test('turning off an earlier food towards another one undoes what came after it', () => {
  // 0, 1, 2, back to 1 and down to 5: food 2 goes
  for (const px of [4, 9, 20]) {
    const line = createLine(holes, 0);
    draw(line, [at(0), at(1), at(2), at(1), at(5)], px);
    assert.deepEqual(line.end(), [0, 1, 5], `${px} px between touches`);
  }
});

test('a line taken back to its first food logs nothing', () => {
  const line = createLine(holes, 0);
  draw(line, [at(0), at(1), at(2), at(0)]);
  assert.deepEqual(line.end(), []);
  const short = createLine(holes, 0);
  go(short, at(0), at(0, 40, 0));
  assert.deepEqual(short.end(), []);
});

test('resting on the food just added, or trembling in it, keeps it', () => {
  const line = createLine(holes, 0);
  go(line, at(0), at(1));
  for (const [dx, dy] of [[4, 2], [-5, 3], [2, -6], [12, 4], [-12, -8]]) line.move(at(1, dx, dy).x, at(1, dx, dy).y);
  assert.equal(line.rest(), false);
  assert.deepEqual(line.end(), [0, 1]);
});

test('the end of the line sits in the hole the finger is in and leans towards one nearby', () => {
  const line = createLine(holes, 0);
  go(line, at(0), at(1, -10, 6));
  assert.deepEqual(line.tip(), holes[1]);
  const near = createLine(holes, 0);
  go(near, at(0), at(5, -30, -4));
  assert.ok(near.tip().x > at(5, -30).x);
});

test('places without a food are never picked', () => {
  const gaps = holes.map((hole, n) => (n === 1 ? null : hole));
  const line = createLine(gaps, 0);
  go(line, at(0), at(2));
  assert.deepEqual(line.end(), [0, 2]);
});

test('a swipe over a hole is told apart from a line drawn from it', () => {
  // A finger that lands at a scrolling speed, read at 60 touches a second
  assert.ok(isSwipe(16, 17));
  assert.ok(isSwipe(40, 34));
  // A line gathers speed from a still finger: 93 px to the next hole in 200 ms is 1, 5 and 14 px in
  assert.ok(!isSwipe(1, 17));
  assert.ok(!isSwipe(5, 34));
  assert.ok(!isSwipe(14, 50));
  // Once the finger has been down for a while, any speed is a line
  assert.ok(!isSwipe(90, 120));
});
