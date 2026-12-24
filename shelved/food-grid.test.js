import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMON_FOODS } from '../food-common.js';
import { addItems, emptyFoodLog } from '../food-core.js';
import { GRID_SIZE, STARTER_GRID, getGrid, gridWith } from './food-grid.js';

let serial = 0;
const entry = (f, a) => ({ f, a, m: 0, t: 500, i: `t${(serial += 1)}` });
// As addItems did: a food logged for the first time takes its place on the grid
const logWith = (entries, day = '2026-12-20', log = emptyFoodLog()) => entries.reduce((sum, item) => {
  const next = addItems(sum, day, [item]).log;
  return { ...next, grid: gridWith(next, item.f, day) };
}, log);

test('the grid starts with sixteen everyday foods', () => {
  assert.equal(new Set(STARTER_GRID).size, GRID_SIZE);
  assert.ok(STARTER_GRID.every((id) => COMMON_FOODS[id]));
});

test('a new food takes the place of one never logged, and nothing else moves', () => {
  const start = getGrid(emptyFoodLog());
  let log = logWith([entry('sugar', 5), entry('dates', 24)]);
  const grid = getGrid(log);
  assert.equal(grid[15], 'sugar', 'a logged food keeps its place');
  assert.equal(grid[14], 'dates', 'the last food never logged gives up its place');
  assert.deepEqual(grid.slice(0, 14), start.slice(0, 14));
  // Once every place holds a food in use, a new one waits until one has not been used for two weeks
  log = logWith(grid.map((id) => entry(id, 1)), '2026-12-01', log);
  assert.deepEqual(gridWith(log, 'honey', '2026-12-10'), grid);
  const later = gridWith(log, 'honey', '2026-12-20');
  assert.equal(later.filter((id, i) => id !== grid[i]).length, 1);
  assert.equal(later.includes('sugar') && later.includes('dates'), true, 'foods used since then stay');
});
