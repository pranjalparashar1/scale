export const KG_TO_LB = 2.20462262185;
export const DEFAULT_SETTINGS = Object.freeze({
  unit: 'kg',
  calorieTarget: 2000,
  look: 'classic',
  rangeDays: 30,
  showTrend: false,
  showCalNumbers: false,
});

const VALID_LOOKS = new Set(['classic', 'night', 'retro']);
const VALID_UNITS = new Set(['kg', 'lb']);
const VALID_RANGES = new Set([14, 30, 90]);
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey) {
  if (!DATE_KEY_RE.test(dateKey)) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateKey, deltaDays) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKey(d);
}

export function diffDays(startKey, endKey) {
  const a = parseDateKey(startKey);
  const b = parseDateKey(endKey);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatShortDate(dateKey) {
  const d = parseDateKey(dateKey);
  return `${SHORT_WEEKDAYS[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

export function formatAxisDate(dateKey) {
  const d = parseDateKey(dateKey);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

export function formatMonthTitle(year, monthIndex) {
  return `${FULL_MONTHS[monthIndex]} ${year}`;
}

export function roundTo(value, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function toDisplayWeight(weightKg, unit = 'kg') {
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) return null;
  const raw = unit === 'lb' ? weightKg * KG_TO_LB : weightKg;
  return roundTo(raw, 1);
}

export function fromDisplayWeight(displayValue, unit = 'kg') {
  if (typeof displayValue !== 'number' || !Number.isFinite(displayValue) || displayValue <= 0) {
    return null;
  }
  const kg = unit === 'lb' ? displayValue / KG_TO_LB : displayValue;
  return roundTo(kg, 2);
}

export function formatWeight(weightKg, unit = 'kg') {
  const val = toDisplayWeight(weightKg, unit);
  if (val === null) return '—';
  return `${val.toFixed(1)} ${unit}`;
}

export function formatWeightValue(weightKg, unit = 'kg') {
  const val = toDisplayWeight(weightKg, unit);
  if (val === null) return '—';
  return val.toFixed(1);
}

export function formatWeightDelta(deltaKg, unit = 'kg') {
  if (typeof deltaKg !== 'number' || !Number.isFinite(deltaKg)) return '—';
  const raw = unit === 'lb' ? deltaKg * KG_TO_LB : deltaKg;
  const rounded = roundTo(raw, 1);
  if (Math.abs(rounded) < 0.05) return `0.0 ${unit}`;
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded).toFixed(1)} ${unit}`;
}

export function formatCalories(kcal) {
  if (typeof kcal !== 'number' || !Number.isFinite(kcal)) return '—';
  return Math.round(kcal).toLocaleString('en-US');
}

export function formatCompactCalories(kcal) {
  if (typeof kcal !== 'number' || !Number.isFinite(kcal)) return '';
  const rounded = Math.round(kcal);
  if (rounded >= 1000) {
    const k = rounded / 1000;
    return `${k.toFixed(1)}k`;
  }
  return String(rounded);
}

export function formatCalorieDelta(delta) {
  if (typeof delta !== 'number' || !Number.isFinite(delta)) return '—';
  const rounded = Math.round(delta);
  if (rounded === 0) return '0';
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded).toLocaleString('en-US')}`;
}

export function getCalorieStatus(calories, target) {
  if (typeof calories !== 'number' || !Number.isFinite(calories)) return 'none';
  if (calories <= target) return 'on';
  return 'over';
}

export function computeBudgetMeter(calories, target = 2000) {
  const safeTarget = Number.isFinite(target) && target > 0 ? Math.round(target) : DEFAULT_SETTINGS.calorieTarget;
  const targetFraction = 0.8; // Target line sits at 80% of track; remaining 20% shows overshoot up to 125%
  const trackMax = safeTarget / targetFraction;
  const targetText = `Target ${formatCalories(safeTarget)} kcal`;

  if (calories === null || calories === undefined || !Number.isFinite(calories)) {
    return {
      fillScale: 0,
      targetFraction,
      isOver: false,
      isEmpty: true,
      statusText: 'Enter calories',
      targetText,
    };
  }

  const val = Math.max(0, Math.round(calories));
  const diff = val - safeTarget;
  const fillScale = Math.min(1, Math.max(0, val / trackMax));
  const isOver = diff > 0;
  let statusText;
  if (diff < 0) {
    statusText = `${formatCalories(Math.abs(diff))} kcal under`;
  } else if (diff === 0) {
    statusText = 'Right on target';
  } else {
    statusText = `${formatCalories(diff)} kcal over`;
  }

  return {
    fillScale,
    targetFraction,
    isOver,
    isEmpty: false,
    statusText,
    targetText,
  };
}

export function sanitizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const unit = 'kg';
  const look = 'classic';
  const rangeDays = VALID_RANGES.has(Number(src.rangeDays))
    ? Number(src.rangeDays)
    : DEFAULT_SETTINGS.rangeDays;
  const parsedTarget = Number(src.calorieTarget);
  const calorieTarget =
    Number.isFinite(parsedTarget) && parsedTarget >= 800 && parsedTarget <= 8000
      ? Math.round(parsedTarget)
      : DEFAULT_SETTINGS.calorieTarget;

  const showTrend = Boolean(src.showTrend);
  const showCalNumbers = Boolean(src.showCalNumbers);
  return { unit, look, rangeDays, calorieTarget, showTrend, showCalNumbers };
}

export function upsertEntry(entries, dateKey, patch) {
  if (!DATE_KEY_RE.test(dateKey)) return { ...entries };
  const next = { ...entries };
  const prev = next[dateKey] ? { ...next[dateKey] } : {};

  if ('weightKg' in patch) {
    if (patch.weightKg === null || patch.weightKg === undefined) {
      delete prev.weightKg;
    } else if (typeof patch.weightKg === 'number' && Number.isFinite(patch.weightKg) && patch.weightKg > 0) {
      prev.weightKg = roundTo(patch.weightKg, 2);
    }
  }

  if ('calories' in patch) {
    if (patch.calories === null || patch.calories === undefined) {
      delete prev.calories;
    } else if (typeof patch.calories === 'number' && Number.isFinite(patch.calories) && patch.calories >= 0) {
      prev.calories = Math.round(patch.calories);
    }
  }

  if (prev.weightKg === undefined && prev.calories === undefined) {
    delete next[dateKey];
  } else {
    next[dateKey] = prev;
  }
  return next;
}

/**
 * Computes a time-aware exponential moving average (alpha = 0.25 per day)
 * across all chronological weight entries up to endDateKey.
 */
export function computeTrendMap(entries, endDateKey) {
  const keys = Object.keys(entries || {})
    .filter((k) => DATE_KEY_RE.test(k) && k <= endDateKey && typeof entries[k]?.weightKg === 'number')
    .sort();

  const trendByDate = new Map();
  if (keys.length === 0) return trendByDate;

  const baseAlpha = 0.25;
  let prevTrend = entries[keys[0]].weightKg;
  let prevKey = keys[0];
  trendByDate.set(prevKey, roundTo(prevTrend, 2));

  for (let i = 1; i < keys.length; i += 1) {
    const key = keys[i];
    const weight = entries[key].weightKg;
    const gap = Math.max(1, Math.min(7, diffDays(prevKey, key)));
    const alpha = 1 - (1 - baseAlpha) ** gap;
    prevTrend = prevTrend + alpha * (weight - prevTrend);
    trendByDate.set(key, roundTo(prevTrend, 2));
    prevKey = key;
  }

  return trendByDate;
}

export function buildWeightSeries(entries, endDateKey, rangeDays = 30, calorieTarget = 2000) {
  const trendMap = computeTrendMap(entries, endDateKey);
  const startKey = addDays(endDateKey, -(rangeDays - 1));
  const days = [];

  let minKg = Infinity;
  let maxKg = -Infinity;
  let loggedWeightCount = 0;

  for (let i = 0; i < rangeDays; i += 1) {
    const dateKey = addDays(startKey, i);
    const entry = entries?.[dateKey];
    const weightKg = typeof entry?.weightKg === 'number' ? entry.weightKg : null;
    const trendKg = trendMap.has(dateKey) ? trendMap.get(dateKey) : null;
    const calories = typeof entry?.calories === 'number' ? entry.calories : null;
    const calorieStatus = getCalorieStatus(calories, calorieTarget);

    if (weightKg !== null) {
      loggedWeightCount += 1;
      if (weightKg < minKg) minKg = weightKg;
      if (weightKg > maxKg) maxKg = weightKg;
    }
    if (trendKg !== null) {
      if (trendKg < minKg) minKg = trendKg;
      if (trendKg > maxKg) maxKg = trendKg;
    }

    days.push({
      dateKey,
      index: i,
      weightKg,
      trendKg,
      calories,
      calorieStatus,
    });
  }

  // Latest logged weight on or before endDateKey
  const allWeightKeys = Object.keys(entries || {})
    .filter((k) => DATE_KEY_RE.test(k) && k <= endDateKey && typeof entries[k]?.weightKg === 'number')
    .sort();

  const latestKey = allWeightKeys.length > 0 ? allWeightKeys[allWeightKeys.length - 1] : null;
  const latestWeightKg = latestKey ? entries[latestKey].weightKg : null;
  const latestTrendKg = latestKey ? trendMap.get(latestKey) ?? latestWeightKg : null;

  // 7-day trend delta: compare latestTrendKg to trend on or before (latestKey - 7 days)
  let weekDeltaKg = null;
  if (latestKey && latestTrendKg !== null) {
    const refCutoff = addDays(latestKey, -7);
    let refKey = null;
    for (let i = allWeightKeys.length - 1; i >= 0; i -= 1) {
      if (allWeightKeys[i] <= refCutoff) {
        refKey = allWeightKeys[i];
        break;
      }
    }
    if (refKey) {
      weekDeltaKg = roundTo(latestTrendKg - trendMap.get(refKey), 2);
    } else if (allWeightKeys.length >= 2) {
      const firstKey = allWeightKeys[0];
      weekDeltaKg = roundTo(latestTrendKg - trendMap.get(firstKey), 2);
    }
  }

  // 5-day forward trajectory projection from recent 7d EMA velocity
  let projectedKg = null;
  if (latestTrendKg !== null && weekDeltaKg !== null && allWeightKeys.length >= 4) {
    const rawStep = (weekDeltaKg / 7) * 5;
    const clampedStep = Math.max(-1.2, Math.min(1.2, rawStep));
    projectedKg = roundTo(latestTrendKg + clampedStep, 2);
    if (projectedKg < minKg) minKg = projectedKg;
    if (projectedKg > maxKg) maxKg = projectedKg;
  }

  if (!Number.isFinite(minKg) || !Number.isFinite(maxKg)) {
    minKg = 68;
    maxKg = 76;
  } else if (maxKg - minKg < 0.8) {
    const mid = (minKg + maxKg) / 2;
    minKg = roundTo(mid - 0.6, 2);
    maxKg = roundTo(mid + 0.6, 2);
  } else {
    const pad = (maxKg - minKg) * 0.14;
    minKg = roundTo(minKg - pad, 2);
    maxKg = roundTo(maxKg + pad, 2);
  }

  return {
    startKey,
    endDateKey,
    rangeDays,
    days,
    minKg,
    maxKg,
    loggedWeightCount,
    latestKey,
    latestWeightKg,
    latestTrendKg,
    weekDeltaKg,
    projectedKg,
  };
}

export function computeAccountabilityStats(entries, todayKey, calorieTarget = 2000) {
  // Rolling 7-day window: if today has calories logged, include [today-6..today],
  // otherwise evaluate the 7 completed days [today-7..today-1] so mornings don't show false misses.
  const todayHasCal = typeof entries?.[todayKey]?.calories === 'number';
  const windowEnd = todayHasCal ? todayKey : addDays(todayKey, -1);

  let loggedCount = 0;
  let onTargetCount = 0;
  let overCount = 0;
  let totalCalories = 0;
  let netBalance = 0;

  for (let i = 0; i < 7; i += 1) {
    const key = addDays(windowEnd, -i);
    const cal = entries?.[key]?.calories;
    if (typeof cal === 'number' && Number.isFinite(cal)) {
      loggedCount += 1;
      totalCalories += cal;
      netBalance += cal - calorieTarget;
      if (cal <= calorieTarget) onTargetCount += 1;
      else overCount += 1;
    }
  }

  const avgCalories = loggedCount > 0 ? Math.round(totalCalories / loggedCount) : null;

  // Logging streak (consecutive days with either weight or calories logged)
  const hasAny = (k) => {
    const e = entries?.[k];
    return Boolean(e && (typeof e.weightKg === 'number' || typeof e.calories === 'number'));
  };

  let streakStart = hasAny(todayKey) ? todayKey : addDays(todayKey, -1);
  let loggingStreak = 0;
  while (hasAny(streakStart)) {
    loggingStreak += 1;
    streakStart = addDays(streakStart, -1);
    if (loggingStreak > 3650) break;
  }

  // On-target calorie streak
  const isOnTarget = (k) => {
    const cal = entries?.[k]?.calories;
    return typeof cal === 'number' && cal <= calorieTarget;
  };

  let calStart = todayHasCal ? todayKey : addDays(todayKey, -1);
  let onTargetStreak = 0;
  while (isOnTarget(calStart)) {
    onTargetStreak += 1;
    calStart = addDays(calStart, -1);
    if (onTargetStreak > 3650) break;
  }

  return {
    windowEnd,
    loggedCount,
    onTargetCount,
    overCount,
    avgCalories,
    netBalance: Math.round(netBalance),
    loggingStreak,
    onTargetStreak,
  };
}

export function buildCalendarMonth(entries, year, monthIndex, todayKey, calorieTarget = 2000) {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const totalCells = startOffset + daysInMonth <= 35 ? 35 : 42;

  const firstKey = formatDateKey(firstOfMonth);
  const gridStartKey = addDays(firstKey, -startOffset);

  const cells = [];
  let loggedDays = 0;
  let onTargetDays = 0;
  let overDays = 0;
  let netBalance = 0;

  for (let i = 0; i < totalCells; i += 1) {
    const dateKey = addDays(gridStartKey, i);
    const d = parseDateKey(dateKey);
    const inMonth = d.getMonth() === monthIndex && d.getFullYear() === year;
    const isToday = dateKey === todayKey;
    const isFuture = dateKey > todayKey;
    const entry = entries?.[dateKey];
    const weightKg = typeof entry?.weightKg === 'number' ? entry.weightKg : null;
    const calories = typeof entry?.calories === 'number' ? entry.calories : null;
    const status = getCalorieStatus(calories, calorieTarget);
    const delta = calories !== null ? Math.round(calories - calorieTarget) : null;
    const ratio = calories !== null && calorieTarget > 0
      ? Math.min(1.25, calories / calorieTarget)
      : 0;

    if (inMonth && !isFuture && calories !== null) {
      loggedDays += 1;
      netBalance += delta;
      if (status === 'on') onTargetDays += 1;
      else if (status === 'over') overDays += 1;
    }

    cells.push({
      dateKey,
      dayNumber: d.getDate(),
      inMonth,
      isToday,
      isFuture,
      weightKg,
      calories,
      status,
      delta,
      ratio,
    });
  }

  return {
    year,
    monthIndex,
    title: formatMonthTitle(year, monthIndex),
    cells,
    summary: {
      loggedDays,
      onTargetDays,
      overDays,
      netBalance: Math.round(netBalance),
    },
  };
}

export function getPromptFocus(nowDate, todayEntry) {
  const hour = nowDate.getHours();
  const hasWeight = typeof todayEntry?.weightKg === 'number';
  const hasCalories = typeof todayEntry?.calories === 'number';

  if (hasWeight && hasCalories) return 'done';
  if (hour < 15) {
    return hasWeight ? 'calories' : 'weight';
  }
  return hasCalories ? 'weight' : 'calories';
}

export function generateDemoEntries(todayKey, calorieTarget = 2000) {
  const entries = {};
  const totalDays = 40;
  // Deterministic realistic 40-day cut with water fluctuations, weekend surpluses, and 2 skipped logs
  const pattern = [
    { w: 76.4, c: 1920 }, { w: 76.2, c: 1880 }, { w: 76.3, c: 1950 }, { w: 76.0, c: 1840 },
    { w: 75.9, c: 1910 }, { w: 75.8, c: 2320 }, { w: 76.2, c: 2180 }, { w: 76.1, c: 1860 },
    { w: 75.8, c: 1820 }, { w: 75.6, c: 1900 }, { w: 75.7, c: 1940 }, { w: 75.5, c: null },
    { w: 75.4, c: 1890 }, { w: 75.3, c: 1980 }, { w: 75.5, c: 1850 }, { w: 75.2, c: 1810 },
    { w: 75.1, c: 1920 }, { w: 75.0, c: 1870 }, { w: 75.2, c: 2410 }, { w: 75.6, c: 2290 },
    { w: 75.5, c: 1840 }, { w: 75.2, c: 1890 }, { w: 75.0, c: 1860 }, { w: 74.9, c: 1930 },
    { w: 75.0, c: 1880 }, { w: 74.8, c: 1950 }, { w: 74.7, c: null }, { w: 74.8, c: 1910 },
    { w: 74.6, c: 1840 }, { w: 74.5, c: 1870 }, { w: 74.6, c: 1960 }, { w: 74.4, c: 1820 },
    { w: 74.3, c: 2340 }, { w: 74.7, c: 2120 }, { w: 74.5, c: 1850 }, { w: 74.4, c: 1890 },
    { w: 74.2, c: 1840 }, { w: 74.1, c: 1920 }, { w: 74.2, c: 1860 }, { w: 74.0, c: null },
  ];

  const scale = calorieTarget / 2000;
  for (let i = 0; i < totalDays; i += 1) {
    const key = addDays(todayKey, -(totalDays - 1 - i));
    const item = pattern[i];
    const row = {};
    if (item.w !== null) row.weightKg = item.w;
    if (item.c !== null) row.calories = Math.round((item.c * scale) / 10) * 10;
    if (Object.keys(row).length > 0) entries[key] = row;
  }
  return entries;
}

export function serializeState(state) {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: sanitizeSettings(state.settings),
      entries: state.entries || {},
    },
    null,
    2,
  );
}

export function parseImportedState(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || typeof parsed.entries !== 'object' || Array.isArray(parsed.entries)) {
    throw new Error('Invalid Scale backup file.');
  }
  const cleanEntries = {};
  for (const [key, value] of Object.entries(parsed.entries)) {
    if (!DATE_KEY_RE.test(key) || !value || typeof value !== 'object') continue;
    const row = {};
    if (typeof value.weightKg === 'number' && Number.isFinite(value.weightKg) && value.weightKg > 0 && value.weightKg < 500) {
      row.weightKg = roundTo(value.weightKg, 2);
    }
    if (typeof value.calories === 'number' && Number.isFinite(value.calories) && value.calories >= 0 && value.calories < 30000) {
      row.calories = Math.round(value.calories);
    }
    if (Object.keys(row).length > 0) cleanEntries[key] = row;
  }
  return {
    settings: sanitizeSettings(parsed.settings),
    entries: cleanEntries,
  };
}
