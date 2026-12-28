import test from 'node:test';
import assert from 'node:assert/strict';
import { firstYear } from '../year-grid.js';

test('the year view goes back to the first year with anything in it', () => {
  assert.equal(firstYear({ '2026-12-01': {}, '2024-03-09': {}, '2025-01-01': {} }, 2026), 2024);
});

test('with nothing logged earlier it stays at the year of the month in view', () => {
  assert.equal(firstYear({}, 2026), 2026);
  assert.equal(firstYear({ '2026-12-01': {} }, 2023), 2023);
});
