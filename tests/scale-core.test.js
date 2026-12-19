import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildCalendarMonth,
  buildWeightSeries,
  computeAccountabilityStats,
  computeBudgetMeter,
  computeTrendMap,
  diffDays,
  formatCalorieDelta,
  formatCompactCalories,
  formatDateKey,
  formatWeight,
  formatWeightDelta,
  fromDisplayWeight,
  generateDemoEntries,
  getCalorieStatus,
  getPromptFocus,
  parseImportedState,
  sanitizeSettings,
  serializeState,
  toDisplayWeight,
  upsertEntry,
} from '../scale-core.js';

test('date key math handles month and year boundaries cleanly', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(diffDays('2026-12-10', '2026-12-19'), 9);
  assert.equal(formatDateKey(new Date(2026, 11, 19, 8, 30)), '2026-12-19');
});

test('weight unit conversion round-trips cleanly between kg and lb', () => {
  assert.equal(toDisplayWeight(75.0, 'kg'), 75.0);
  const lb = toDisplayWeight(75.0, 'lb');
  assert.equal(lb, 165.3);
  const backKg = fromDisplayWeight(lb, 'lb');
  assert.ok(Math.abs(backKg - 75.0) < 0.05);
  assert.equal(formatWeight(74.24, 'kg'), '74.2 kg');
  assert.equal(formatWeightDelta(-0.42, 'kg'), '−0.4 kg');
  assert.equal(formatWeightDelta(0.01, 'kg'), '0.0 kg');
});

test('calorie formatting and status classification', () => {
  assert.equal(getCalorieStatus(1950, 2000), 'on');
  assert.equal(getCalorieStatus(2000, 2000), 'on');
  assert.equal(getCalorieStatus(2001, 2000), 'over');
  assert.equal(getCalorieStatus(null, 2000), 'none');
  assert.equal(formatCompactCalories(1860), '1.9k');
  assert.equal(formatCompactCalories(850), '850');
  assert.equal(formatCalorieDelta(-150), '−150');
  assert.equal(formatCalorieDelta(240), '+240');
});

test('upsertEntry merges partial updates and prunes empty days', () => {
  let entries = {};
  entries = upsertEntry(entries, '2026-12-19', { weightKg: 74.2 });
  assert.deepEqual(entries['2026-12-19'], { weightKg: 74.2 });

  entries = upsertEntry(entries, '2026-12-19', { calories: 1850 });
  assert.deepEqual(entries['2026-12-19'], { weightKg: 74.2, calories: 1850 });

  entries = upsertEntry(entries, '2026-12-19', { weightKg: null });
  assert.deepEqual(entries['2026-12-19'], { calories: 1850 });

  entries = upsertEntry(entries, '2026-12-19', { calories: null });
  assert.equal(entries['2026-12-19'], undefined);
});

test('time-aware EMA trend smooths daily spikes and computes 7-day delta', () => {
  const entries = {
    '2026-12-10': { weightKg: 76.0 },
    '2026-12-11': { weightKg: 75.8 },
    '2026-12-12': { weightKg: 75.6 },
    '2026-12-13': { weightKg: 75.5 },
    '2026-12-14': { weightKg: 75.4 },
    '2026-12-15': { weightKg: 75.2 },
    '2026-12-16': { weightKg: 75.1 },
    '2026-12-17': { weightKg: 75.0 },
    '2026-12-18': { weightKg: 75.6 }, // sudden water spike
    '2026-12-19': { weightKg: 74.9 },
  };
  const trendMap = computeTrendMap(entries, '2026-12-19');
  assert.ok(trendMap.get('2026-12-18') < 75.6, 'trend should dampen single-day water spike');

  const series = buildWeightSeries(entries, '2026-12-19', 14, 2000);
  assert.equal(series.days.length, 14);
  assert.equal(series.latestKey, '2026-12-19');
  assert.equal(series.latestWeightKg, 74.9);
  assert.ok(series.weekDeltaKg < 0, '7-day trend delta should be negative on downward trend');
  assert.ok(series.projectedKg !== null && series.projectedKg < series.latestTrendKg, 'projectedKg should extend downward trend');
  assert.ok(series.projectedKg >= series.minKg && series.projectedKg <= series.maxKg, 'projectedKg must fit within chart bounds');
});

