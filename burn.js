// How many calories a person burns a day (their TDEE), worked out from the food and weight they log.
// Pure rules with no DOM, storage or clock, tested in tests/burn.test.js.
//
// Each day it holds two beliefs, true weight and daily burn, and how sure it is of each (a Kalman
// filter). Food in minus the burn says what the scale should read next; what it really reads corrects
// both. How it was tested, on whom, and how far off it is: "Daily calorie burn" in PROGRESS.md.
import { addDays, BURN_GAP_MAX, formatCalories } from './scale-core.js';

// Every setting is here, so a better one is a change of one number
export const BURN = Object.freeze({
  startKcal: 2300, // the burn assumed before any data, give or take startSpread
  startSpread: 400,
  startWeightSpread: 0.545, // kg the first weigh-in may be off by
  kcalPerKg: 7700,
  kcalPerKgLost: 25.8, // the burn falls this much a day for each kg lost (CALERIE, PMC4515869)
  foodKg: 1.145, // food and water on the scale for each 1,000 kcal more a day than usual
  foodDays: 1.521, // and how many days that takes to come and go
  weightDrift: 0.04, // kg a day the true weight can move that food doesn't explain
  burnDrift: 18, // kcal a day the burn can change by itself
  scaleNoise: 0.65, // kg one weigh-in is off by
  skippedSpread: 400, // kcal a skipped day may differ from the usual one
  // A day's food counts between these: at least 800 kcal and half the usual day, at most 4 usual days
  fullLeast: 800,
  fullShare: 0.5,
  fullMost: 4,
  typoKg: 5, // a weigh-in this far from the ones beside it is a typing mistake
  // Nothing is shown until all four are met
  leastDays: 21,
  leastFoodDays: 14,
  leastWeighIns: 4,
  mostSpread: 175,
  recentDays: 42, // only food days and weigh-ins this recent count; with fewer food days it's early
  rangeWidth: 1.4, // the filter is too sure of itself: widened so the truth is inside 2 times in 3
  roundTo: 50, // the step of − and + on the calorie target
  leastTarget: 1200, // the button never sets a target under this
});

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
const median = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

// Every day from the first weigh-in to today. Today's food is left out: the day isn't over.
function listDays(entries, todayKey) {
  const first = Object.keys(entries || {}).filter((k) => k <= todayKey && isNumber(entries[k].weightKg)).sort()[0];
  const days = [];
  for (let key = first; key && key <= todayKey; key = addDays(key, 1)) {
    const { weightKg, calories } = entries[key] || {};
    days.push({
      weightKg: isNumber(weightKg) ? weightKg : null,
      kcal: key < todayKey && calories > 0 ? calories : null,
    });
  }
  return days;
}

// Says which days have all their food logged, compared with the four weeks up to them
function markFullDays(days) {
  const all = days.filter((d) => d.kcal).map((d) => d.kcal);
  days.forEach((day, t) => {
    if (!day.kcal) return;
    const recent = days.slice(Math.max(0, t - 27), t + 1).filter((d) => d.kcal).map((d) => d.kcal);
    const usual = median(recent.length >= 5 ? recent : all);
    day.isFull = day.kcal >= Math.max(BURN.fullLeast, BURN.fullShare * usual) && day.kcal <= BURN.fullMost * usual;
  });
}

// The food each day is taken to have had: its own, or the mean of the two weeks before a skipped day
function listIntake(days) {
  const full = days.filter((d) => d.isFull).map((d) => d.kcal);
  const usual = full.length ? mean(full) : BURN.startKcal;
  return days.map((day, t) => {
    if (day.isFull) return day.kcal;
    const recent = days.slice(Math.max(0, t - 14), t).filter((d) => d.isFull).map((d) => d.kcal);
    return recent.length ? mean(recent) : usual;
  });
}

function dropWeightTypos(days) {
  const weighed = days.filter((d) => d.weightKg !== null);
  if (weighed.length < 3) return;
  const typos = weighed.filter((day, i) => {
    const from = Math.min(Math.max(0, i - 1), weighed.length - 3);
    const usual = median(weighed.slice(from, from + 3).map((d) => d.weightKg));
    return Math.abs(day.weightKg - usual) > BURN.typoKg;
  });
  for (const day of typos) day.weightKg = null;
}

/* How sure the filter is: the spread of the weight (ww), of the burn (bb) and of both together (wb).
   It depends only on which days have food and weight, never on the numbers, so it can also be run
   ahead to say how many more days are needed. */
const startSpread = () => ({ ww: BURN.startWeightSpread ** 2, wb: 0, bb: BURN.startSpread ** 2 });

// Overnight. skipped: how many days in a row, up to yesterday, had no full food. Days skipped one after
// another tend to be off the same way, as on a holiday, so their doubt adds up faster than day by day.
function nextSpread({ ww, wb, bb }, skipped) {
  const keep = 1 - BURN.kcalPerKgLost / BURN.kcalPerKg;
  const k = -1 / BURN.kcalPerKg;
  const doubt = skipped ? (2 * skipped - 1) * (BURN.skippedSpread / BURN.kcalPerKg) ** 2 : 0;
  return {
    ww: keep * keep * ww + 2 * keep * k * wb + k * k * bb + BURN.weightDrift ** 2 + doubt,
    wb: keep * wb + k * bb,
    bb: bb + BURN.burnDrift ** 2,
  };
}

