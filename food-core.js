// The food log's pure logic: no DOM, no storage, so the tests can run it.
//
// The log is { foods, grid, days }:
//   foods  id -> { n name, u unit ('g', 'ml' or a word such as 'egg'), k kcal in one unit,
//          p protein grams in one unit, a usual amount, s step (see stepOf), w and o grams in one and its word,
//          c barcode, y 1 if you made it from a label }
//          A meal of your own is a food counted in portions (u 'portion') that also has
//          r its foods as [[food id, amount], ...], q how many portions those make, z 1 once deleted: it then
//          shows nowhere, and the days it was logged on keep it
//   grid   sixteen food ids, from when foods stood in a grid (to v1.63.0), or null. Kept as it is, in case
//          the grid comes back (shelved/README.md)
//   days   dateKey -> [{ i id, f food id, a amount, m meal 0 to 3, t minutes after midnight or null,
//          k whole kcal, p protein grams, r for a meal of your own the foods in it, as they were eaten }]
// An item keeps its own kcal, so changing a food or a meal later never rewrites a past day.
import { COMMON_FOODS } from './food-common.js';
import { upsertEntry } from './scale-core.js';

export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const GRID_SIZE = 16;
export const MAX_AMOUNT = 5000;
export const MAX_PORTIONS = 20; // that one meal of your own can make
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function emptyFoodLog() {
  return { foods: {}, grid: null, days: {} };
}

const isNumber = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

function cleanFood(food) {
  if (!food || typeof food.n !== 'string' || !food.n.trim() || !isNumber(food.k, 0, 5000)) return null;
  return {
    ...food,
    n: food.n.trim().slice(0, 80),
    u: typeof food.u === 'string' && food.u ? food.u.slice(0, 20) : 'g',
    p: isNumber(food.p, 0, 1000) ? food.p : 0,
    a: isNumber(food.a, 0.1, MAX_AMOUNT) ? food.a : 100,
    s: isNumber(food.s, 0.1, 1000) ? food.s : 5,
  };
}

// The foods of a meal that are really there, or null without any
function cleanParts(parts, foods) {
  if (!Array.isArray(parts)) return null;
  const clean = parts.filter((part) => Array.isArray(part) && typeof part[0] === 'string' && foods[part[0]] && !foods[part[0]].r && isNumber(part[1], 0.01, MAX_AMOUNT)).map(([f, a]) => [f, a]);
  return clean.length > 0 ? clean : null;
}

function cleanItem(item, foods) {
  if (!item || typeof item.f !== 'string' || !foods[item.f] || !isNumber(item.a, 0.01, MAX_AMOUNT)) return null;
  const parts = cleanParts(item.r, foods);
  return {
    i: String(item.i || ''),
    f: item.f,
    a: item.a,
    m: Number.isInteger(item.m) && item.m >= 0 && item.m < MEALS.length ? item.m : 3,
    t: isNumber(item.t, 0, 1439) ? Math.floor(item.t) : null,
    k: isNumber(item.k, 0, 100000) ? Math.round(item.k) : foodKcal(foods[item.f], item.a),
    p: isNumber(item.p, 0, 10000) ? item.p : foodProtein(foods[item.f], item.a),
    ...(parts ? { r: parts } : {}),
  };
}

// Reads a saved or backed-up log, dropping anything that isn't a food, a day or an item. Null if it isn't a log.
export function sanitizeFoodLog(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const log = emptyFoodLog();
  for (const [id, food] of Object.entries(raw.foods ?? {})) {
    const clean = cleanFood(food);
    if (clean) log.foods[id] = clean;
  }
  for (const [id, { r, q, ...food }] of Object.entries(log.foods)) {
    if (!r) continue;
    const parts = cleanParts(r, log.foods);
    log.foods[id] = parts ? { ...food, r: parts, q: Number.isInteger(q) && q >= 1 && q <= MAX_PORTIONS ? q : 1 } : food;
  }
  if (Array.isArray(raw.grid)) {
    log.grid = Array.from({ length: GRID_SIZE }, (_, i) => {
      const id = raw.grid[i];
      return typeof id === 'string' && getFood(log, id) ? id : null;
    });
  }
  for (const [key, items] of Object.entries(raw.days ?? {})) {
    if (!DATE_RE.test(key) || !Array.isArray(items)) continue;
    const seen = new Set();
    const clean = [];
    for (const item of items) {
      const kept = cleanItem(item, log.foods);
      if (!kept) continue;
      while (!kept.i || seen.has(kept.i)) kept.i = `${kept.i}${clean.length}`;
      seen.add(kept.i);
      clean.push(kept);
    }
    if (clean.length > 0) log.days[key] = clean;
  }
  return log;
}