test('accountability stats evaluate completed days in morning and include today once logged', () => {
  const entries = {
    '2026-12-13': { calories: 1900 },
    '2026-12-14': { calories: 1800 },
    '2026-12-15': { calories: 2200 },
    '2026-12-16': { calories: 1950 },
    '2026-12-17': { calories: 1850 },
    '2026-12-18': { calories: 1900 },
    '2026-12-19': { weightKg: 74.2 }, // morning weight logged, night calories pending
  };

  const morningStats = computeAccountabilityStats(entries, '2026-12-19', 2000);
  assert.equal(morningStats.windowEnd, '2026-12-18');
  assert.equal(morningStats.loggedCount, 6);
  assert.equal(morningStats.onTargetCount, 5);
  assert.equal(morningStats.overCount, 1);
  assert.equal(morningStats.netBalance, -400);
  assert.equal(morningStats.loggingStreak, 7);
  assert.equal(morningStats.onTargetStreak, 3);

  const nightEntries = upsertEntry(entries, '2026-12-19', { calories: 1900 });
  const nightStats = computeAccountabilityStats(nightEntries, '2026-12-19', 2000);
  assert.equal(nightStats.windowEnd, '2026-12-19');
  assert.equal(nightStats.loggedCount, 7);
  assert.equal(nightStats.onTargetStreak, 4);
});

test('calendar month builder produces Monday-first grid with accurate monthly summary', () => {
  const entries = {
    '2026-12-01': { calories: 1900, weightKg: 75.0 },
    '2026-12-02': { calories: 2300, weightKg: 75.2 },
    '2026-12-19': { calories: 1800, weightKg: 74.1 },
  };
  const cal = buildCalendarMonth(entries, 2026, 11, '2026-12-19', 2000);
  assert.equal(cal.title, 'December 2026');
  assert.ok(cal.cells.length === 35 || cal.cells.length === 42);
  // Dec 1, 2026 is a Tuesday, so index 0 should be Nov 30 (Monday)
  assert.equal(cal.cells[0].dateKey, '2026-11-30');
  assert.equal(cal.cells[1].dateKey, '2026-12-01');
  assert.equal(cal.summary.loggedDays, 3);
  assert.equal(cal.summary.onTargetDays, 2);
  assert.equal(cal.summary.overDays, 1);
  assert.equal(cal.summary.netBalance, 0);
});

test('time-of-day prompt focus prioritizes weight in morning and calories at night', () => {
  const morning = new Date(2026, 11, 19, 8, 0);
  const evening = new Date(2026, 11, 19, 20, 0);
  assert.equal(getPromptFocus(morning, null), 'weight');
  assert.equal(getPromptFocus(morning, { weightKg: 74.2 }), 'calories');
  assert.equal(getPromptFocus(evening, null), 'calories');
  assert.equal(getPromptFocus(evening, { calories: 1900 }), 'weight');
  assert.equal(getPromptFocus(evening, { weightKg: 74.2, calories: 1900 }), 'done');
});

test('sanitizeSettings normalizes legacy look and unit to classic kg while preserving calorie target', () => {
  const clean = sanitizeSettings({ unit: 'lb', look: 'retro', calorieTarget: 2150, rangeDays: 90 });
  assert.equal(clean.unit, 'kg');
  assert.equal(clean.look, 'classic');
  assert.equal(clean.calorieTarget, 2150);
  assert.equal(clean.rangeDays, 90);
  assert.equal(clean.detailLevel, 'low');
  assert.equal(sanitizeSettings({ detailLevel: 'medium' }).detailLevel, 'medium');
  assert.equal(sanitizeSettings({ detailLevel: 'high' }).detailLevel, 'high');
  assert.equal(sanitizeSettings({ detailLevel: 'invalid' }).detailLevel, 'low');
});

test('computeBudgetMeter places target line at 80% and maps under, exact, and over states accurately', () => {
  const empty = computeBudgetMeter(null, 2000);
  assert.equal(empty.isEmpty, true);
  assert.equal(empty.fillScale, 0);
  assert.equal(empty.targetFraction, 0.8);

  const half = computeBudgetMeter(1000, 2000);
  assert.equal(half.isOver, false);
  assert.ok(Math.abs(half.fillScale - 0.4) < 1e-6);
  assert.equal(half.statusText, '1,000 kcal under');

  const exact = computeBudgetMeter(2000, 2000);
  assert.equal(exact.isOver, false);
  assert.ok(Math.abs(exact.fillScale - 0.8) < 1e-6);
  assert.equal(exact.statusText, 'Right on target');

  const over = computeBudgetMeter(2250, 2000);
  assert.equal(over.isOver, true);
  assert.ok(Math.abs(over.fillScale - 0.9) < 1e-6);
  assert.equal(over.statusText, '250 kcal over');

  const capped = computeBudgetMeter(3500, 2000);
  assert.equal(capped.isOver, true);
  assert.equal(capped.fillScale, 1);
});
