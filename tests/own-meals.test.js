import test from 'node:test';
import assert from 'node:assert/strict';
import { mealName } from '../own-meals.js';
import { emptyFoodLog } from '../food-core.js';

test('a meal without a name goes by its two foods with the most calories', () => {
  const log = emptyFoodLog();
  assert.equal(mealName(log, [['banana', 1], ['oats', 50], ['milk', 250]]), 'Oats and milk');
  // The part before the comma says it, and one food stands alone
  assert.equal(mealName(log, [['dal', 150]]), 'Dal');
  assert.equal(mealName(log, []), '');
});
