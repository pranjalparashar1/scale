import test from 'node:test';
import assert from 'node:assert/strict';
import { placePop, readPop } from '../day-pop.js';

test('1.238.0: a held day says whether there is something to edit or to log', () => {
  const today = '2026-12-28';
  assert.deepEqual(readPop({ weightKg: 70 }, '2026-12-24', today), { sign: 'edit', words: 'Edit 24 Dec' });
  assert.deepEqual(readPop({ steps: 0 }, today, today), { sign: 'edit', words: 'Edit today' });
  assert.deepEqual(readPop(undefined, '2026-12-22', today), { sign: 'log', words: 'Log 22 Dec' });
  assert.deepEqual(readPop({ calories: 1800 }, today, today), { sign: 'log', words: 'Log today' }); // food has its own page
  assert.equal(readPop({ sleepHours: 7 }, '2025-12-24', today).words, 'Edit 24 Dec 2025');
});

test('1.238.0: it stands over its day, but never past the margins', () => {
  assert.equal(placePop(200, 160, 402, 16), 120);
  assert.equal(placePop(35, 160, 402, 16), 16);
  assert.equal(placePop(367, 160, 402, 16), 226);
});
