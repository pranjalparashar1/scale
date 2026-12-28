// How many days up to today the graph can show; 'month' is the current month from day 1, 'all' goes back to the first day logged
const GRAPH_RANGES = [14, 'month', 30, 90, 365, 'all'];
const GRAPH_DAYS_LEAST = 14; // so the first days logged don't fill the graph on their own

export const DEFAULT_SETTINGS = Object.freeze({
  calorieTarget: 2000,
  sleepTargetHours: 8,
  stepsTarget: 10000,
  calendarView: 'calories',
  graphDays: 14,
  stepsOverlay: false,
  heightCm: null, // not known until it is entered
  heightUnit: 'cm',
});

export const SLEEP_TARGET_MIN = 4;
export const SLEEP_TARGET_MAX = 12;

// Whole quarter hours between 4 and 12; anything else falls back to the default
export function clampSleepTarget(hours) {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) return DEFAULT_SETTINGS.sleepTargetHours;
  const quarters = Math.round(hours * 4) / 4;
  return Math.max(SLEEP_TARGET_MIN, Math.min(SLEEP_TARGET_MAX, quarters));
}

export const STEPS_TARGET_MIN = 1000;
export const STEPS_TARGET_MAX = 50000;

// Whole hundreds between 1,000 and 50,000; anything else falls back to the default
export function clampStepsTarget(steps) {
  if (typeof steps !== 'number' || !Number.isFinite(steps)) return DEFAULT_SETTINGS.stepsTarget;
  return Math.max(STEPS_TARGET_MIN, Math.min(STEPS_TARGET_MAX, Math.round(steps / 100) * 100));
}

// Where there is little room, as on the graph: '10k', '7.5k'
export const formatStepsShort = (steps) => `${Math.round(steps / 100) / 10}k`;

export const HEIGHT_MIN_CM = 90;
export const HEIGHT_MAX_CM = 250;
const CM_PER_INCH = 2.54;

// Stored in centimetres whatever it was typed in, to a millimetre, so whole inches come back as they were
export function cleanHeight(cm) {
  if (typeof cm !== 'number' || !(cm >= HEIGHT_MIN_CM && cm <= HEIGHT_MAX_CM)) return null;
  return roundTo(cm, 1);
}

// 180 cm is 5 ft 11 in: to the nearest inch, and never 12 of them
export function toFeet(cm) {
  const inches = Math.round(cm / CM_PER_INCH);
  return { ft: Math.floor(inches / 12), inch: inches % 12 };
}

// Reads the typed height: 'empty', 'invalid', or 'ok' with the centimetres to store. A height in feet
// needs no inches: 6 ft is 6 ft 0 in.
export function parseHeight(unit, { cm = '', ft = '', inch = '' }) {
  const typed = (unit === 'ft' ? [ft, inch] : [cm]).map((text) => String(text).trim());
  if (typed.every((text) => text === '')) return { status: 'empty' };
  const [first, inches = 0] = typed.map((text) => (/^\d+$/.test(text) ? Number(text) : text === '' ? 0 : NaN));
  const heightCm = cleanHeight(unit === 'ft' ? (inches < 12 ? (first * 12 + inches) * CM_PER_INCH : NaN) : first);
  return heightCm === null ? { status: 'invalid' } : { status: 'ok', heightCm };
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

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

// Days from one date to another, both counted
function countDays(startKey, endKey) {
  return Math.round((parseDateKey(endKey) - parseDateKey(startKey)) / 86400000) + 1;
}

export function addDays(dateKey, deltaDays) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKey(d);
}

