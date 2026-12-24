// The foods' places in the grid of sixteen the Add food screen had from v1.44.0 to v1.63.0, with no DOM.
import { lastAmounts } from '../food-core.js';

export const GRID_SIZE = 16;

// The grid on a phone with no foods logged yet
export const STARTER_GRID = [
  'egg', 'milk', 'bread', 'butter',
  'rice', 'roti', 'oats', 'curd',
  'paneer', 'chicken-breast', 'dal', 'potato',
  'banana', 'almonds', 'oil', 'sugar',
];

export function getGrid(log) {
  return log.grid ?? STARTER_GRID;
}

const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const GRID_IDLE_DAYS = 14;

// Puts a newly logged food on the grid: in a free place, else in place of a food never logged (from
// the end), else of the one unused the longest if that is over two weeks. Nothing else ever moves.
export function gridWith(log, id, todayKey) {
  const grid = [...getGrid(log)];
  if (grid.includes(id)) return grid;
  const last = lastAmounts(log);
  let at = grid.indexOf(null);
  for (let i = GRID_SIZE - 1; at < 0 && i >= 0; i -= 1) if (!last[grid[i]]) at = i;
  if (at < 0) {
    const oldest = grid.reduce((best, f, i) => (last[f].day < last[grid[best]].day ? i : best), 0);
    if (daysBetween(last[grid[oldest]].day, todayKey) > GRID_IDLE_DAYS) at = oldest;
  }
  if (at >= 0) grid[at] = id;
  return grid;
}