export function parseFoodLog(text) {
  if (!text) return null;
  try {
    return sanitizeFoodLog(JSON.parse(text));
  } catch {
    return null;
  }
}

// Foods found in the large tables or on a packet, known by their id until one is logged and kept with the log
const found = new Map();
export function rememberFood(id, food) {
  found.set(id, food);
  return id;
}

// A food you have logged, one Scale knows, or one just found
export function getFood(log, id) {
  return (Object.hasOwn(log.foods, id) && log.foods[id]) || (Object.hasOwn(COMMON_FOODS, id) && COMMON_FOODS[id]) || found.get(id) || null;
}

export function foodKcal(food, amount) {
  return Math.round(food.k * amount);
}

export function foodProtein(food, amount) {
  return Math.round(food.p * amount * 10) / 10;
}

export function sumItems(items) {
  let kcal = 0;
  let protein = 0;
  for (const item of items ?? []) {
    kcal += item.k;
    protein += item.p;
  }
  return { kcal, protein: Math.round(protein * 10) / 10 };
}

// The owner's own rating of a food: grams of protein for every ten kcal. 1 and over is good. Null
// without protein to speak of.
export function proteinRating(kcal, protein) {
  if (!(protein >= 0.5) || !(kcal > 0)) return null;
  return Math.round((protein / (kcal / 10)) * 100) / 100;
}

// The part of a day's calories that was typed as a number, not logged as foods
export const TYPED_IN = 'Calories typed in';
const MAX_TYPED = 10000;

// That part as if it were a food, so that it opens in its row as a food does (food.js)
export const TYPED_FOOD = { n: TYPED_IN, u: 'kcal', k: 1, p: 0, a: 100, s: 10, most: MAX_TYPED };

export function typedRest(calories, items) {
  return typeof calories === 'number' ? calories - sumItems(items).kcal : 0;
}

// The day's new total when its foods change: the typed part stays as it was. Null means nothing is logged.
export function caloriesAfter(calories, before, after) {
  const total = typedRest(calories, before) + sumItems(after).kcal;
  if ((after ?? []).length === 0 && total <= 0) return null;
  return Math.max(0, total);
}

/* Meals of your own */
const PORTION = 'portion';
export const isMeal = (food) => Boolean(food?.r);
const round2 = (a) => Math.round(a * 100) / 100;

// What foods of a meal come to together: { k, p }, not rounded
function partsSum(log, parts) {
  return parts.reduce((sum, [f, a]) => ({ k: sum.k + getFood(log, f).k * a, p: sum.p + getFood(log, f).p * a }), { k: 0, p: 0 });
}

// The same as they are logged: whole kcal, protein to a tenth
export function partsTotal(log, parts) {
  const { k, p } = partsSum(log, parts);
  return { k: Math.round(k), p: Math.round(p * 10) / 10 };
}

// The foods in some portions of a meal, as [[food id, amount], ...]
export function partsOf(meal, portions) {
  return scaleParts(meal.r, portions / meal.q);
}

export function scaleParts(parts, by) {
  return parts.map(([f, a]) => [f, Math.min(MAX_AMOUNT, Math.max(0.01, round2(a * by)))]);
}

// Keeps a meal of your own with the log, and with it the foods in it, so it can be read without Scale's own list.
// The log itself comes back if it can't be kept, as with more than 5,000 kcal in a portion
export function putMeal(log, id, { name, parts, portions }) {
  const foods = { ...log.foods };
  for (const [f] of parts) if (!Object.hasOwn(foods, f)) foods[f] = { ...getFood(log, f) };
  const { k, p } = partsSum(log, parts);
  const next = putFood({ ...log, foods }, id, { n: name, u: PORTION, k: k / portions, p: p / portions, a: 1, s: 0.25, r: parts, q: portions });
  return next.foods[id]?.r === parts ? next : log;
}

