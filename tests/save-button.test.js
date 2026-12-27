import test from 'node:test';
import assert from 'node:assert/strict';
import { strokeAt } from '../save-button.js';

test('1.199.0: a stroke goes from the plus to the tick and may overshoot', () => {
  const stroke = [[[12, 4], [12, 20]], [[20, 8], [10, 16]]];
  assert.deepEqual(strokeAt(stroke, 0), stroke[0]);
  assert.deepEqual(strokeAt(stroke, 1), stroke[1]);
  assert.deepEqual(strokeAt(stroke, 0.5), [[16, 6], [11, 18]]);
  assert.equal(strokeAt(stroke, 1.5)[0][0], 24);
});
