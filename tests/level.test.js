import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, downOf, holdOf, lineAt } from '../level.js';

const near = (hold, lean, roll) => {
  assert.ok(Math.abs(hold.lean - lean) < 0.01 && Math.abs(hold.roll - roll) < 0.01, JSON.stringify(hold));
};
const upright = { lean: 0, roll: 0 };

test('1.171.0: how far the phone leans and is turned comes from the sensor', () => {
  near(holdOf(downOf(90, 0)), 0, 0);
  near(holdOf(downOf(70, 0)), 20, 0); // the top away
  near(holdOf(downOf(100, 0)), -10, 0); // the top closer
  near(holdOf(downOf(0, 0)), 90, 0); // on the table
  near(holdOf([Math.sin(0.2), -Math.cos(0.2), 0]), 0, 0.2 / (Math.PI / 180)); // turned right, so down is to the right
});

test('1.171.0: nothing jumps where the sensor’s own angles do, just past upright', () => {
  // The same hold written two ways: past 90 the sensor may turn the other two angles round instead
  near(holdOf(downOf(89.99, 40)), 0.0077, 0.0064);
  near(holdOf(downOf(90.01, 40)), -0.0077, -0.0064);
});

test('1.171.0: on its side, level is level with the screen as it has turned', () => {
  near(holdOf([-1, 0, 0], 90), 0, 0);
  near(holdOf([1, 0, 0], -90), 0, 0);
  near(holdOf([1, 0, 0], 270), 0, 0);
});

test('1.171.0: lying flat, which way it is turned is left out', () => {
  assert.equal(holdOf([0.1, 0.05, -0.99]).roll, 0);
});

test('1.171.0: right within 2 degrees both ways, and wrong again only past 3', () => {
  const at = (lean, roll, was) => compare({ lean, roll }, { lean: 14, roll: 0 }, was);
  assert.equal(at(15.9, -1.9).isRight, true);
  assert.equal(at(16.5, 0).isRight, false);
  assert.equal(at(14, 2.5).isRight, false);
  const was = at(14, 0);
  assert.equal(at(16.5, 0, was).isRight, true);
  assert.equal(at(17.1, 0, was).isRight, false);
  assert.equal(compare({ lean: 0, roll: 179 }, { lean: 0, roll: -180 }).isRight, true);
});

test('1.171.0: far off, a sentence says which way to go, about the larger of the two', () => {
  assert.match(compare({ lean: 30, roll: 5 }, upright).hint, /towards you/);
  assert.match(compare({ lean: -30, roll: 5 }, upright).hint, /away from you/);
  assert.match(compare({ lean: 5, roll: 30 }, upright).hint, /left/);
  assert.match(compare({ lean: 5, roll: -30 }, upright).hint, /right/);
  const off = compare({ lean: 10, roll: 0 }, upright);
  assert.equal(off.hint, '');
  assert.notEqual(compare({ lean: 10, roll: 0 }, upright, { hint: 'x' }).hint, ''); // stays a little longer
});

test('1.171.0: the lines are the horizon: down as the front camera looks up, up with the back one', () => {
  const off = compare({ lean: 20, roll: 8 }, upright);
  assert.deepEqual(lineAt(off, false), { rise: 17, slant: -8 });
  assert.deepEqual(lineAt(off, true), { rise: -17, slant: -8 });
  assert.equal(lineAt({ lean: 90, roll: 0 }, false).rise, 38);
  assert.deepEqual(lineAt({ lean: 1, roll: 1, isRight: true }, false), { rise: 0, slant: 0 });
});
