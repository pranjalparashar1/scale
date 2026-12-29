import test from 'node:test';
import assert from 'node:assert/strict';
import { WHEEL, joinWeight, middleRow, splitWeight } from '../weight-wheel.js';

test('1.239.0: every weight has its two rows on the wheel and comes back as it was', () => {
  for (const kg of [WHEEL.min, 70.25, 76.33, 104.07, 199.99, WHEEL.max]) assert.equal(joinWeight(...splitWeight(kg)), kg);
  assert.deepEqual(splitWeight(76.05), [76, 5]);
  assert.equal(joinWeight(400, 37), 400, 'never over what can be stored');
});

test('1.239.0: a column that goes round shows the same row in its middle turn', () => {
  assert.equal(middleRow(33, 100, 5), 233);
  assert.equal(middleRow(499, 100, 5), 299);
  assert.equal(middleRow(56, 381, 1), 56, 'the kilograms do not go round');
});