// After a weigh-in, with the share of its surprise that goes to the weight and to the burn
function weighInSpread({ ww, wb, bb }) {
  const total = ww + BURN.scaleNoise ** 2;
  const toWeight = ww / total;
  const toBurn = wb / total;
  return { toWeight, toBurn, spread: { ww: (1 - toWeight) * ww, wb: (1 - toWeight) * wb, bb: bb - toBurn * wb } };
}

// spread: as it was after the last weigh-in, so the days between two of them don't hide a number again
function isReady(days, spread) {
  const recent = days.slice(-BURN.recentDays);
  return (
    days.length >= BURN.leastDays &&
    recent.filter((d) => d.isFull).length >= BURN.leastFoodDays &&
    recent.filter((d) => d.weightKg !== null).length >= BURN.leastWeighIns &&
    Math.sqrt(spread.bb) <= BURN.mostSpread
  );
}

// How many days after today it will be ready, if food and weight are logged from now on
function countDaysLeft(days, spread) {
  const ahead = days.map((d) => ({ ...d }));
  let next = spread;
  let n = 0;
  do {
    if (ahead.length) {
      ahead.at(-1).isFull = true;
      next = weighInSpread(nextSpread(next, 0)).spread;
    }
    ahead.push({ weightKg: 1 });
    n += 1;
  } while (n < 99 && !isReady(ahead, next));
  return n;
}

/* entries: the days as Scale stores them. Returns { ready: false, daysLeft }, or ready with
   kcal (the burn a day), low and high (the truth is between them about 2 times in 3), isEarly, and
   skipped of the last recentDays days, which had too little food logged to count. */
export function estimateBurn(entries, todayKey) {
  const days = listDays(entries, todayKey);
  markFullDays(days);
  dropWeightTypos(days);
  // A first weigh-in that was a typing mistake is no start
  days.splice(0, Math.max(0, days.findIndex((d) => d.weightKg !== null)));
  const intake = listIntake(days);

  let spread = startSpread();
  let atWeighIn = spread;
  let skipped = 0;
  const firstKg = days[0]?.weightKg;
  let weight = firstKg; // without the food and water of the last days
  let burnAtFirst = BURN.startKcal; // what the burn would be at the first weight
  const usualFood = days.length ? mean(intake.slice(0, 14)) : 0;
  let food = usualFood;
  const burnNow = () => burnAtFirst + BURN.kcalPerKgLost * (weight - firstKg);

  days.forEach((day, t) => {
    if (t === 0) return;
    skipped = days[t - 1].isFull ? 0 : skipped + 1;
    weight += (intake[t - 1] - burnNow()) / BURN.kcalPerKg;
    food += (1 - Math.exp(-1 / BURN.foodDays)) * (intake[t - 1] - food);
    spread = nextSpread(spread, skipped);
    if (day.weightKg === null) return;
    const surprise = day.weightKg - (weight + (BURN.foodKg * (food - usualFood)) / 1000);
    const after = weighInSpread(spread);
    weight += after.toWeight * surprise;
    burnAtFirst += after.toBurn * surprise;
    spread = after.spread;
    atWeighIn = spread;
  });

  if (!isReady(days, atWeighIn)) return { ready: false, daysLeft: countDaysLeft(days, spread) };
  const kcal = burnNow();
  const margin = BURN.rangeWidth * Math.sqrt(spread.bb);
  const recent = days.slice(-BURN.recentDays - 1, -1);
  return {
    ready: true,
    kcal,
    low: kcal - margin,
    high: kcal + margin,
    isEarly: days.filter((d) => d.isFull).length < BURN.recentDays,
    skipped: recent.filter((d) => !d.isFull).length,
    recentDays: recent.length,
  };
}

const roundBurn = (kcal) => Math.round(kcal / BURN.roundTo) * BURN.roundTo;

// What Settings says about it: the number beside the label, and the sentences under them
export function describeBurn(estimate) {
  if (!estimate.ready) {
    const { daysLeft } = estimate;
    return { value: '', status: `Needs more data. Log food and weight for ${daysLeft} more day${daysLeft === 1 ? '' : 's'}.` };
  }
  const { kcal, low, high, isEarly, skipped, recentDays } = estimate;
  const round = (v) => formatCalories(roundBurn(v));
  let status = isEarly ? `Early estimate, with ${round(kcal)} in the middle.` : `Likely between ${round(low)} and ${round(high)}.`;
  if (skipped === 1) status += ` 1 of the last ${recentDays} days was skipped because its food looked incomplete.`;
  if (skipped > 1) status += ` ${skipped} of the last ${recentDays} days were skipped because their food looked incomplete.`;
  return { value: isEarly ? `${round(low)} to ${round(high)}` : `About ${round(kcal)}`, status };
}

// The calorie target that is `gap` under the burn, and what eating that does. The gap stops growing at
// the least target; mostGap is where.
export function planTarget({ kcal }, wantedGap) {
  const burn = roundBurn(kcal);
  const mostGap = Math.max(0, Math.min(BURN_GAP_MAX, burn - BURN.leastTarget));
  const gap = Math.min(wantedGap, mostGap);
  const kgAWeek = ((gap * 7) / BURN.kcalPerKg).toFixed(2);
  let status = gap === 0 ? 'Your weight stays about the same.' : `About ${kgAWeek} kg lost a week.`;
  // A burn this low mostly means food that wasn't logged, so nothing is said about the weight
  if (burn < BURN.leastTarget) status = `Scale doesn’t set a target under ${formatCalories(BURN.leastTarget)}.`;
  return {
    gap,
    mostGap,
    target: Math.max(BURN.leastTarget, burn - gap),
    status,
  };
}
