import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  addDays,
  buildCalendarMonth,
  buildWeightScale,
  buildWeightSeries,
  clampSleepTarget,
  computeBudgetMeter,
  calorieColour,
  computeCalorieBalanceBar,
  computeSleepBarHeight,
  sleepBarColour,
  sleepTileColour,
  formatDateKey,
  formatRelativeDay,
  formatReached,
  formatSleep,
  formatWeight,
  formatWeightValue,
  formatWeightEntry,
  holdTier,
  isPulledShut,
  readPull,
  nextCalendarView,
  rippleCrossMs,
  buildStepsHills,
  stepsShade,
  clampStepsTarget,
  groupTyped,
  formatStepsShort,
  stepValue,
  getCalorieStatus,
  getSleepStatus,
  getGraphWindow,
  groupBars,
  yearIfOld,
  getLatestReading,
  describeSleepTimes,
  describeWeighIn,
  formatClock,
  detentValue,
  detentRaw,
  getSleepTimes,
  minutesAsleep,
  getStartingValue,
  parseLogInput,
  timeWeighIn,
  parseSavedState,
  sanitizeEntries,
  sanitizeSettings,
  mergeMissingEntries,
  mergeSettings,
  parseHeight,
  toFeet,
  splitWeightRuns,
  upsertEntry,
  PHOTO_KINDS,
  fitWithin,
  photoKey,
  readJpegCameraInfo,
  shouldMirrorSelfie,
} from '../scale-core.js';

test('date key math handles month and year boundaries cleanly', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(formatDateKey(new Date(2026, 11, 19, 8, 30)), '2026-12-19');
});

test('weight formatting and rounding work cleanly in kg', () => {
  assert.equal(formatWeightValue(75.04), '75.0');
  assert.equal(formatWeightValue(null), '—');
  assert.equal(formatWeight(74.24), '74.24 kg');
  assert.equal(formatWeight(74.2), '74.20 kg');
  assert.equal(formatWeight(74), '74.00 kg');
  assert.equal(formatWeight(74.256), '74.26 kg');
  assert.equal(formatWeightEntry(74.2), '74.20');
  assert.equal(formatWeightEntry(74.256), '74.26');
  assert.equal(formatWeightEntry(null), '');
  assert.equal(parseLogInput('weight', '74.25').patch.weightKg, 74.25);
  assert.equal(parseLogInput('weight', '74,25').patch.weightKg, 74.25);
  assert.equal(formatWeight(null), '—');
});