// Takes a meal off the list. What was logged of it stays
export function dropMeal(log, id) {
  return { ...log, foods: { ...log.foods, [id]: { ...log.foods[id], z: 1 } } };
}

// Your meals: one just made first, then the ones eaten last
export function ownMeals(log) {
  const days = newestDays(log);
  const eatenOn = (id) => days.findIndex((day) => log.days[day].some((item) => item.f === id));
  return Object.keys(log.foods)
    .filter((id) => isMeal(log.foods[id]) && !log.foods[id].z)
    .reverse()
    .map((id) => ({ id, n: eatenOn(id) }))
    .sort((a, b) => a.n - b.n)
    .map(({ id }) => id);
}

function pluralWord(word) {
  if (/(s|x|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

const amountText = (a) => (Number.isInteger(a) ? String(a) : String(Math.round(a * 100) / 100));

// Portions are said in quarters and thirds: "½", "1¼", and as they are for anything between
const FRACTIONS = [['¼', 0.25], ['⅓', 1 / 3], ['½', 0.5], ['⅔', 2 / 3], ['¾', 0.75]];

export function formatPortions(amount) {
  const whole = Math.floor(amount + 0.004);
  const sign = FRACTIONS.find(([, part]) => Math.abs(amount - whole - part) < 0.004)?.[0];
  return sign ? `${whole || ''}${sign}` : amountText(amount);
}

// The other way round, for a field that shows them: "1½" is "1.5". Any other text stays as it is
export function plainFractions(text) {
  return text.replace(/^(\d*)([¼⅓½⅔¾])$/, (_, whole, sign) => String(Math.round((Number(whole) + FRACTIONS.find(([s]) => s === sign)[1]) * 100) / 100));
}

// "50 g", "200 ml", "1 egg", "4 eggs", "½ portion"
// A number of g, ml or kcal, and not of pieces
export const isMeasured = ({ u }) => u === 'g' || u === 'ml' || u === 'kcal';

export function formatAmount(food, amount) {
  if (food.u === PORTION) return `${formatPortions(amount)} ${amount > 1 ? 'portions' : 'portion'}`;
  if (isMeasured(food)) return `${amountText(amount)} ${food.u}`;
  return `${amountText(amount)} ${amount === 1 ? food.u : pluralWord(food.u)}`;
}

/* A food in a meal of your own, as it is shown: a share of a meal is seldom a round amount, so 16.67 g is said as 17 and
   0.33 bananas as a third. What is stored, and the calories, stay exact. */
const SHARES = [['⅛', 1 / 8], ['⅙', 1 / 6], ['⅕', 1 / 5], ...FRACTIONS];

// The nearest whole gram or ml, and half ones under 10. A counted food keeps its amount
export function roundPart(food, amount) {
  if (food.u !== 'g' && food.u !== 'ml') return amount;
  return (amount < 10 ? Math.round(amount * 2) / 2 : Math.round(amount)) || amount;
}

export function formatPart(food, amount) {
  if (food.u === 'g' || food.u === 'ml') return formatAmount(food, roundPart(food, amount));
  const whole = Math.floor(amount);
  const far = (part) => Math.abs(amount - whole - part);
  const [sign, part] = [...SHARES, ['', 0], ['', 1]].reduce((best, share) => (far(share[1]) < far(best[1]) - 1e-9 ? share : best));
  const n = whole + part;
  return n === 0 ? formatAmount(food, amount) : `${sign ? `${whole || ''}${sign}` : n} ${n <= 1 ? food.u : pluralWord(food.u)}`;
}

// "2 slices" for 50 g of bread, or nothing when the amount isn't a whole number of them
export function countedAmount(food, amount) {
  if (!food.w || !food.o) return '';
  const n = amount / food.w;
  if (n < 0.5 || Math.abs(n - Math.round(n * 2) / 2) > 0.001) return '';
  return `${amountText(n)} ${n <= 1 ? food.o : pluralWord(food.o)}`;
}

// The meal a clock time falls in, by the owner's own hours: breakfast before 12, lunch from 12 to 3,
// dinner from 7 to 9, snacks at any other time. Only the first one shown; it can always be changed
export function mealAt(minutes) {
  if (minutes < 12 * 60) return 0;
  if (minutes < 15 * 60) return 1;
  if (minutes >= 19 * 60 && minutes < 21 * 60) return 2;
  return 3;
}

// The meal the Add food screen opens on: the clock's; on a past day (nowMinutes is null), the first
// meal with nothing in it
export function startingMeal(items, nowMinutes) {
  if (nowMinutes !== null) return mealAt(nowMinutes);
  const used = new Set((items ?? []).map((item) => item.m));
  return [0, 1, 2, 3].find((m) => !used.has(m)) ?? 3;
}

export function groupByMeal(items) {
  return MEALS.map((name, m) => {
    const list = (items ?? []).filter((item) => item.m === m);
    return { m, name, items: list, ...sumItems(list) };
  }).filter((group) => group.items.length > 0);
}

// Two days meal by meal, for reading across: each meal either day has, with its group on both days or null
export function pairMeals(left, right) {
  const days = [groupByMeal(left), groupByMeal(right)];
  return MEALS.map((name, m) => ({ m, name, sides: days.map((groups) => groups.find((group) => group.m === m) ?? null) }))
    .filter((meal) => meal.sides.some(Boolean));
}

const SITTING_GAP = 45; // minutes between two foods of one sitting

// The day by the clock: foods logged close together are one sitting, named by when it began, never by a
// meal. Foods logged on a later day have no time (start is null), so they come last.
export function groupByTime(items) {
  const timed = (items ?? []).filter((item) => item.t !== null).sort((a, b) => a.t - b.t);
  const groups = [];
  for (const item of timed) {
    const last = groups.at(-1);
    if (last && item.t - last.items.at(-1).t <= SITTING_GAP) last.items.push(item);
    else groups.push({ start: item.t, items: [item] });
  }
  const untimed = groupByMeal((items ?? []).filter((item) => item.t === null)).flatMap((group) => group.items);
  if (untimed.length > 0) groups.push({ start: null, items: untimed });
  return groups.map((group) => ({ ...group, kcal: sumItems(group.items).kcal }));
}

export function biggestFirst(items) {
  return [...(items ?? [])].sort((a, b) => b.k - a.k);
}

// Every day from the newest back, so the first match is the latest
const newestDays = (log) => Object.keys(log.days).sort().reverse();

// How much of each food was logged last, and on which day it was: { id: { a, day } }
export function lastAmounts(log) {
  const last = {};
  for (const day of newestDays(log)) {
    const items = log.days[day];
    for (let n = items.length - 1; n >= 0; n -= 1) {
      const { f, a } = items[n];
      if (!Object.hasOwn(last, f)) last[f] = { a, day };
    }
  }
  return last;
}

// The amounts of a food logged most often, where the slide holds for a moment
export function pastAmounts(log, id, max = 5) {
  const counts = new Map();
  for (const day of newestDays(log)) {
    for (const item of log.days[day]) {
      if (item.f === id) counts.set(item.a, (counts.get(item.a) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, max).map(([a]) => a);
}

const RECENT_DAYS = 60; // days with food on them, so what you ate a season ago makes room

// The foods you log most, for one meal: the most often in that meal first, then the most often in
// any, and of two the same the one logged last. Only foods you have logged, never one Scale suggests.
export function usualFoods(log, meal) {
  const foods = new Map();
  for (const day of newestDays(log).slice(0, RECENT_DAYS)) {
    for (const item of [...log.days[day]].reverse()) {
      const count = foods.get(item.f) ?? { here: 0, all: 0 };
      if (isMeal(getFood(log, item.f))) continue; // they have a list of their own
      foods.set(item.f, { here: count.here + (item.m === meal ? 1 : 0), all: count.all + 1 });
    }
  }
  return [...foods].sort(([, a], [, b]) => b.here - a.here || b.all - a.all).map(([id]) => id);
}

export const SLIDE_PX = 10; // finger travel for one step
export const SLIDE_HOLD_PX = 22; // extra travel to leave an amount logged before
const AWAY_PX = 120; // about 2 cm on an iPhone: far enough that a thumb never does it by accident
const BACK_PX = 40; // nearer than that by this much before it counts as back, so the edge doesn't flicker

// How much one tick of the slide is worth, to fit the food: 1 g where a gram counts (oil, nuts, a spoon of sugar)
// and for what is weighed out dry in small amounts (oats, flour, raw dal), 10 where a bowl or a glass is poured,
// 5 for the rest. Never coarser than the food's own step, and that one stays where it is a piece: an egg,
// a date (8 g), a biscuit (7 g), a slice whose weight is known.
export function stepOf({ u, k, a, s, w }) {
  if (u !== 'g' && u !== 'ml') return s;
  if (s > 5 && (s === w || s % 5 !== 0)) return s;
  const isSmall = a < 30 || (k >= 3.3 && a <= 50);
  const isPoured = a >= 200 || (u === 'ml' && a >= 100);
  return Math.min(s, isSmall ? 1 : isPoured ? 10 : 5);
}

// One step up or down from an amount, stopping at the amounts in between that were logged before
export function nextAmount(amount, dir, step, stops) {
  const n = amount / step;
  let next = dir > 0 ? (Math.floor(n + 1e-6) + 1) * step : (Math.ceil(n - 1e-6) - 1) * step;
  for (const s of stops) {
    if (dir > 0 ? s > amount + 1e-6 && s < next : s < amount - 1e-6 && s > next) next = s;
  }
  return Math.round(next * 100) / 100;
}

// The amount under a finger that slid dx pixels: left is more. It holds at the amount it started from
// and at amounts logged before. travel is how far the ruler moves with it.
export function slideAmount(start, dx, step, stops = []) {
  const dir = dx < 0 ? 1 : -1;
  const holds = new Set([...stops, start]);
  let left = Math.abs(dx) - SLIDE_HOLD_PX / 2;
  let amount = start;
  let travel = 0;
  if (left < 0) return { amount, held: true, travel: 0 };
  for (;;) {
    const next = nextAmount(amount, dir, step, holds);
    if (next < Math.min(step, start) || next > MAX_AMOUNT) return { amount, held: holds.has(amount), travel: -dir * travel };
    if (left < SLIDE_PX) return { amount, held: false, travel: -dir * (travel + left) };
    left -= SLIDE_PX;
    travel += SLIDE_PX;
    amount = next;
    if (holds.has(amount)) {
      if (left < SLIDE_HOLD_PX) return { amount, held: true, travel: -dir * travel };
      left -= SLIDE_HOLD_PX;
    }
  }
}

// Whether a finger sliding sideways has gone up or down, which is how it gives up. The further it
// has slid the more room it has, because a thumb swings in an arc. wasAway: it had already gone.
export function isAway(dx, dy, wasAway = false) {
  return Math.abs(dy) > AWAY_PX - (wasAway ? BACK_PX : 0) + Math.abs(dx) * 0.4;
}

// Keeps a food of your own with the log. Logged items keep the calories they had.
export function putFood(log, id, food) {
  const clean = cleanFood(food);
  return clean ? { ...log, foods: { ...log.foods, [id]: clean } } : log;
}

function withDay(log, day, items) {
  const days = { ...log.days, [day]: items };
  if (items.length === 0) delete days[day];
  return { ...log, days };
}

// Logs foods on a day. Each entry is { f, a, m, t, i }. A food logged for the first time is kept with the log,
// so the log can be read without Scale's own list.
export function addItems(log, day, entries) {
  let next = log;
  const added = [];
  for (const entry of entries) {
    const food = getFood(log, entry.f);
    if (!food) continue;
    if (!Object.hasOwn(next.foods, entry.f)) next = { ...next, foods: { ...next.foods, [entry.f]: { ...food } } };
    const item = { i: entry.i, f: entry.f, a: entry.a, m: entry.m, t: entry.t ?? null, k: foodKcal(food, entry.a), p: foodProtein(food, entry.a) };
    if (isMeal(food)) {
      item.r = partsOf(food, entry.a);
      Object.assign(item, partsTotal(next, item.r));
    }
    added.push(item);
    next = withDay(next, day, [...(next.days[day] ?? []), item]);
  }
  return { log: next, added };
}

// Moves logged foods to a meal, right after another food in it, or first in it for null. The day's
// list is in the order the foods are shown in. The same log if that changes nothing.
export function placeItems(log, day, ids, meal, after) {
  const items = log.days[day] ?? [];
  const moved = items.filter((item) => ids.includes(item.i)).map((item) => (item.m === meal ? item : { ...item, m: meal }));
  const next = items.filter((item) => !ids.includes(item.i));
  const before = next.findIndex((item) => (after === null ? item.m === meal : item.i === after));
  const at = before < 0 ? next.length : after === null ? before : before + 1;
  next.splice(at, 0, ...moved);
  const shown = (list) => groupByMeal(list).flatMap((group) => group.items);
  const now = shown(items);
  const isSame = shown(next).every((item, n) => item === now[n]);
  return isSame ? log : withDay(log, day, next);
}

// A logged food with something else about it. Of a meal of your own, its foods go with its portions
export function changedItem(log, item, patch) {
  const next = { ...item, ...patch };
  if (patch.a !== undefined && patch.a !== item.a) {
    const food = getFood(log, item.f);
    next.k = foodKcal(food, next.a);
    next.p = foodProtein(food, next.a);
    if (item.r) {
      next.r = scaleParts(item.r, next.a / item.a);
      Object.assign(next, partsTotal(log, next.r));
    }
  }
  return next;
}

// A logged meal of your own with another amount of one of its foods, or without that food for null
export function withPart(log, item, n, amount) {
  const r = amount === null ? item.r.filter((_, i) => i !== n) : item.r.map((part, i) => (i === n ? [part[0], amount] : part));
  const { k, p } = partsTotal(log, r);
  return { ...item, r, k, p };
}

export function changePart(log, day, itemId, n, amount) {
  return withDay(log, day, log.days[day].map((item) => (item.i === itemId ? withPart(log, item, n, amount) : item)));
}

export function changeItem(log, day, itemId, patch) {
  return withDay(log, day, (log.days[day] ?? []).map((item) => (item.i === itemId ? changedItem(log, item, patch) : item)));
}

export function removeItem(log, day, itemId) {
  return withDay(log, day, (log.days[day] ?? []).filter((item) => item.i !== itemId));
}

// Adds what a backup has and this log doesn't: foods, and whole days with no food logged here
export function mergeFoodLog(mine, backup) {
  // The grid is the one with more days of food behind it: a phone tried for a day takes the backup's
  const isBackupLonger = Object.keys(backup.days).length > Object.keys(mine.days).length;
  const merged = { foods: { ...backup.foods, ...mine.foods }, grid: isBackupLonger ? backup.grid ?? mine.grid : mine.grid, days: { ...mine.days } };
  let daysAdded = 0;
  for (const [key, items] of Object.entries(backup.days)) {
    if (merged.days[key]) continue;
    merged.days[key] = items;
    daysAdded += 1;
  }
  return { log: merged, daysAdded };
}

// After a restore, a day with foods but no calories takes the foods' total. Calories typed here that are
// less than the backup's foods can't be that day's total, so they stay as typed beside them.
export function fillFoodCalories(entries, log) {
  let next = entries;
  for (const [key, items] of Object.entries(log.days)) {
    const { kcal } = sumItems(items);
    const typed = next[key]?.calories ?? 0;
    if (typeof next[key]?.calories !== 'number' || typed < kcal) next = upsertEntry(next, key, { calories: typed + kcal });
  }
  return next;
}

// The words of a name or a search, in any script. The vowel signs of Hindi and other scripts are marks (\p{M}), part of the word
export const words = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}\p{M}\p{Nd}%]+/u).filter(Boolean);

// Everyday spellings, and the one the foods have. Here and not among a food's other words (x), since a
// logged food keeps the words it had
const SPELLINGS = {
  omelette: 'omelet', omlette: 'omelet', omlet: 'omelet', panneer: 'paneer', panner: 'paneer', chapatti: 'chapati', chapathi: 'chapati',
  chilli: 'chili', dhal: 'dal', cornflour: 'cornstarch', yoghurt: 'yogurt', yougurt: 'yogurt', brocolli: 'broccoli', broccolli: 'broccoli',
  bannana: 'banana', mayonaise: 'mayonnaise', courgette: 'zucchini', rajmah: 'rajma', channa: 'chana', soyabean: 'soybean',
};

// And two words written as one
const COMPOUNDS = { cornflakes: 'corn flakes', cornflake: 'corn flakes', peanutbutter: 'peanut butter', gulabjamun: 'gulab jamun' };
export const partCompounds = (text) => text.toLowerCase().replace(/\p{L}+/gu, (word) => (Object.hasOwn(COMPOUNDS, word) ? COMPOUNDS[word] : word));

// The other words a typed one may stand for: "bananas" is also "banana", and "omelette" is "omelet". It is
// a whole word, so what it stands for has to be a whole word of the name as well.
export function otherForms(word) {
  const forms = [];
  if (word.length >= 4 && word.endsWith('s') && !word.endsWith('ss')) {
    forms.push(word.slice(0, -1));
    if (word.endsWith('es')) forms.push(word.slice(0, -2));
    if (word.endsWith('ies')) forms.push(`${word.slice(0, -3)}y`);
  }
  for (const form of [word, ...forms]) if (Object.hasOwn(SPELLINGS, form)) forms.push(SPELLINGS[form]);
  return forms;
}

// Whether a name has the typed words one after the other, the last of them perhaps not finished
export function hasPhrase(name, text) {
  const phrase = words(text).join(' ');
  return phrase !== '' && ` ${words(name).join(' ')}`.includes(` ${phrase}`);
}

// A name in pieces, [text, isLit], where the lit ones are what was typed: the beginning of the first word
// that each typed word fits, as in scoreFood. One dull piece if it fits by the food's other words only.
export function litParts(name, text) {
  const inName = [...name.matchAll(/[\p{L}\p{M}\p{Nd}%]+/gu)].map((match) => ({ at: match.index, raw: match[0], word: words(match[0])[0] ?? '' }));
  const lit = new Array(name.length).fill(false);
  for (const token of words(text)) {
    const one = otherForms(token);
    const hit = inName.find(({ word }) => word.startsWith(token) || one.includes(word));
    if (!hit) continue;
    // Counted without accents, which the name may have and the typed word not
    let left = Math.min(token.length, hit.word.length);
    let end = hit.at;
    for (const char of hit.raw) {
      const size = (words(char)[0] ?? '').length;
      if (left <= 0 && size > 0) break;
      left -= size;
      end += char.length;
    }
    lit.fill(true, hit.at, end);
  }
  const parts = [];
  for (let i = 0; i < name.length; i += 1) {
    if (i > 0 && lit[i] === lit[i - 1]) parts.at(-1)[0] += name[i];
    else parts.push([name[i], lit[i]]);
  }
  return parts;
}

// How well a food fits, or null. It fits loosely when a word is only the beginning of one of the food's
// other words: "kheer" of "kheera", which is another food altogether once "kheer" is all that was meant.
function scoreFood(food, tokens, used) {
  const name = words(food.n);
  const other = words(food.x ?? '');
  let score = 0;
  let isLoose = false;
  for (const token of tokens) {
    const one = otherForms(token);
    const isWhole = (w) => w === token || one.includes(w);
    const at = name.findIndex((w) => w.startsWith(token) || isWhole(w));
    if (at >= 0) score += 10 - Math.min(at, 4) + (isWhole(name[at]) ? 4 : 0);
    else if (other.some(isWhole)) score += 7;
    else if (other.some((w) => w.startsWith(token))) {
      score += 4;
      isLoose = true;
    } else return null;
  }
  return { score: score + (used ? 3 : 0) - name.length * 0.3, isLoose };
}

// The foods a typed word means, best first: names before other words, whole words before
// beginnings, and foods logged before ahead of the rest
export function rankFoods(log, query) {
  const tokens = words(query);
  if (tokens.length === 0) return [];
  const last = lastAmounts(log);
  const all = { ...COMMON_FOODS, ...log.foods };
  return Object.entries(all)
    .filter(([, food]) => !food.z)
    .map(([id, food]) => ({ id, ...scoreFood(food, tokens, Boolean(last[id])) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score);
}


// Nutrition facts available offline for one food, whatever its amount
export function describeFood(food) {
  const per100 = food.u === 'g' || food.u === 'ml';
  return {
    perLabel: per100 ? `Per 100 ${food.u}` : `Per ${food.u}`,
    perKcal: per100 ? Math.round(food.k * 100) : Math.round(food.k),
    perProtein: per100 ? Math.round(food.p * 1000) / 10 : Math.round(food.p * 10) / 10,
    density: food.k > 0 ? Math.round(((food.p / food.k) * 100) * 10) / 10 : null,
    portion: food.w ? `1 ${food.o || food.u} is ${food.w} g` : null,
    barcode: food.c || null,
  };
}
