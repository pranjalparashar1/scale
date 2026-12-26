// How many calories a day's steps add to its calorie target or take off it. Pure rules with no DOM, storage or
// clock, tested in tests/walking.test.js. Where the numbers come from: "Calories from walking" in PROGRESS.md.
//
// Only the steps above or below the usual count. The daily calorie burn is worked out from food and weight,
// so the usual walking is already in it, and counting every step would count that walking twice.
import { addDays } from './scale-core.js';

export const WALKING = Object.freeze({
  stepPerHeight: 0.414, // a step's length as a share of the height
  kcalPerKgKm: 0.53, // what walking a kilometre on the level costs for each kg, on top of resting
  kept: 0.72, // the body saves the rest elsewhere on active days (Careau 2021, PMC8551017)
  usualDays: 28, // the usual is the average of the days with steps among this many before the day
  leastDays: 14, // and there is none with fewer of them
  roundTo: 10,
});

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

export function kcalPerStep(heightCm, weightKg) {
  return (((heightCm / 100) * WALKING.stepPerHeight) / 1000) * weightKg * WALKING.kcalPerKgKm * WALKING.kept;
}

/* A Map from each day whose target changes to the kcal it changes by, up or down. Today only ever goes up,
   because a day that isn't over can still get its steps. */
export function listWalking(entries, heightCm, todayKey) {
  const changes = new Map();
  if (!isNumber(heightCm)) return changes;
  const keys = Object.keys(entries || {}).sort();
  // Before the first weigh-in, that one is the nearest there is
  let weightKg = entries[keys.find((key) => isNumber(entries[key].weightKg))]?.weightKg;
  if (!isNumber(weightKg)) return changes;

  let recent = []; // the days before this one that have steps
  for (const key of keys) {
    if (key > todayKey) break;
    const entry = entries[key];
    if (isNumber(entry.weightKg)) weightKg = entry.weightKg;
    if (!isNumber(entry.steps)) continue;
    const from = addDays(key, -WALKING.usualDays);
    recent = recent.filter((day) => day.key >= from);
    if (recent.length >= WALKING.leastDays) {
      const usual = recent.reduce((sum, day) => sum + day.steps, 0) / recent.length;
      const kcal = Math.round(((entry.steps - usual) * kcalPerStep(heightCm, weightKg)) / WALKING.roundTo) * WALKING.roundTo;
      if (kcal > 0 || (kcal < 0 && key < todayKey)) changes.set(key, kcal);
    }
    recent.push({ key, steps: entry.steps });
  }
  return changes;
}