test('calorie formatting and status classification', () => {
  assert.deepEqual([1899, 1900, 2000, 2100, 2101].map((kcal) => getCalorieStatus(kcal, 2000)), ['under', 'on', 'on', 'on', 'over']);
  assert.equal(getCalorieStatus(null, 2000), 'none');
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

test('buildWeightSeries returns actual logged entries and bounds that hold them', () => {
  const entries = {
    '2026-12-15': { weightKg: 76.0, calories: 1900 },
    '2026-12-17': { weightKg: 75.0, calories: 2200 },
    '2026-12-19': { weightKg: 74.9 },
  };
  const series = buildWeightSeries(entries, '2026-12-19', 14, 2000);
  assert.equal(series.days.length, 14);
  assert.equal(series.loggedWeightCount, 3);
  assert.equal(series.latestKey, '2026-12-19');
  assert.equal(series.latestWeightKg, 74.9);
  assert.ok(series.minKg <= 74.9 && series.maxKg >= 76.0);
});

test('calendar month builder produces Monday-first grid with status flags', () => {
  const entries = {
    '2026-12-01': { calories: 1900, weightKg: 75.0 },
    '2026-12-02': { calories: 2300, weightKg: 75.2 },
    '2026-12-19': { calories: 1800, weightKg: 74.1 },
  };
  const cal = buildCalendarMonth(entries, 2026, 11, '2026-12-19', 2000);
  assert.equal(cal.title, 'December 2026');
  assert.equal(cal.cells.length, 42);
  const nov = buildCalendarMonth(entries, 2026, 10, '2026-12-19', 2000);
  assert.equal(nov.cells.length, 42);
  assert.equal(cal.cells[0].dateKey, '2026-11-30');
  assert.equal(cal.cells[1].dateKey, '2026-12-01');
  assert.equal(cal.cells[1].status, 'on');
  assert.equal(cal.cells[2].status, 'over');
  assert.equal(cal.cells[2].calorieColour, 'var(--over-dark)');
  assert.equal(cal.cells[3].calorieColour, null);
});

test('1.89.0: a day fills up: dark green, full green within 100 kcal, then dark, middle and full red', () => {
  const colours = (...days) => days.map((kcal) => calorieColour(kcal, 2000));
  assert.deepEqual(colours(0, 1899), ['var(--ok-dark)', 'var(--ok-dark)']);
  assert.deepEqual(colours(1900, 2100), ['var(--ok)', 'var(--ok)']);
  assert.deepEqual(colours(2101, 2300), ['var(--over-dark)', 'var(--over-dark)']);
  assert.deepEqual(colours(2301, 2500), ['var(--over-mid)', 'var(--over-mid)']);
  assert.deepEqual(colours(2501, 5000), ['var(--over)', 'var(--over)']);
  assert.equal(calorieColour(null, 2000), null);
});

test('the count under the month says how many logged days reached the target', () => {
  const entries = {
    '2026-11-30': { calories: 1500, sleepHours: 9 }, // on the grid, but another month's
    '2026-12-01': { calories: 2000, sleepHours: 7.5 },
    '2026-12-02': { calories: 2101 },
    '2026-12-03': { calories: 1200, sleepHours: 7.25 },
    '2026-12-05': { calories: 2100 },
    '2026-12-04': { weightKg: 74.2 },
  };
  const cells = (month, sleepTarget, today = '2026-12-19') => buildCalendarMonth(entries, 2026, month, today, 2000, sleepTarget).cells;
  assert.equal(formatReached(cells(11, 8), 'calories'), '2 of 4 on target');
  // Today waits while it is under the target, and counts once it reaches it or goes over
  assert.equal(formatReached(cells(11, 8, '2026-12-03'), 'calories'), '2 of 3 on target');
  assert.equal(formatReached(cells(11, 8, '2026-12-02'), 'calories'), '2 of 4 on target');
  assert.equal(formatReached(cells(11, 8), 'sleep', { sleepTargetHours: 8 }), '0 of 2 met 8h');
  assert.equal(formatReached(cells(11, 7.5), 'sleep', { sleepTargetHours: 7.5 }), '1 of 2 met 7h30');
  assert.equal(formatReached(cells(9, 8), 'calories'), '');
});

test('sanitizeSettings preserves a valid calorieTarget while dropping legacy fields', () => {
  const clean = sanitizeSettings({
    unit: 'lb',
    look: 'retro',
    detailLevel: 'low',
    calorieTarget: 2150,
    rangeDays: 90,
    showSleepOnGraph: true,
  });
  assert.deepEqual(clean, { calorieTarget: 2150, sleepTargetHours: 8, stepsTarget: 10000, calendarView: 'calories', graphDays: 14, stepsOverlay: false, heightCm: null, heightUnit: 'cm' });
  assert.deepEqual(sanitizeSettings({ calorieTarget: 100 }), {
    calorieTarget: 2000,
    sleepTargetHours: 8,
    stepsTarget: 10000,
    calendarView: 'calories',
    graphDays: 14,
    stepsOverlay: false,
    heightCm: null,
    heightUnit: 'cm',
  });
});

test('1.179.0: a height reads the same whichever unit it was typed in', () => {
  assert.deepEqual(toFeet(180), { ft: 5, inch: 11 });
  assert.deepEqual(toFeet(182.5), { ft: 6, inch: 0 }, 'never 5 ft 12 in');
  assert.deepEqual(parseHeight('cm', { cm: '180' }), { status: 'ok', heightCm: 180 });
  assert.deepEqual(parseHeight('ft', { ft: '6', inch: '' }), { status: 'ok', heightCm: 182.9 });
  for (let inches = 36; inches <= 98; inches += 1) {
    const typed = { ft: String(Math.floor(inches / 12)), inch: String(inches % 12) };
    const { ft, inch } = toFeet(parseHeight('ft', typed).heightCm);
    assert.deepEqual({ ft: String(ft), inch: String(inch) }, typed);
  }
  assert.equal(parseHeight('cm', { cm: ' ' }).status, 'empty');
  for (const cm of ['89', '251', '1.8', 'tall']) assert.equal(parseHeight('cm', { cm }).status, 'invalid', cm);
  for (const [ft, inch] of [['5', '12'], ['', '11'], ['9', '0'], ['2', '11']]) assert.equal(parseHeight('ft', { ft, inch }).status, 'invalid');
});

test('1.179.0: a height is kept in the settings, and a restore fills in only a missing one', () => {
  assert.equal(sanitizeSettings({ heightCm: 180.34 }).heightCm, 180.3);
  for (const bad of ['180', 20, 900, NaN, null]) assert.equal(sanitizeSettings({ heightCm: bad }).heightCm, null);
  assert.equal(sanitizeSettings({ heightUnit: 'ft' }).heightUnit, 'ft');
  assert.equal(sanitizeSettings({ heightUnit: 'm' }).heightUnit, 'cm');
  const phone = sanitizeSettings({ calorieTarget: 1800 });
  const backup = sanitizeSettings({ calorieTarget: 2200, heightCm: 170, heightUnit: 'ft' });
  assert.deepEqual(mergeSettings(phone, backup, false), { ...phone, heightCm: 170, heightUnit: 'ft' });
  assert.deepEqual(mergeSettings({ ...phone, heightCm: 165 }, backup, false), { ...phone, heightCm: 165 });
  assert.deepEqual(mergeSettings(phone, backup, true), backup);
  assert.equal(mergeSettings({ ...phone, heightCm: 165 }, phone, true).heightCm, 165);
});

test('the sleep target keeps whole quarter hours between 4 and 12', () => {
  assert.equal(sanitizeSettings({ sleepTargetHours: 7.5 }).sleepTargetHours, 7.5);
  assert.equal(sanitizeSettings({ sleepTargetHours: '6.75' }).sleepTargetHours, 6.75);
  assert.equal(sanitizeSettings({}).sleepTargetHours, 8);
  assert.equal(sanitizeSettings({ sleepTargetHours: 'soon' }).sleepTargetHours, 8);
  assert.equal(clampSleepTarget(7.1), 7);
  assert.equal(clampSleepTarget(2), 4);
  assert.equal(clampSleepTarget(13), 12);
});

test('sleep formatting, upsertEntry sleepHours, and sleep counts work cleanly', () => {
  assert.equal(formatSleep(7.5), '7h 30m');
  assert.equal(formatSleep(8.0), '8h');
  assert.equal(formatSleep(null), '—');
  assert.equal(formatSleep(7.17), '7h 10m');
  assert.equal(formatSleep(6.999), '7h');

  let entries = {};
  entries = upsertEntry(entries, '2026-12-18', { sleepHours: 6.5 });
  entries = upsertEntry(entries, '2026-12-19', { weightKg: 74.5, sleepHours: 8.0 });
  assert.deepEqual(entries['2026-12-18'], { sleepHours: 6.5 });
  assert.deepEqual(entries['2026-12-19'], { weightKg: 74.5, sleepHours: 8 });

  const series = buildWeightSeries(entries, '2026-12-19', 14, 2000);
  assert.equal(series.loggedSleepCount, 2);

  entries = upsertEntry(entries, '2026-12-18', { sleepHours: null });
  assert.equal(entries['2026-12-18'], undefined);
});

test('computeBudgetMeter maps under, exact, and over states accurately', () => {
  const empty = computeBudgetMeter(null, 2000);
  assert.deepEqual(empty, { isEmpty: true, isOver: false, statusText: '' });

  const half = computeBudgetMeter(1000, 2000);
  assert.deepEqual(half, { isEmpty: false, isOver: false, statusText: '1,000 kcal under' });

  const exact = computeBudgetMeter(2000, 2000);
  assert.deepEqual(exact, { isEmpty: false, isOver: false, statusText: 'Right on target' });

  // On target is within 100 kcal either way, so this stays green
  const close = computeBudgetMeter(2100, 2000);
  assert.deepEqual(close, { isEmpty: false, isOver: false, statusText: '100 kcal over' });

  const over = computeBudgetMeter(2250, 2000);
  assert.deepEqual(over, { isEmpty: false, isOver: true, statusText: '250 kcal over' });
});

test('computeCalorieBalanceBar scales surplus upward and deficit downward proportionally', () => {
  assert.equal(computeCalorieBalanceBar(null, 2000, 600, 14).kind, 'empty');

  const exact = computeCalorieBalanceBar(2000, 2000, 600, 14);
  assert.equal(exact.kind, 'exact');
  assert.equal(exact.direction, 0);

  const smallUnder = computeCalorieBalanceBar(1900, 2000, 600, 14);
  const bigUnder = computeCalorieBalanceBar(1400, 2000, 600, 14);
  assert.equal(smallUnder.kind, 'below');
  assert.equal(smallUnder.direction, -1);
  assert.equal(bigUnder.kind, 'below');
  assert.ok(bigUnder.height > smallUnder.height && bigUnder.height === 14);

  const over = computeCalorieBalanceBar(2300, 2000, 600, 14);
  assert.equal(over.kind, 'above');
  assert.equal(over.direction, 1);
  assert.equal(over.height, 7);
});

test('1.12.1: damaged or malformed saved data is detected instead of treated as empty', () => {
  assert.equal(parseSavedState('{"settings":{},"entries":{"2026-12-01":'), null);
  assert.equal(parseSavedState(null), null);
  assert.equal(parseSavedState('[]'), null);

  const good = { settings: { calorieTarget: 1900 }, entries: { '2026-12-01': { weightKg: 74.2, calories: 1800, sleepHours: 7.5 } } };
  const parsed = parseSavedState(JSON.stringify(good));
  assert.deepEqual(parsed.entries, good.entries);
  assert.equal(parsed.settings.calorieTarget, 1900);

  assert.deepEqual(
    sanitizeEntries({
      '2026-12-01': { weightKg: 'heavy', calories: 1800 },
      '2026-13-45': { weightKg: 74 },
      'not-a-date': { weightKg: 74 },
      '2026-12-02': null,
      '2026-12-03': { sleepHours: 90 },
    }),
    { '2026-12-01': { calories: 1800 } },
  );
});

test('1.12.1: typed log values are read the same way for every tab', () => {
  assert.deepEqual(parseLogInput('weight', ' 73,5 '), { status: 'ok', patch: { weightKg: 73.5 } });
  assert.deepEqual(parseLogInput('calories', '1,900'), { status: 'ok', patch: { calories: 1900 } });
  assert.deepEqual(parseLogInput('calories', '0'), { status: 'ok', patch: { calories: 0 } });
  for (const mode of ['weight', 'calories']) assert.equal(parseLogInput(mode, '  ').status, 'empty');
  for (const [mode, text] of [['weight', '745'], ['weight', 'abc'], ['calories', '1900.5'], ['calories', '90000']]) {
    assert.equal(parseLogInput(mode, text).status, 'invalid', `${mode} ${text}`);
  }
});

test('1.13.0: the graph follows the calendar month and always includes the selected day', () => {
  const at = (viewYear, viewMonth, selectedKey) => {
    const w = getGraphWindow({ todayKey: '2026-12-22', viewYear, viewMonth, selectedKey });
    return [w.startKey, w.endKey, w.days, w.isCurrent];
  };
  assert.deepEqual(at(2026, 11), ['2026-12-09', '2026-12-22', 14, true]);
  assert.deepEqual(at(2026, 11, '2026-12-15'), ['2026-12-09', '2026-12-22', 14, true]);
  assert.deepEqual(at(2026, 11, '2026-12-03'), ['2026-12-01', '2026-12-22', 22, true]);
  assert.deepEqual(at(2026, 11, '2026-11-30'), ['2026-11-30', '2026-12-22', 23, true]);
  assert.deepEqual(at(2026, 10), ['2026-11-01', '2026-11-30', 30, false]);
  assert.deepEqual(at(2026, 10, '2026-12-02'), ['2026-11-01', '2026-12-02', 32, false]);
  assert.deepEqual(at(2024, 1), ['2024-02-01', '2024-02-29', 29, false]);
  // Early in a month the two weeks reach back into the previous one
  const early = getGraphWindow({ todayKey: '2027-01-02', viewYear: 2027, viewMonth: 0 });
  assert.deepEqual([early.startKey, early.endKey, early.days], ['2026-12-20', '2027-01-02', 14]);
});

test('1.76.0: the graph shows the chosen number of days, and its label is always true', () => {
  const at = (graphDays, viewYear, viewMonth, selectedKey) => {
    const w = getGraphWindow({ todayKey: '2026-12-25', viewYear, viewMonth, selectedKey, graphDays });
    return [w.startKey, w.endKey, w.days, w.monthName];
  };
  assert.deepEqual(at(14, 2026, 11), ['2026-12-12', '2026-12-25', 14, null]);
  assert.deepEqual(at('month', 2026, 11), ['2026-12-01', '2026-12-25', 25, null]);
  assert.deepEqual(at(30, 2026, 11), ['2026-11-26', '2026-12-25', 30, null]);
  assert.deepEqual(at(90, 2026, 11), ['2026-09-27', '2026-12-25', 90, null]);
  assert.deepEqual(at(365, 2026, 11), ['2025-12-26', '2026-12-25', 365, null]);
  // A picked day inside the range changes nothing; one before it shows the month so far
  assert.deepEqual(at(14, 2026, 11, '2026-12-20'), ['2026-12-12', '2026-12-25', 14, null]);
  assert.deepEqual(at(14, 2026, 11, '2026-12-03'), ['2026-12-01', '2026-12-25', 25, 'December']);
  // An earlier month is shown whole, whatever the range
  assert.deepEqual(at(90, 2026, 10), ['2026-11-01', '2026-11-30', 30, 'November']);
  assert.deepEqual(at(30, 2026, 10), ['2026-11-01', '2026-11-30', 30, 'November']);
});

test('1.77.0: All goes back to the first day logged, and never shows less than two weeks', () => {
  const all = (firstKey) => {
    const w = getGraphWindow({ todayKey: '2026-12-25', viewYear: 2026, viewMonth: 11, graphDays: 'all', firstKey });
    return [w.startKey, w.days, w.monthName];
  };
  assert.deepEqual(all('2025-08-13'), ['2025-08-13', 500, null]);
  assert.deepEqual(all('2026-12-23'), ['2026-12-12', 14, null]);
  assert.deepEqual(all(undefined), ['2026-12-12', 14, null]);
});

test('1.77.0: long graphs get a bar for every 7, 28 or 91 days, the average of the days logged', () => {
  const days = (n, day = () => ({ calories: 2000, calorieTarget: 2100, sleepHours: 8 })) => Array.from({ length: n }, (_, i) => day(i));
  assert.equal(groupBars(days(90)).size, 1);
  assert.deepEqual(groupBars(days(2)).bars[1], { from: 1, to: 1, calories: 2000, calorieTarget: 2100, sleepHours: 8 });
  // 365 days are 52 weeks and a day, and the day joins the week beside it
  const year = groupBars(days(365));
  assert.deepEqual([year.size, year.bars.length, year.bars[0].from, year.bars[0].to, year.bars[51].from, year.bars[51].to], [7, 52, 0, 7, 358, 364]);
  assert.deepEqual([groupBars(days(1400)).size, groupBars(days(3000)).size, groupBars(days(20000)).size], [28, 91, 91]);
  // Only days with something logged count, and a week with nothing has no bar
  const { bars } = groupBars(days(140, (i) => ({ calories: i === 139 ? 1800 : i === 135 ? 2100 : null, sleepHours: null })));
  assert.deepEqual([bars[19].calories, bars[19].sleepHours, bars[18].calories], [1950, null, null]);
});

test('1.77.0: a date from long ago says its year', () => {
  assert.equal(yearIfOld('2025-12-26', '2026-12-25'), ' 2025');
  assert.equal(yearIfOld('2026-12-30', '2027-01-05'), '');
});

test('1.76.0: only a range the menu offers is kept', () => {
  for (const graphDays of [14, 30, 90, 365, 'all']) assert.equal(sanitizeSettings({ graphDays }).graphDays, graphDays);
  // 7 was on the menu in 1.76.0
  for (const graphDays of [undefined, 7, 15, '30', null]) assert.equal(sanitizeSettings({ graphDays }).graphDays, 14);
});

test('1.14.0: sleep bars start at zero and use one fixed scale', () => {
  assert.equal(computeSleepBarHeight(null, 48), 0);
  assert.equal(computeSleepBarHeight(8, 48), 32);
  assert.equal(computeSleepBarHeight(4, 48), 16);
  assert.equal(computeSleepBarHeight(15, 48), 48);
});

test('1.43.0: a sleep bar is grey to dark blue by how close the night came, and the sleep blue once met', () => {
  assert.equal(sleepBarColour(null, 8), null);
  assert.equal(sleepBarColour(3, 8), '#212121');
  assert.equal(sleepBarColour(4, 8), '#212121');
  assert.equal(sleepBarColour(5.6, 8), '#12354e');
  assert.equal(sleepBarColour(6.5, 8), '#395f85');
  assert.equal(sleepBarColour(7.2, 8), '#5a82b3');
  assert.equal(sleepBarColour(7.95, 8), '#5a82b3');
  assert.equal(sleepBarColour(8, 8), null);
  assert.equal(sleepBarColour(9, 8), null);
  // The same rule as the calendar: met to the minute
  assert.equal(sleepBarColour(7.5, 7.5), null);
});

test('1.79.0: a short night on the calendar has its bar\'s colour, and is red under half the target', () => {
  assert.equal(sleepTileColour(null, 8), null);
  assert.equal(sleepTileColour(3 + 55 / 60, 8), null);
  assert.equal(sleepTileColour(3.75, 7.5), '#212121');
  for (const hours of [4, 4.5, 5.6, 6.5, 7.2, 7.95, 8, 9]) assert.equal(sleepTileColour(hours, 8), sleepBarColour(hours, 8));
  const cal = buildCalendarMonth({ '2026-12-01': { sleepHours: 3 }, '2026-12-02': { sleepHours: 5.6 }, '2026-12-03': { sleepHours: 8 } }, 2026, 11, '2026-12-22', 2000, 8);
  const days = cal.cells.filter((c) => c.sleepHours !== null).map((c) => [c.sleepStatus, c.sleepColour]);
  assert.deepEqual(days, [['missed', null], ['missed', '#12354e'], ['met', null]]);
});

test('1.14.2: weigh-ins are split into runs of days in a row and the gaps between them', () => {
  const at = (...days) => days.map((i) => ({ i }));
  const { solid, gaps, alone } = splitWeightRuns(at(0, 1, 2, 4, 7, 8));
  assert.deepEqual(solid.map((run) => run.map((p) => p.i)), [[0, 1, 2], [7, 8]]);
  assert.deepEqual(gaps.map((run) => run.map((p) => p.i)), [[2, 4], [4, 7]]);
  assert.deepEqual(alone.map((p) => p.i), [4]);
  // Where a day is too narrow to see, only longer gaps count
  assert.deepEqual(splitWeightRuns(at(0, 1, 5, 20), 7).solid.map((run) => run.map((p) => p.i)), [[0, 1, 5]]);
  assert.deepEqual(splitWeightRuns([]), { solid: [], gaps: [], alone: [] });
});

test('1.14.3: the weight scale uses round, even steps', () => {
  assert.deepEqual(buildWeightScale(73.8, 74.9).ticks, [73.5, 74, 74.5, 75]);
  assert.deepEqual(buildWeightScale(74, 74).ticks, [73.6, 73.8, 74, 74.2, 74.4]);
  assert.deepEqual(buildWeightScale(68, 81).ticks, [65, 70, 75, 80, 85]);
  for (const [low, high] of [[73.1, 73.2], [60, 60.9], [71.3, 78.8], [55, 120], [20, 400], [Infinity, -Infinity]]) {
    const { minKg, maxKg, ticks } = buildWeightScale(low, high);
    assert.ok(ticks.length >= 3 && ticks.length <= 10, `${low} to ${high}: ${ticks}`);
    if (Number.isFinite(low)) assert.ok(minKg <= low && maxKg >= high, `${low} to ${high}: ${ticks}`);
  }
});

test('1.15.2: the top reading comes from one day and says which', () => {
  const entries = {
    '2026-12-01': { weightKg: 75, sleepHours: 7 },
    '2026-12-20': { weightKg: 74 },
    '2026-12-21': { sleepHours: 6 },
  };
  assert.deepEqual(getLatestReading(entries, null, '2026-12-22'), { dateKey: '2026-12-20', weightKg: 74 });
  assert.equal(getLatestReading(entries, '2026-11-01', '2026-11-30'), null);
  assert.equal(getLatestReading({ '2026-12-21': { sleepHours: 6 } }, null, '2026-12-22'), null);
  assert.equal(formatRelativeDay('2026-12-22', '2026-12-22'), 'Today');
  assert.equal(formatRelativeDay('2026-12-21', '2026-12-22'), 'Yesterday');
  assert.equal(formatRelativeDay('2026-12-13', '2026-12-22'), 'Sun, 13 Dec');
  assert.equal(formatRelativeDay('2024-12-24', '2026-12-22'), 'Tue, 24 Dec 2024');
});

test('the calendar sleep view marks nights that reach the sleep target', () => {
  assert.equal(getSleepStatus(8, 8), 'met');
  assert.equal(getSleepStatus(8.25, 8), 'met');
  assert.equal(getSleepStatus(7 + 59 / 60, 8), 'missed');
  assert.equal(getSleepStatus(null, 8), 'none');
  const cal = buildCalendarMonth(
    { '2026-12-01': { sleepHours: 7.5 }, '2026-12-02': { sleepHours: 7 }, '2026-12-03': { calories: 1900 } },
    2026, 11, '2026-12-22', 2000, 7.5,
  );
  const byKey = Object.fromEntries(cal.cells.map((c) => [c.dateKey, c]));
  assert.equal(byKey['2026-12-01'].sleepStatus, 'met');
  assert.equal(byKey['2026-12-02'].sleepStatus, 'missed');
  assert.equal(byKey['2026-12-03'].sleepStatus, 'none');
  assert.equal(byKey['2026-12-03'].status, 'on');
  assert.equal(sanitizeSettings({ calendarView: 'sleep' }).calendarView, 'sleep');
  assert.equal(sanitizeSettings({ calendarView: 'steps' }).calendarView, 'steps');
  assert.equal(sanitizeSettings({ calendarView: 'weight' }).calendarView, 'calories');
});

test('1.191.0: a day of steps is one of five shades of the steps target, the lightest once it is reached', () => {
  assert.deepEqual([0, 3999, 4000, 5999, 6000, 7999, 8000, 9999, 10000, 40000].map((n) => stepsShade(n)), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.deepEqual([2999, 3000, 7499, 7500].map((n) => stepsShade(n, 7500)), [1, 2, 4, 5]);
  assert.equal(stepsShade(undefined), null, 'a day without steps stays grey');
  const entries = { '2026-12-01': { steps: 8200 }, '2026-12-02': { calories: 1900 }, '2026-12-03': { steps: 4000 }, '2026-12-22': { steps: 900 } };
  const month = (target) => buildCalendarMonth(entries, 2026, 11, '2026-12-22', 2000, 8, target).cells;
  const byKey = Object.fromEntries(month(8000).map((c) => [c.dateKey, c]));
  assert.equal(byKey['2026-12-01'].stepsColour, 'var(--steps-5)');
  assert.equal(byKey['2026-12-02'].stepsColour, null);
  assert.equal(formatReached(month(8000), 'steps', { stepsTarget: 8000 }), '1 of 2 reached 8k steps', 'today waits until it gets there');
  assert.equal(formatReached(month(900), 'steps', { stepsTarget: 900 }), '3 of 3 reached 0.9k steps');
  assert.equal(formatReached(buildCalendarMonth({}, 2026, 11, '2026-12-22').cells, 'steps'), '');
  assert.deepEqual(['calories', 'sleep', 'steps'].map(nextCalendarView), ['sleep', 'steps', 'calories']);
});

test('1.191.0: the steps target keeps whole hundreds between 1,000 and 50,000', () => {
  assert.deepEqual([7540, 200, 90000, NaN, '9000', undefined].map(clampStepsTarget), [7500, 1000, 50000, 10000, 10000, 10000]);
  assert.equal(sanitizeSettings({ stepsTarget: 8500 }).stepsTarget, 8500);
  assert.equal(sanitizeSettings({}).stepsTarget, 10000, 'settings saved before there was one');
  assert.deepEqual([10000, 7500, 12300].map(formatStepsShort), ['10k', '7.5k', '12.3k']);
});

test('1.190.0: the steps behind the weight line are each day as it was, only where steps were logged', () => {
  const days = (steps) => steps.map((v) => ({ steps: v }));
  assert.deepEqual(
    buildStepsHills(days([null, 5000, null, null, 8000, null, null, null, 9000])),
    [[{ i: 1, steps: 5000 }, { i: 4, steps: 8000 }], [{ i: 8, steps: 9000 }]],
    'four days apart are two hills',
  );
  const year = Array.from({ length: 365 }, (_, i) => (i % 2 ? 12000 : 6000));
  assert.deepEqual(buildStepsHills(days(year)), [year.map((steps, i) => ({ i, steps }))], 'no averages over a year either');
  assert.deepEqual(buildStepsHills(days(Array(400).fill(null))), []);
  assert.equal(sanitizeSettings({ stepsOverlay: true }).stepsOverlay, true);
  assert.equal(sanitizeSettings({ stepsOverlay: 'yes' }).stepsOverlay, false);
});

test('1.16.0: an empty day starts from the last value before it', () => {
  const entries = { '2026-12-10': { weightKg: 75 }, '2026-12-15': { weightKg: 74 }, '2026-12-16': { calories: 1900 } };
  assert.equal(getStartingValue(entries, 'weightKg', '2026-12-22'), 74);
  assert.equal(getStartingValue(entries, 'weightKg', '2026-12-12'), 75);
  assert.equal(getStartingValue(entries, 'weightKg', '2026-12-01'), 75);
  assert.equal(getStartingValue(entries, 'sleepHours', '2026-12-22'), null);
});

test('1.41.1: the weight dial holds at the weight it opened on', () => {
  assert.equal(detentValue(7870, 7870, 2.5), 7870);
  assert.equal(detentValue(7872.5, 7870, 2.5), 7870);
  assert.equal(detentValue(7867.5, 7870, 2.5), 7870);
  assert.equal(detentValue(7874, 7870, 2.5), 7871.5);
  assert.equal(detentValue(7864, 7870, 2.5), 7866.5);
  assert.equal(detentValue(7864, null, 2.5), 7864);
  for (const v of [7860, 7869, 7870, 7871, 7900]) assert.equal(detentValue(detentRaw(v, 7870, 2.5), 7870, 2.5), v);
});

test('1.38.0: the bedtime ring keeps bed and wake times beside the hours', () => {
  assert.equal(minutesAsleep(23 * 60 + 30, 7 * 60 + 15), 465);
  assert.equal(minutesAsleep(60, 8 * 60), 420);
  assert.equal(minutesAsleep(420, 420), 0);
  assert.equal(formatClock(23 * 60 + 30), '11:30\u00a0PM');
  assert.equal(formatClock(1440 + 65), '1:05\u00a0AM');
  assert.equal(formatClock(0), '12:00\u00a0AM', 'midnight');
  assert.equal(formatClock(12 * 60), '12:00\u00a0PM', 'noon');
  assert.equal(formatClock(11 * 60 + 59.6), '12:00\u00a0PM', 'rounded before the half is chosen');
  let entries = upsertEntry({}, '2026-12-22', { sleepHours: 7.75, sleepBed: 1410, sleepWake: 435 });
  assert.deepEqual(entries['2026-12-22'], { sleepHours: 7.75, sleepBed: 1410, sleepWake: 435 });
  // Clearing the hours clears the times; times alone, or one without the other, are dropped
  assert.deepEqual(upsertEntry(entries, '2026-12-22', { sleepHours: null }), {});
  assert.deepEqual(upsertEntry({}, '2026-12-22', { weightKg: 75, sleepBed: 1410, sleepWake: 435 })['2026-12-22'], { weightKg: 75 });
  assert.deepEqual(upsertEntry({}, '2026-12-22', { sleepHours: 7, sleepBed: 1410 })['2026-12-22'], { sleepHours: 7 });
  assert.deepEqual(upsertEntry({}, '2026-12-22', { sleepHours: 7, sleepBed: 1440, sleepWake: 7.5 })['2026-12-22'], { sleepHours: 7 });
  // Undo of a save puts each field back as it was, times included
  assert.deepEqual(upsertEntry(entries, '2026-12-22', { sleepHours: 6, sleepBed: null, sleepWake: null })['2026-12-22'], { sleepHours: 6 });
  assert.deepEqual(sanitizeEntries({ '2026-12-22': { sleepHours: 7.75, sleepBed: 1410, sleepWake: 435 } }), entries);
  // Restoring a backup brings a night's times with its hours, and never over the phone's own
  const merged = mergeMissingEntries({ '2026-12-21': { sleepHours: 6 } }, { '2026-12-21': { sleepHours: 8, sleepBed: 1380, sleepWake: 420 }, ...entries });
  assert.deepEqual(merged.entries['2026-12-21'], { sleepHours: 6 });
  assert.deepEqual(merged.entries['2026-12-22'], entries['2026-12-22']);
});

test('1.38.0: the bedtime ring opens on the night before when the day has none', () => {
  const entries = {
    '2026-12-18': { sleepHours: 6.5 },
    '2026-12-20': { sleepHours: 7.75, sleepBed: 1410, sleepWake: 435 },
    '2026-12-21': { sleepHours: 8 },
  };
  assert.deepEqual(getSleepTimes(entries, '2026-12-20'), { bed: 1410, wake: 435 });
  // Hours without times end at the usual wake time
  assert.deepEqual(getSleepTimes(entries, '2026-12-21'), { bed: 435 - 480 + 1440, wake: 435 });
  // An empty day opens on the last night with times
  assert.deepEqual(getSleepTimes(entries, '2026-12-23'), { bed: 1410, wake: 435 });
  // Before any times: the last hours logged, ending at 07:00
  assert.deepEqual(getSleepTimes({ '2026-12-18': { sleepHours: 6.5 } }, '2026-12-19'), { bed: 30, wake: 420 });
  assert.deepEqual(getSleepTimes({}, '2026-12-19', 8), { bed: 1380, wake: 420 });
  assert.deepEqual(describeSleepTimes(1410, 435, '2026-12-23', '2026-12-23'), { bedDay: 'Last night', wakeDay: 'This morning' });
  assert.deepEqual(describeSleepTimes(30, 480, '2026-12-22', '2026-12-23'), { bedDay: 'Monday night', wakeDay: 'Tuesday morning' });
  assert.deepEqual(describeSleepTimes(780, 900, '2026-12-23', '2026-12-23'), { bedDay: 'Today', wakeDay: 'Today' });
});

test('1.21.0: photos are keyed by day and kind, and shrink to 1080 px without enlarging', () => {
  assert.deepEqual([...PHOTO_KINDS], ['body', 'face']);
  assert.equal(photoKey('2026-12-22', 'face'), '2026-12-22/face');
  assert.deepEqual(fitWithin(3024, 4032, 1080), { width: 810, height: 1080 });
  assert.deepEqual(fitWithin(4032, 3024, 1080), { width: 1080, height: 810 });
  assert.deepEqual(fitWithin(640, 480, 1080), { width: 640, height: 480 });
  assert.deepEqual(fitWithin(10000, 5, 1080), { width: 1080, height: 1 });
});

test('1.24.1: a selfie taken just now is turned to match the preview; library and back camera photos are not', () => {
  const front = readJpegCameraInfo(fs.readFileSync('tests/fixtures/front-camera.jpg'));
  const back = readJpegCameraInfo(fs.readFileSync('tests/fixtures/back-camera.jpg'));
  assert.deepEqual(front, { takenAt: '2026:12:22 20:15:03', lensModel: 'iPhone 15 front camera 2.69mm f/1.9' });
  assert.match(back.lensModel, /back/);
  const justAfter = new Date(2026, 11, 22, 20, 15, 40);
  assert.equal(shouldMirrorSelfie(front, justAfter), true);
  assert.equal(shouldMirrorSelfie(back, justAfter), false);
  assert.equal(shouldMirrorSelfie(front, new Date(2026, 11, 22, 21, 0, 0)), false, 'picked from the library later');
  assert.equal(shouldMirrorSelfie({}, justAfter), false);
  assert.deepEqual(readJpegCameraInfo(new Uint8Array([1, 2, 3])), {});
  assert.deepEqual(readJpegCameraInfo(fs.readFileSync('tests/fixtures/scale-backup-v1.zip')), {});
});

test('hold to step grows like holding delete, and bigger steps land on round numbers', () => {
  assert.equal(holdTier(0), 0);
  assert.equal(holdTier(1999), 0);
  assert.equal(holdTier(2000), 1);
  assert.equal(holdTier(9000), 2);
  assert.equal(stepValue(1234, 1, 10, false, 0, 25000), 1244);
  assert.equal(stepValue(1244, 1, 100, true, 0, 25000), 1300);
  assert.equal(stepValue(1300, 1, 100, true, 0, 25000), 1400);
  assert.equal(stepValue(1244, -1, 100, true, 0, 25000), 1200);
  assert.equal(stepValue(1200, -1, 100, true, 0, 25000), 1100);
  assert.equal(stepValue(5, -1, 10, false, 0, 25000), 0);
  assert.equal(stepValue(24990, 1, 500, true, 0, 25000), 25000);
});

test('a finger on a card pulls it only when it goes down more than sideways', () => {
  assert.equal(readPull(0, 10), 'wait'); // may still be a tap
  assert.equal(readPull(6, 7), 'wait');
  assert.equal(readPull(0, 11), 'pull');
  assert.equal(readPull(-9, 12), 'pull');
  assert.equal(readPull(12, 12), 'other');
  assert.equal(readPull(14, 3), 'other');
  assert.equal(readPull(0, -20), 'other');
});

test('a pulled card closes far enough down or on a flick, and not on the way back up', () => {
  const pull = { dy: 0, travel: 0, speed: 0, height: 800, room: 600, isHeader: false };
  assert.equal(isPulledShut({ ...pull, dy: 100, travel: 110 }), false);
  assert.equal(isPulledShut({ ...pull, dy: 111, travel: 121 }), true);
  assert.equal(isPulledShut({ ...pull, dy: 90, travel: 100, height: 300 }), true); // a low card
  assert.equal(isPulledShut({ ...pull, dy: 200, travel: 210, speed: -0.6 }), false);
  assert.equal(isPulledShut({ ...pull, dy: 20, travel: 35, speed: 1 }), false); // a brush
  assert.equal(isPulledShut({ ...pull, dy: 20, travel: 35, speed: 1, isHeader: true }), true);
  assert.equal(isPulledShut({ ...pull, dy: 35, travel: 45, speed: 1 }), true);
  assert.equal(isPulledShut({ ...pull, dy: 35, travel: 45, speed: 0.2 }), false);
  // From Done, 44 px above the bottom of the screen
  assert.equal(isPulledShut({ ...pull, dy: 15, travel: 25, speed: 1, room: 44 }), true);
  assert.equal(isPulledShut({ ...pull, dy: 28, travel: 38, room: 44 }), true);
});

test('1.83.0: a weigh-in keeps the time of day it was saved at, beside its weight', () => {
  const morning = new Date(2026, 11, 25, 7, 10);
  assert.equal(timeWeighIn({}, '2026-12-25', morning), 430);
  assert.equal(timeWeighIn({ '2026-12-25': { calories: 400 } }, '2026-12-25', new Date(2026, 11, 25, 0, 0)), 0);
  // A past day filled in later has no time, also just after midnight
  assert.equal(timeWeighIn({}, '2026-12-24', morning), null);
  assert.equal(timeWeighIn({}, '2026-12-24', new Date(2026, 11, 25, 0, 1)), null);
  // Correcting a weight keeps its time, on the day and later; one saved without a time stays without
  const entries = upsertEntry({}, '2026-12-25', { weightKg: 75, weighedAt: 430 });
  assert.equal(timeWeighIn(entries, '2026-12-25', new Date(2026, 11, 25, 21, 0)), 430);
  assert.equal(timeWeighIn(entries, '2026-12-25', new Date(2026, 11, 27, 9, 0)), 430);
  assert.equal(timeWeighIn({ '2026-12-25': { weightKg: 75 } }, '2026-12-25', morning), null);

  assert.deepEqual(entries['2026-12-25'], { weightKg: 75, weighedAt: 430 });
  assert.deepEqual(upsertEntry(entries, '2026-12-25', { calories: 1900 })['2026-12-25'], { weightKg: 75, weighedAt: 430, calories: 1900 });
  // Clearing the weight clears its time; a time alone or out of range is dropped
  assert.deepEqual(upsertEntry(entries, '2026-12-25', { weightKg: null }), {});
  assert.deepEqual(upsertEntry({}, '2026-12-25', { calories: 1900, weighedAt: 430 })['2026-12-25'], { calories: 1900 });
  for (const weighedAt of [1440, -1, 7.5, '430', null]) {
    assert.deepEqual(sanitizeEntries({ '2026-12-25': { weightKg: 75, weighedAt } }), { '2026-12-25': { weightKg: 75 } });
  }
  assert.deepEqual(sanitizeEntries(entries), entries);
  // Restoring a backup brings the time with its weight, and never beside the phone's own weight
  const backup = { ...entries, '2026-12-24': { weightKg: 76, weighedAt: 500, calories: 1800 } };
  const merged = mergeMissingEntries({ '2026-12-24': { weightKg: 75.5 } }, backup);
  assert.deepEqual(merged.entries, { '2026-12-24': { weightKg: 75.5, calories: 1800 }, ...entries });
});

test('1.83.0: the Weight tab says when the last weigh-in was, until the day has its own', () => {
  const at = (weighedAt) => ({ weightKg: 75, ...(weighedAt === undefined ? {} : { weighedAt }) });
  const say = (entries, dateKey = '2026-12-25') => describeWeighIn(entries, dateKey, '2026-12-25');
  assert.equal(say({}), '');
  assert.equal(say({ '2026-12-24': at() }), '');
  assert.equal(say({ '2026-12-24': at(430) }), 'Yesterday you weighed in at 7:10\u00a0AM.');
  // Days without a time are passed over. 21 December 2026 is a Monday
  assert.equal(say({ '2026-12-21': at(425), '2026-12-24': at() }), 'On Monday you weighed in at 7:05\u00a0AM.');
  assert.equal(say({ '2026-12-19': at(425) }), 'On Saturday you weighed in at 7:05\u00a0AM.');
  assert.equal(say({ '2026-12-18': at(425) }), 'On 18 December you weighed in at 7:05\u00a0AM.');
  assert.equal(say({ '2025-12-18': at(425) }), 'On 18 December 2025 you weighed in at 7:05\u00a0AM.');
  // Once weighed in, the day's own time; a day whose time isn't known says nothing
  assert.equal(say({ '2026-12-24': at(430), '2026-12-25': at(441) }), 'You weighed in at 7:21\u00a0AM.');
  assert.equal(say({ '2026-12-24': at(430), '2026-12-25': at() }), '');
  assert.equal(say({ '2026-12-23': at(425), '2026-12-24': at(430) }, '2026-12-24'), 'You weighed in at 7:10\u00a0AM.');
  assert.equal(say({ '2026-12-23': at(425) }, '2026-12-24'), '');
});

test('1.166.1: the ripple crosses the month quicker the more days change', () => {
  const ms = (changed) => Math.round(rippleCrossMs(changed));
  // Up to 7 days, the crossing of 24 December
  assert.deepEqual([0, 1, 7].map(ms), [190, 190, 190]);
  assert.deepEqual([8, 14, 15, 22, 31].map(ms), [184, 160, 157, 143, 131]);
  // Never slower with one more day, and never a flash: a full month still takes over 100 ms
  for (let n = 1; n <= 31; n += 1) assert.ok(rippleCrossMs(n) <= rippleCrossMs(n - 1) && rippleCrossMs(n) > 100);
});

test('1.180.0: steps are read, kept beside the rest of the day, and restored where missing', () => {
  assert.deepEqual(parseLogInput('steps', '12,345'), { status: 'ok', patch: { steps: 12345 } });
  assert.equal(parseLogInput('steps', '200001').status, 'invalid');
  assert.equal(parseLogInput('steps', '80.5').status, 'invalid');
  const day = '2026-12-25';
  const both = upsertEntry({ [day]: { weightKg: 70 } }, day, { steps: 9000 });
  assert.deepEqual(both[day], { weightKg: 70, steps: 9000 });
  assert.deepEqual(upsertEntry({}, day, { steps: 9000 })[day], { steps: 9000 }, 'a day with steps alone is kept');
  assert.deepEqual(upsertEntry({ [day]: { steps: 9000 } }, day, { steps: null }), {});
  assert.deepEqual(upsertEntry({}, day, { steps: -1 }), {});
  assert.deepEqual(mergeMissingEntries({ [day]: { weightKg: 70 } }, both).entries[day], both[day]);
  assert.equal(mergeMissingEntries({ [day]: { steps: 1 } }, both).entries[day].steps, 1);
});

test('1.181.1: each day is judged against its own target, and a bar for a week by the average of its logged days', () => {
  const entries = { '2026-03-02': { calories: 2160 }, '2026-03-03': { calories: 2160 } };
  const targetOn = (key) => (key === '2026-03-02' ? 2150 : 2000);
  const { cells } = buildCalendarMonth(entries, 2026, 2, '2026-03-10', targetOn);
  const status = (key) => cells.find((cell) => cell.dateKey === key).status;
  assert.deepEqual([status('2026-03-02'), status('2026-03-03')], ['on', 'over']);

  const { days } = buildWeightSeries(entries, '2026-03-03', 2, targetOn);
  assert.deepEqual(days.map((d) => d.calorieTarget), [2150, 2000]);

  const week = Array.from({ length: 140 }, (_, i) => ({ calories: i >= 138 ? 2000 : null, calorieTarget: i === 139 ? 2300 : i === 138 ? 2100 : 9999, sleepHours: null }));
  assert.equal(groupBars(week).bars.at(-1).calorieTarget, 2200);
});

test('a number gets its commas while it is typed, and the cursor stays by its digit', () => {
  const typed = (text, caret = text.length, how) => { const g = groupTyped(text, caret, how); return g && `${g.text.slice(0, g.caret)}|${g.text.slice(g.caret)}`; };
  assert.deepEqual(['', '1', '100', '1000', '1,0000', '1234567'].map((t) => typed(t)), ['|', '1|', '100|', '1,000|', '10,000|', '1,234,567|']);
  assert.equal(typed('15,000', 2), '15|,000', 'typed in the middle');
  assert.equal(typed('190,000', 2), '19|0,000');
  assert.equal(typed('1,00', 4, { before: '1,000', inputType: 'deleteContentBackward' }), '100|');
  assert.equal(typed('1000', 1, { before: '1,000', inputType: 'deleteContentBackward' }), '|000', 'a comma goes with the digit before it');
  assert.equal(typed('12500', 2, { before: '12,500', inputType: 'deleteContentBackward' }), '1|,500');
  assert.equal(typed('12500', 2, { before: '12,500', inputType: 'deleteContentForward' }), '1,2|00');
  assert.equal(typed('2000', 1), '2|,000', 'another first digit');
  assert.equal(typed('0'), '0|');
  assert.equal(typed('19.5'), null, 'left for the field to refuse');
});