export function formatShortDate(dateKey) {
  const d = parseDateKey(dateKey);
  return `${SHORT_WEEKDAYS[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

export function formatAxisDate(dateKey) {
  const d = parseDateKey(dateKey);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

// ' 2025' after a date so long ago that its day and month alone could mean another year
export function yearIfOld(dateKey, todayKey) {
  return dateKey < addDays(todayKey, -330) ? ` ${dateKey.slice(0, 4)}` : '';
}

export function roundTo(value, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

// A saved weight as it was typed: 74.2 kg or 74.25 kg, never more than two decimals
// Always two decimals, so the number keeps its width and the kg stays put as days change
export function formatWeight(weightKg) {
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) return '—';
  return `${roundTo(weightKg, 2).toFixed(2)} kg`;
}

// The weight in the entry field always has two decimals, so a 0.01 kg step is visible
export function formatWeightEntry(weightKg) {
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) return '';
  return roundTo(weightKg, 2).toFixed(2);
}

export function formatWeightValue(weightKg) {
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg)) return '—';
  return roundTo(weightKg, 1).toFixed(1);
}

// Hold to step, like holding delete on the iPhone keyboard: one step on touch, then repeats,
// then bigger steps, then bigger again. Times count from the touch; sizes are whole units
// (kcal, hundredths of a kg, minutes) multiplied by each field's own steps.
export const HOLD_FIRST_REPEAT_MS = 500;
export const HOLD_TIERS = [
  { fromMs: 0, everyMs: 100 },
  { fromMs: 2000, everyMs: 150 },
  { fromMs: 4000, everyMs: 150 },
];

export function holdTier(elapsedMs, tiers = HOLD_TIERS) {
  let tier = 0;
  tiers.forEach((t, i) => { if (elapsedMs >= t.fromMs) tier = i; });
  return tier;
}

// The first size adds to whatever is there (1,234 + 10 = 1,244). Bigger sizes land on their
// own round numbers (1,244 then 1,300, 1,400), as delete stops at the start of a word.
export function stepValue(value, dir, size, snap, min, max) {
  let next;
  if (!snap) next = value + dir * size;
  else next = dir > 0 ? Math.floor(value / size) * size + size : Math.ceil(value / size) * size - size;
  return Math.max(min, Math.min(max, next));
}

/* Pulling a card down closes it. The finger's way so far, or how it let go, in px and px a ms. */
const PULL_START_PX = 10; // under this a touch may still be a tap (TAP_PX in app.js)
const PULL_SHUT_PX = 110; // let go below this, it closes
const PULL_FLICK_PX = 40; // a flick closes it from here; the header, which nothing else uses, sooner
const PULL_FLICK_HEADER_PX = 24;
const PULL_FLICK = 0.45;

// 'wait' until the finger has gone far enough to tell, then 'pull' when it went down, or 'other'
export function readPull(dx, dy) {
  if (Math.hypot(dx, dy) <= PULL_START_PX) return 'wait';
  return dy > Math.abs(dx) ? 'pull' : 'other';
}

// dy: how far the card moved; travel: how far the finger is below where it landed; room: how far it
// could go from there to the bottom of the screen, so a pull that starts low needs less.
export function isPulledShut({ dy, travel, speed, height, room, isHeader }) {
  if (speed > PULL_FLICK && travel > Math.min(isHeader ? PULL_FLICK_HEADER_PX : PULL_FLICK_PX, room * 0.5)) return true;
  // On its way back up, the finger has changed its mind
  return dy > Math.min(PULL_SHUT_PX, height * 0.28, room * 0.6) && speed > -0.3;
}

export const MINUTES_PER_DAY = 24 * 60;
const FULL_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Minutes asleep from bed to wake, across midnight when bed is later on the clock
export function minutesAsleep(bed, wake) {
  return (((wake - bed) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

// 11:30 PM, 7:05 AM, with a space that never breaks onto another line
export function formatClock(minutes) {
  const m = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour = Math.floor(m / 60);
  return `${hour % 12 || 12}:${String(m % 60).padStart(2, '0')}\u00a0${hour < 12 ? 'AM' : 'PM'}`;
}

// The same as markup for large type, with a small AM or PM
export function clockMarkup(minutes) {
  const [digits, half] = formatClock(minutes).split('\u00a0');
  return `${digits}<small class="clock-half">\u00a0${half}</small>`;
}

// Where the bedtime ring opens for a day: its own bed and wake times; else its hours ending at
// the usual wake time; else the last night with times before it; else the last hours logged, or
// the sleep target, ending at 7:00 AM
export function getSleepTimes(entries, dateKey, targetHours = DEFAULT_SETTINGS.sleepTargetHours) {
  const own = entries?.[dateKey];
  if (typeof own?.sleepBed === 'number') return { bed: own.sleepBed, wake: own.sleepWake };
  const keys = Object.keys(entries || {}).sort();
  const timed = keys.filter((k) => typeof entries[k].sleepBed === 'number');
  const lastTimed = timed.filter((k) => k <= dateKey).pop() ?? timed[0];
  const usualWake = lastTimed ? entries[lastTimed].sleepWake : 7 * 60;
  const fromHours = (hours) => {
    const wake = usualWake;
    return { bed: (wake - Math.round(hours * 12) * 5 + MINUTES_PER_DAY) % MINUTES_PER_DAY, wake };
  };
  if (typeof own?.sleepHours === 'number') return fromHours(own.sleepHours);
  if (lastTimed) return { bed: entries[lastTimed].sleepBed, wake: entries[lastTimed].sleepWake };
  return fromHours(getStartingValue(entries, 'sleepHours', dateKey) ?? targetHours);
}

// What the ring says over each time, for the night that ends on dateKey
export function describeSleepTimes(bed, wake, dateKey, todayKey) {
  const isToday = dateKey === todayKey;
  const day = FULL_WEEKDAYS[parseDateKey(dateKey).getDay()];
  const dayBefore = FULL_WEEKDAYS[parseDateKey(addDays(dateKey, -1)).getDay()];
  const morning = wake < 12 * 60;
  const wakeDay = isToday ? (morning ? 'This morning' : 'Today') : `${day}${morning ? ' morning' : ''}`;
  // Bed after 6 in the morning and before waking is a sleep in the day, not the night before
  const daytime = bed >= 6 * 60 && bed < wake;
  const bedDay = daytime ? (isToday ? 'Today' : day) : isToday ? 'Last night' : `${dayBefore} night`;
  return { bedDay, wakeDay };
}

// The time to store with a weight saved now for dateKey, in minutes after midnight, or null when it
// isn't known. The first weight saved on the day itself sets it; correcting that weight keeps it, and
// a past day filled in later has none.
export function timeWeighIn(entries, dateKey, now) {
  const entry = entries?.[dateKey];
  if (typeof entry?.weightKg === 'number') return entry.weighedAt ?? null;
  return formatDateKey(now) === dateKey ? now.getHours() * 60 + now.getMinutes() : null;
}

// What the Weight tab says over the number: when that day's weight was taken or, before today's, when
// the last one was, so it can be the same time again. Empty when no time is known.
export function describeWeighIn(entries, dateKey, todayKey) {
  const own = entries?.[dateKey];
  if (typeof own?.weightKg === 'number') {
    return typeof own.weighedAt === 'number' ? `You weighed in at ${formatClock(own.weighedAt)}.` : '';
  }
  if (dateKey !== todayKey) return '';
  const lastKey = Object.keys(entries || {})
    .filter((k) => k < todayKey && typeof entries[k].weighedAt === 'number')
    .sort()
    .pop();
  if (!lastKey) return '';
  const last = parseDateKey(lastKey);
  const daysAgo = countDays(lastKey, todayKey) - 1;
  let day = 'Yesterday';
  if (daysAgo > 6) day = `On ${last.getDate()} ${FULL_MONTHS[last.getMonth()]}${yearIfOld(lastKey, todayKey)}`;
  else if (daysAgo > 1) day = `On ${FULL_WEEKDAYS[last.getDay()]}`;
  return `${day} you weighed in at ${formatClock(entries[lastKey].weighedAt)}.`;
}

export function splitSleep(hours) {
  const total = Math.round(hours * 60);
  return { h: Math.floor(total / 60), m: total % 60 };
}

export function formatSleep(hours) {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) return '—';
  const { h, m } = splitSleep(hours);
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatCalories(kcal) {
  if (typeof kcal !== 'number' || !Number.isFinite(kcal)) return '—';
  return Math.round(kcal).toLocaleString('en-US');
}

// A whole number as it is being typed, with its commas already in: '1000' becomes '1,000'. The cursor stays
// after the same digit. A delete that took only a comma takes the digit beside it, or the comma would
// come straight back. Zeros at the front stay: 1,000 without its 1 is about to get another digit there. Null for anything but digits and commas, which is left as typed.
export function groupTyped(text, caret, { before = '', inputType = '' } = {}) {
  if (/[^\d, ]/.test(text)) return null;
  const digitsIn = (s) => s.replace(/\D/g, '');
  let digits = digitsIn(text);
  let left = digitsIn(text.slice(0, caret)).length;
  if (inputType.startsWith('delete') && before.length > text.length && digitsIn(before) === digits) {
    if (inputType.endsWith('Backward') && left > 0) left -= 1;
    digits = digits.slice(0, left) + digits.slice(left + 1);
  }
  const grouped = digits.replace(/\B(?=(\d{3})+$)/g, ',');
  let at = 0;
  for (let passed = 0; passed < left; at += 1) if (grouped[at] !== ',') passed += 1;
  return { text: grouped, caret: at };
}

// A field for a whole number that shows it, from the first key on, as it will look once it is kept
export function groupWhileTyping(input) {
  let before = '';
  input.addEventListener('beforeinput', () => { before = input.value; });
  input.addEventListener('input', (e) => {
    const grouped = groupTyped(input.value, input.selectionStart, { before, inputType: e.inputType });
    if (!grouped || grouped.text === input.value) return;
    input.value = grouped.text;
    input.setSelectionRange(grouped.caret, grouped.caret);
  });
}

// A day is on target within this many kcal of it, either way. It is the same rule for losing, keeping
// and gaining weight.
export const CALORIE_SLACK = 100;

export function getCalorieStatus(calories, target) {
  if (typeof calories !== 'number' || !Number.isFinite(calories)) return 'none';
  const delta = calories - target;
  if (Math.abs(delta) <= CALORIE_SLACK) return 'on';
  return delta < 0 ? 'under' : 'over';
}

// The colour of a day's tile and of its bar on the graph. It fills up: dark green under the target,
// the full green on it, then a red that starts dark and is full from 500 kcal over.
export function calorieColour(calories, target) {
  const status = getCalorieStatus(calories, target);
  if (status === 'none') return null;
  if (status === 'under') return 'var(--ok-dark)';
  if (status === 'on') return 'var(--ok)';
  const over = calories - target;
  if (over <= 300) return 'var(--over-dark)';
  return over <= 500 ? 'var(--over-mid)' : 'var(--over)';
}

// A night counts as met when it reaches the target to the minute
export function getSleepStatus(hours, target) {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) return 'none';
  return Math.round(hours * 60) >= Math.round(target * 60) ? 'met' : 'missed';
}

export function computeBudgetMeter(calories, target = DEFAULT_SETTINGS.calorieTarget) {
  const safeTarget = Number.isFinite(target) && target > 0 ? Math.round(target) : DEFAULT_SETTINGS.calorieTarget;

  if (calories === null || calories === undefined || !Number.isFinite(calories)) {
    return {
      isOver: false,
      isEmpty: true,
      statusText: '',
    };
  }

  const val = Math.max(0, Math.round(calories));
  const diff = val - safeTarget;
  const isOver = getCalorieStatus(val, safeTarget) === 'over';
  let statusText;
  if (diff < 0) {
    statusText = `${formatCalories(Math.abs(diff))} kcal under`;
  } else if (diff === 0) {
    statusText = 'Right on target';
  } else {
    statusText = `${formatCalories(diff)} kcal over`;
  }

  return {
    isOver,
    isEmpty: false,
    statusText,
  };
}

export function sanitizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const parsedTarget = Number(src.calorieTarget);
  const calorieTarget =
    Number.isFinite(parsedTarget) && parsedTarget >= 800 && parsedTarget <= 8000
      ? Math.round(parsedTarget)
      : DEFAULT_SETTINGS.calorieTarget;
  const sleepTargetHours = clampSleepTarget(src.sleepTargetHours === undefined ? undefined : Number(src.sleepTargetHours));
  const calendarView = CALENDAR_VIEWS.includes(src.calendarView) ? src.calendarView : DEFAULT_SETTINGS.calendarView;
  const graphDays = GRAPH_RANGES.includes(src.graphDays) ? src.graphDays : DEFAULT_SETTINGS.graphDays;
  return {
    calorieTarget,
    sleepTargetHours,
    stepsTarget: clampStepsTarget(src.stepsTarget),
    calendarView,
    graphDays,
    stepsOverlay: src.stepsOverlay === true,
    heightCm: cleanHeight(src.heightCm),
    heightUnit: src.heightUnit === 'ft' ? 'ft' : 'cm',
  };
}

export const STEPS_MAX = 200000; // in a day

// What the calendar can show, in the order its button goes through
export const CALENDAR_VIEWS = ['calories', 'sleep', 'steps'];

export const nextCalendarView = (view) => CALENDAR_VIEWS[(CALENDAR_VIEWS.indexOf(view) + 1) % CALENDAR_VIEWS.length];

const STEPS_SHADES = [0.4, 0.6, 0.8, 1]; // the part of the target at which each lighter shade starts

// How far a day got towards the steps target, from 1 to 5, where 5 is reached; null when no steps were logged
export function stepsShade(steps, target = DEFAULT_SETTINGS.stepsTarget) {
  if (typeof steps !== 'number' || !Number.isFinite(steps)) return null;
  return 1 + STEPS_SHADES.filter((part) => steps >= part * target).length;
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

  if ('sleepHours' in patch) {
    if (patch.sleepHours === null || patch.sleepHours === undefined) {
      delete prev.sleepHours;
    } else if (typeof patch.sleepHours === 'number' && Number.isFinite(patch.sleepHours) && patch.sleepHours >= 0 && patch.sleepHours <= 24) {
      prev.sleepHours = roundTo(patch.sleepHours, 2);
    }
  }

  if ('steps' in patch) {
    if (patch.steps === null || patch.steps === undefined) {
      delete prev.steps;
    } else if (Number.isFinite(patch.steps) && patch.steps >= 0 && patch.steps <= STEPS_MAX) {
      prev.steps = Math.round(patch.steps);
    }
  }

  // Clock times, in minutes after midnight: of bed and waking, kept only beside the hours they make,
  // and of the weigh-in, kept only beside its weight
  for (const field of ['sleepBed', 'sleepWake', 'weighedAt']) {
    if (!(field in patch)) continue;
    const v = patch[field];
    if (v === null || v === undefined) delete prev[field];
    else if (Number.isInteger(v) && v >= 0 && v < MINUTES_PER_DAY) prev[field] = v;
  }
  if (prev.sleepHours === undefined || prev.sleepBed === undefined || prev.sleepWake === undefined) {
    delete prev.sleepBed;
    delete prev.sleepWake;
  }
  if (prev.weightKg === undefined) delete prev.weighedAt;

  if ([prev.weightKg, prev.calories, prev.sleepHours, prev.steps].every((value) => value === undefined)) {
    delete next[dateKey];
  } else {
    next[dateKey] = prev;
  }
  return next;
}

// The days the graph shows for the month on the calendar: the chosen number up to today for the
// current month (all of them from firstKey, the first day logged), the whole month for a past one. It
// stretches just enough to include a selected day. While it shows anything but the chosen days,
// monthName is what to call it.
export function getGraphWindow({ todayKey, viewYear, viewMonth, selectedKey = null, graphDays = DEFAULT_SETTINGS.graphDays, firstKey = todayKey }) {
  const monthStart = formatDateKey(new Date(viewYear, viewMonth, 1, 12));
  const monthEnd = formatDateKey(new Date(viewYear, viewMonth + 1, 0, 12));
  const isCurrent = monthEnd >= todayKey;

  let endKey = isCurrent ? todayKey : monthEnd;
  const chosenDays = graphDays === 'all' ? Math.max(GRAPH_DAYS_LEAST, countDays(firstKey, todayKey)) : graphDays;
  const chosenStart = graphDays === 'month' ? monthStart : addDays(todayKey, -(chosenDays - 1));
  let startKey = isCurrent ? chosenStart : monthStart;
  if (selectedKey && selectedKey <= todayKey) {
    if (selectedKey < startKey) startKey = selectedKey < monthStart ? selectedKey : monthStart;
    if (selectedKey > endKey) endKey = selectedKey;
  }
  const monthName = isCurrent && startKey === chosenStart ? null : FULL_MONTHS[viewMonth];
  return { startKey, endKey, days: countDays(startKey, endKey), isCurrent, monthName };
}

/* The bars under the graph: one for each day up to 100 days, then one for each 7 days, 28 or 91, so
   there is always room to tell them apart. A bar for several days is the average of those logged, and so is its target. */
const BAR_DAYS = [1, 7, 28, 91];
const BARS_MOST = 100;

// Counts back from the last day, so the newest bar is always a full one. days: buildWeightSeries' days.
export function groupBars(days) {
  const size = BAR_DAYS.find((s) => days.length / s <= BARS_MOST) ?? BAR_DAYS[BAR_DAYS.length - 1];
  const average = (group, field, logs = field) => {
    const logged = group.filter((d) => d[logs] !== null);
    return logged.length > 0 ? logged.reduce((sum, d) => sum + d[field], 0) / logged.length : null;
  };
  const bars = [];
  for (let end = days.length; end > 0; ) {
    let start = Math.max(0, end - size);
    // A few days left over at the start join the bar beside them
    if (start < size / 2) start = 0;
    const group = days.slice(start, end);
    bars.unshift({ from: start, to: end - 1, calories: average(group, 'calories'), calorieTarget: average(group, 'calorieTarget', 'calories'), sleepHours: average(group, 'sleepHours') });
    end = start;
  }
  return { size, bars };
}

const HILL_BRIDGE = 3; // days apart two days with steps may be and still share a hill

/* The steps behind the weight line, as runs of { i, steps } with i a day's place in days. Every day is itself,
   never an average, on every range. A stretch without steps ends one run and starts the next. */
export function buildStepsHills(days) {
  const runs = [];
  days.forEach(({ steps }, i) => {
    if (steps === null) return;
    if (runs.length && i - runs.at(-1).at(-1).i <= HILL_BRIDGE) runs.at(-1).push({ i, steps });
    else runs.push([{ i, steps }]);
  });
  return runs;
}

// Keeps only well-formed days and in-range values, so one bad record can never break the app
export function sanitizeEntries(raw) {
  const clean = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const [dateKey, entry] of Object.entries(raw)) {
    if (!DATE_KEY_RE.test(dateKey) || addDays(dateKey, 0) !== dateKey) continue;
    if (!entry || typeof entry !== 'object') continue;
    const day = upsertEntry({}, dateKey, entry)[dateKey];
    if (day) clean[dateKey] = day;
  }
  return clean;
}

// Returns null when the saved text cannot be read, so callers can tell "damaged" from "empty"
export function parseSavedState(text) {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return {
      settings: sanitizeSettings(parsed.settings),
      entries: sanitizeEntries(parsed.entries),
    };
  } catch {
    return null;
  }
}

// Reads one typed log field: 'empty', 'invalid', or 'ok' with the value to store
export function parseLogInput(mode, text) {
  const raw = String(text ?? '').trim();
  if (raw === '') return { status: 'empty' };
  const invalid = { status: 'invalid' };
  if (mode === 'calories' || mode === 'steps') {
    // Accepts 1900 and grouped thousands such as 1,900
    if (!/^(\d+|\d{1,3}([ ,.]\d{3})+)$/.test(raw)) return invalid;
    const count = Number(raw.replace(/\D/g, ''));
    return count <= (mode === 'steps' ? STEPS_MAX : 25000) ? { status: 'ok', patch: { [mode]: count } } : invalid;
  }
  const num = Number(raw.replace(',', '.'));
  if (!Number.isFinite(num)) return invalid;
  return num >= 20 && num <= 400 ? { status: 'ok', patch: { weightKg: roundTo(num, 2) } } : invalid;
}

// A calorie target is one number for every day, or a function that gives each day's own
const targetOf = (calorieTarget, dateKey) => (typeof calorieTarget === 'function' ? calorieTarget(dateKey) : calorieTarget);

export function buildWeightSeries(entries, endDateKey, dayCount = DEFAULT_SETTINGS.graphDays, calorieTarget = DEFAULT_SETTINGS.calorieTarget) {
  const startKey = addDays(endDateKey, -(dayCount - 1));
  const days = [];

  let minKg = Infinity;
  let maxKg = -Infinity;
  let loggedWeightCount = 0;
  let loggedSleepCount = 0;

  for (let i = 0; i < dayCount; i += 1) {
    const dateKey = addDays(startKey, i);
    const entry = entries?.[dateKey];
    const weightKg = typeof entry?.weightKg === 'number' ? entry.weightKg : null;
    const calories = typeof entry?.calories === 'number' ? entry.calories : null;
    const sleepHours = typeof entry?.sleepHours === 'number' ? entry.sleepHours : null;
    const target = targetOf(calorieTarget, dateKey);
    const calorieStatus = getCalorieStatus(calories, target);

    if (weightKg !== null) {
      loggedWeightCount += 1;
      if (weightKg < minKg) minKg = weightKg;
      if (weightKg > maxKg) maxKg = weightKg;
    }
    if (sleepHours !== null) {
      loggedSleepCount += 1;
    }

    days.push({
      dateKey,
      index: i,
      weightKg,
      calories,
      sleepHours,
      steps: typeof entry?.steps === 'number' ? entry.steps : null,
      calorieTarget: target,
      calorieStatus,
    });
  }

  const allWeightKeys = Object.keys(entries || {})
    .filter((k) => DATE_KEY_RE.test(k) && k <= endDateKey && typeof entries[k]?.weightKg === 'number')
    .sort();

  const latestKey = allWeightKeys.length > 0 ? allWeightKeys[allWeightKeys.length - 1] : null;
  const latestWeightKg = latestKey ? entries[latestKey].weightKg : null;

  const scale = buildWeightScale(minKg, maxKg);

  return {
    startKey,
    endDateKey,
    days,
    minKg: scale.minKg,
    maxKg: scale.maxKg,
    ticks: scale.ticks,
    loggedWeightCount,
    loggedSleepCount,
    latestKey,
    latestWeightKg,
  };
}

export function buildCalendarMonth(
  entries,
  year,
  monthIndex,
  todayKey,
  calorieTarget = DEFAULT_SETTINGS.calorieTarget,
  sleepTargetHours = DEFAULT_SETTINGS.sleepTargetHours,
  stepsTarget = DEFAULT_SETTINGS.stepsTarget,
) {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const totalCells = 42; // Always 6 rows so switching months never resizes the calendar or graph

  const firstKey = formatDateKey(firstOfMonth);
  const gridStartKey = addDays(firstKey, -startOffset);

  const cells = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dateKey = addDays(gridStartKey, i);
    const d = parseDateKey(dateKey);
    const inMonth = d.getMonth() === monthIndex && d.getFullYear() === year;
    const isToday = dateKey === todayKey;
    const isFuture = dateKey > todayKey;
    const entry = entries?.[dateKey];
    const calories = typeof entry?.calories === 'number' ? entry.calories : null;
    const target = targetOf(calorieTarget, dateKey);
    const status = getCalorieStatus(calories, target);
    const sleepHours = typeof entry?.sleepHours === 'number' ? entry.sleepHours : null;
    const sleepStatus = getSleepStatus(sleepHours, sleepTargetHours);
    const steps = typeof entry?.steps === 'number' ? entry.steps : null;
    const shade = stepsShade(steps, stepsTarget);

    cells.push({
      dateKey,
      dayNumber: d.getDate(),
      inMonth,
      isToday,
      isFuture,
      calories,
      status,
      calorieColour: calorieColour(calories, target),
      sleepHours,
      sleepStatus,
      sleepColour: sleepTileColour(sleepHours, sleepTargetHours),
      steps,
      stepsShade: shade,
      stepsColour: shade && `var(--steps-${shade})`,
    });
  }

  return {
    year,
    monthIndex,
    title: `${FULL_MONTHS[monthIndex]} ${year}`,
    cells,
  };
}

// The sleep target where there is little room: '7h30', as on the graph
export const formatSleepShort = (hours) => formatSleep(hours).replace(/ (\d+)m$/, '$1');

// How many of the logged days reached the target, in words for under the month's name; '' with none logged.
// Today is left out while its calories or steps are under the target, because the day isn't over.
export function formatReached(cells, view, { sleepTargetHours, stepsTarget } = DEFAULT_SETTINGS) {
  if (view === 'steps') {
    const walked = cells.filter((cell) => cell.inMonth && cell.steps !== null && !(cell.isToday && cell.steps < stepsTarget));
    if (!walked.length) return '';
    return `${walked.filter((cell) => cell.steps >= stepsTarget).length} of ${walked.length} reached ${formatStepsShort(stepsTarget)} steps`;
  }
  const isSleep = view === 'sleep';
  const logged = cells.filter((cell) => cell.inMonth && (isSleep
    ? cell.sleepHours !== null
    : cell.calories !== null && !(cell.isToday && cell.status === 'under')));
  if (!logged.length) return '';
  const reached = logged.filter((cell) => (isSleep ? cell.sleepStatus === 'met' : cell.status === 'on')).length;
  return `${reached} of ${logged.length} ${isSleep ? `met ${formatSleepShort(sleepTargetHours)}` : 'on target'}`;
}

export function computeCalorieBalanceBar(calories, target = DEFAULT_SETTINGS.calorieTarget, maxAbsDelta = 400, maxHalfHeight = 14) {
  if (typeof calories !== 'number' || !Number.isFinite(calories)) {
    return { kind: 'empty', delta: null, height: 0, direction: 0 };
  }
  const delta = Math.round(calories - target);
  if (delta === 0) {
    return { kind: 'exact', delta: 0, height: 3, direction: 0 };
  }
  const safeMax = Math.max(400, Number.isFinite(maxAbsDelta) ? maxAbsDelta : 400);
  const ratio = Math.min(1, Math.abs(delta) / safeMax);
  const height = Math.max(3.5, roundTo(ratio * maxHalfHeight, 1));
  return {
    kind: delta > 0 ? 'above' : 'below',
    delta,
    height,
    direction: delta > 0 ? 1 : -1,
  };
}

// Sleep bars always use the same scale, so a height means the same hours in every month
export const SLEEP_LANE_HOURS = 12;

// A sleep bar's colour says how close the night came to the target: near-black grey at half the
// target or less, then through Wada's combination 67 (Dark Tyrian Blue at 70%, Olympic Blue at 90%
// and up), blended in OKLCH. Returns null once the target is met: the bar is then the app's sleep blue.
const SLEEP_RAMP = [[0.5, '#212121'], [0.7, '#12354e'], [0.9, '#5a82b3']];

export function sleepBarColour(hours, target) {
  if (getSleepStatus(hours, target) !== 'missed') return null;
  const r = hours / target;
  if (r <= SLEEP_RAMP[0][0]) return SLEEP_RAMP[0][1];
  for (let i = 1; i < SLEEP_RAMP.length; i++) {
    const [r1, c1] = SLEEP_RAMP[i];
    if (r <= r1) {
      const [r0, c0] = SLEEP_RAMP[i - 1];
      return mixOklch(c0, c1, (r - r0) / (r1 - r0));
    }
  }
  return SLEEP_RAMP[SLEEP_RAMP.length - 1][1];
}

// A short night's tile on the calendar has the colour of its bar on the graph. Returns null under half
// the target, where the tile is red, and once the target is met.
export function sleepTileColour(hours, target) {
  return hours < target / 2 ? null : sleepBarColour(hours, target);
}

// OKLab and sRGB conversions are Björn Ottosson's
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function hexToOklch(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

function oklchToHex([L, C, H]) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, v)))) * 255));
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// A grey has no hue of its own, so it takes the other colour's
function mixOklch(from, to, t) {
  const p = hexToOklch(from);
  const q = hexToOklch(to);
  if (p[1] < 0.02) p[2] = q[2];
  if (q[1] < 0.02) q[2] = p[2];
  let dh = q[2] - p[2];
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  return oklchToHex([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (p[2] + dh * t + 360) % 360]);
}

export function computeSleepBarHeight(hours, laneHeight) {
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0) return 0;
  return roundTo((Math.min(hours, SLEEP_LANE_HOURS) / SLEEP_LANE_HOURS) * laneHeight, 1);
}

// Splits weigh-ins (each with a day index `i`) into runs of days in a row, the gaps
// between those runs, and weigh-ins that touch no neighbour. near: how many days apart still
// counts as in a row, for a graph where a day is too narrow to see
export function splitWeightRuns(points, near = 1) {
  const runs = [];
  const gaps = [];
  points.forEach((point, idx) => {
    const prev = points[idx - 1];
    if (prev && point.i - prev.i <= near) {
      runs[runs.length - 1].push(point);
    } else {
      if (prev) gaps.push([prev, point]);
      runs.push([point]);
    }
  });
  return {
    solid: runs.filter((run) => run.length > 1),
    gaps,
    alone: runs.filter((run) => run.length === 1).map((run) => run[0]),
  };
}

const WEIGHT_STEPS = [0.2, 0.5, 1, 2, 5, 10, 20, 50];

// A weight scale that starts and ends on round numbers, with 2 to 4 even steps between them
export function buildWeightScale(lowKg, highKg) {
  let low = Number.isFinite(lowKg) ? lowKg : 70;
  let high = Number.isFinite(highKg) ? highKg : 74;
  if (high - low < 0.8) {
    // Never zoom in so far that a tiny change looks like a big one
    const mid = (low + high) / 2;
    low = mid - 0.4;
    high = mid + 0.4;
  }
  let result = null;
  for (const step of WEIGHT_STEPS) {
    const first = Math.floor(roundTo(low / step, 6));
    const last = Math.ceil(roundTo(high / step, 6));
    const ticks = [];
    for (let k = first; k <= last; k += 1) ticks.push(roundTo(k * step, 1));
    result = { minKg: ticks[0], maxKg: ticks[ticks.length - 1], ticks };
    if (ticks.length <= 5) break;
  }
  return result;
}

export function formatRelativeDay(dateKey, todayKey) {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === addDays(todayKey, -1)) return 'Yesterday';
  return `${formatShortDate(dateKey)}${yearIfOld(dateKey, todayKey)}`;
}

// The latest day with a weigh-in between two dates
export function getLatestReading(entries, startKey, endKey) {
  const keys = Object.keys(entries || {})
    .filter((k) => (startKey === null || k >= startKey) && k <= endKey)
    .sort()
    .reverse();
  const dateKey = keys.find((k) => typeof entries[k].weightKg === 'number');
  return dateKey ? { dateKey, ...entries[dateKey] } : null;
}

// The tab Edit opens on: the first thing not logged that day, or calories when all are there
// What an empty day starts from: the last value on or before it, else the earliest one after it
export function getStartingValue(entries, field, dateKey) {
  const keys = Object.keys(entries || {})
    .filter((k) => typeof entries[k]?.[field] === 'number')
    .sort();
  const key = keys.filter((k) => k <= dateKey).pop() ?? keys[0];
  return key ? entries[key][field] : null;
}

/* A detent at the weight the dial opened on: within `zone` of it either way the finger moves on
   but the value stays put, like Photos' adjustment dials at zero. `raw` is where the finger alone
   would have taken the value; both are in the same units. */
export function detentValue(raw, anchor, zone) {
  if (anchor === null) return raw;
  const off = raw - anchor;
  return Math.abs(off) <= zone ? anchor : raw - Math.sign(off) * zone;
}

// Where the finger would be for a value, taking the middle of the detent for the anchor itself
export function detentRaw(value, anchor, zone) {
  if (anchor === null || value === anchor) return value;
  return value + Math.sign(value - anchor) * zone;
}

// A fast finger covers more of a dial per px, like a pointer's acceleration: 1 x up to 0.6 px a ms, rising
// to 10 x at 2.6 px a ms
export function dialGain(speed) {
  const fast = Math.max(0, Math.min(1, (speed - 0.6) / 2));
  return 1 + 9 * fast * fast;
}

// How far a flick of a dial carries on: the finger's speed (a ms) times this
export const DIAL_GLIDE_MS = 325;

// Daily check-in photos are stored under one key per day and kind, such as 2026-12-22/body
export const PHOTO_KINDS = Object.freeze(['body', 'face']);

export function photoKey(dateKey, kind) {
  return `${dateKey}/${kind}`;
}

// Shrinks a picture to fit within maxEdge on its long side, keeping its shape; never enlarges
export function fitWithin(width, height, maxEdge) {
  const k = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

// The settings after a restore. A phone with nothing logged takes the backup's; otherwise its own stay, and
// only a height it doesn't have is filled in
export function mergeSettings(phone, backup, isPhoneEmpty) {
  if (isPhoneEmpty) return { ...backup, ...(backup.heightCm === null && heightOf(phone)) };
  return { ...phone, ...(phone.heightCm === null && heightOf(backup)) };
}

const heightOf = ({ heightCm, heightUnit }) => heightCm !== null && { heightCm, heightUnit };

// Restoring a backup only fills in what this phone is missing: a value already here always stays
export function mergeMissingEntries(phoneEntries, backupEntries) {
  let entries = { ...phoneEntries };
  let daysAdded = 0;
  for (const [dateKey, entry] of Object.entries(sanitizeEntries(backupEntries))) {
    const have = entries[dateKey] || {};
    const patch = {};
    for (const field of ['weightKg', 'calories', 'sleepHours', 'steps']) {
      if (typeof entry[field] === 'number' && typeof have[field] !== 'number') patch[field] = entry[field];
    }
    // The time of a weigh-in comes with its weight, a night's bed and wake times with its hours
    if ('weightKg' in patch && typeof entry.weighedAt === 'number') patch.weighedAt = entry.weighedAt;
    if ('sleepHours' in patch && typeof entry.sleepBed === 'number') {
      patch.sleepBed = entry.sleepBed;
      patch.sleepWake = entry.sleepWake;
    }
    if (Object.keys(patch).length === 0) continue;
    entries = upsertEntry(entries, dateKey, patch);
    daysAdded += 1;
  }
  return { entries, daysAdded };
}

// Reads the few camera details Scale needs from a JPEG's EXIF block: which lens took it and when.
// Returns {} for anything else, such as HEIC, a JPEG without EXIF or a damaged one.
export function readJpegCameraInfo(buffer) {
  try {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint16(0) !== 0xffd8) return {};
    let pos = 2;
    while (pos + 4 < bytes.length) {
      const marker = view.getUint16(pos);
      const length = view.getUint16(pos + 2);
      if (marker === 0xffe1 && view.getUint32(pos + 4) === 0x45786966) return readTiff(view, pos + 10);
      if (marker === 0xffda || (marker & 0xff00) !== 0xff00) return {};
      pos += 2 + length;
    }
  } catch {
    // Damaged or cut short: treat it as having no details
  }
  return {};
}

function readTiff(view, start) {
  const little = view.getUint16(start) === 0x4949;
  const u16 = (o) => view.getUint16(start + o, little);
  const u32 = (o) => view.getUint32(start + o, little);
  const ascii = (entry) => {
    const count = u32(entry + 4);
    const at = count > 4 ? u32(entry + 8) : entry + 8;
    let text = '';
    for (let i = 0; i < count; i += 1) {
      const c = view.getUint8(start + at + i);
      if (c === 0) break;
      text += String.fromCharCode(c);
    }
    return text;
  };
  const info = {};
  const readIfd = (offset) => {
    const count = u16(offset);
    for (let i = 0; i < count; i += 1) {
      const entry = offset + 2 + i * 12;
      const tag = u16(entry);
      if (tag === 0x8769) readIfd(u32(entry + 8));
      else if (tag === 0xa434) info.lensModel = ascii(entry);
      else if (tag === 0x9003) info.takenAt = ascii(entry);
    }
  };
  readIfd(u32(4));
  return info;
}

// The iPhone's own camera sheet hands back a front camera photo the other way round from
// the preview the person saw. A selfie taken just now is turned back to match the preview;
// an older one picked from the library is left as it is in Photos.
export function shouldMirrorSelfie(info, now) {
  if (!/\bfront\b/i.test(info?.lensModel || '')) return false;
  const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(info.takenAt || '');
  if (!m) return false;
  const taken = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const age = now - taken;
  return age > -120000 && age < 120000;
}

/* How long the Calories or Sleep ripple takes from the nearest day to the farthest, by how many days change colour.
   The more that change, the more of the wave is seen and the slower the same speed feels, so it quickens: each
   doubling past 7 days takes 16% off. With 7 on 24 December 2026 it took 190 ms, the feel the owner liked. A time,
   not a speed, so moving the button or resizing the calendar doesn't change it. */
const RIPPLE_CROSS_MS = 190;
const RIPPLE_FEW_DAYS = 7;

export function rippleCrossMs(changed) {
  return RIPPLE_CROSS_MS * (RIPPLE_FEW_DAYS / Math.max(RIPPLE_FEW_DAYS, changed)) ** 0.25;
}
