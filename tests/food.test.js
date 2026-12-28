import test from 'node:test';
import assert from 'node:assert/strict';
import { findFoods } from '../food-table.js';
import { COMMON_FOODS } from '../food-common.js';
import {
  addItems,
  biggestFirst,
  caloriesAfter,
  changeItem,
  changePart,
  countedAmount,
  describeFood,
  dropMeal,
  emptyFoodLog,
  fillFoodCalories,
  formatAmount,
  formatPart,
  formatPortions,
  getFood,
  groupByMeal,
  groupByTime,
  ownMeals,
  pairMeals,
  partsOf,
  plainFractions,
  hasPhrase,
  litParts,
  isAway,
  lastAmounts,
  mealAt,
  mergeFoodLog,
  parseFoodLog,
  pastAmounts,
  placeItems,
  proteinRating,
  putFood,
  putMeal,
  removeItem,
  sanitizeFoodLog,
  rankFoods,
  otherForms,
  slideAmount, stepOf,
  startingMeal,
  sumItems,
  typedRest,
  usualFoods,
  words,
} from '../food-core.js';

const searchFoods = (log, query, max = 8) => rankFoods(log, query).slice(0, max).map((hit) => hit.id);

const DAY = '2026-12-20';
let serial = 0;
const entry = (f, a, m = 0, t = 500) => ({ f, a, m, t, i: `t${(serial += 1)}` });
const logWith = (entries, day = DAY, log = emptyFoodLog()) => addItems(log, day, entries).log;

test('1.44.0: every everyday food has a name, a unit and sane values', () => {
  const names = new Set();
  for (const [id, food] of Object.entries(COMMON_FOODS)) {
    assert.ok(food.n && !names.has(food.n), `${id} needs its own name`);
    names.add(food.n);
    const perGram = food.u === 'g' || food.u === 'ml';
    assert.ok(food.k > 0 && food.k <= (perGram ? 9 : 500), `${id}: ${food.k} kcal`);
    // Protein has 4 kcal a gram, so it can't hold more energy than the food does (rounding aside)
    assert.ok(food.p * 4 <= food.k * 1.15 + 0.01, `${id}: ${food.p} g protein in ${food.k} kcal`);
    assert.ok(food.a >= food.s && food.s > 0, `${id}: usual amount and step`);
  }
});

test('1.44.0: logging a food keeps its kcal, and the day adds up to whole numbers', () => {
  const log = logWith([entry('egg', 2), entry('bread', 50), entry('rice', 60, 2)]);
  assert.deepEqual(log.days[DAY].map((i) => i.k), [143, 134, 219]);
  assert.equal(sumItems(log.days[DAY]).kcal, 143 + 134 + 219);
  assert.deepEqual(groupByMeal(log.days[DAY]).map((g) => [g.name, g.kcal]), [['Breakfast', 277], ['Dinner', 219]]);
  // The food is kept with the log, so a later change to Scale's list never changes a past day
  assert.equal(log.foods.egg.k, COMMON_FOODS.egg.k);
});

test('two days side by side: a meal only one day has still takes its place on both', () => {
  const day = (...meals) => meals.map(([m, k], n) => ({ i: `${m}${n}`, f: 'egg', a: 1, m, t: null, k, p: 6 }));
  const pairs = pairMeals(day([0, 100], [0, 50], [3, 20]), day([0, 70], [2, 300]));
  assert.deepEqual(pairs.map((p) => [p.name, ...p.sides.map((side) => side?.kcal ?? null)]), [['Breakfast', 150, 70], ['Dinner', null, 300], ['Snacks', 20, null]]);
  assert.deepEqual(pairMeals(undefined, []), []);
});

test('1.44.0: a day\'s calories are its foods plus what was typed', () => {
  const before = logWith([entry('egg', 2)]).days[DAY];
  const after = logWith([entry('egg', 2), entry('bread', 50)]).days[DAY];
  assert.equal(caloriesAfter(null, undefined, before), 143, 'nothing logged before');
  assert.equal(caloriesAfter(143, before, after), 277);
  assert.equal(caloriesAfter(1000, undefined, before), 1143, 'a typed total stays and the food adds to it');
  assert.equal(caloriesAfter(1143, before, []), 1000, 'deleting the food leaves the typed part');
  assert.equal(caloriesAfter(143, before, []), null, 'deleting the only food leaves nothing logged');
  assert.equal(typedRest(1143, before), 1000);
  assert.equal(typedRest(undefined, before), 0);
});

test('1.44.0: changing an amount changes only that food, and a move changes only its meal', () => {
  const log = logWith([entry('egg', 2), entry('bread', 50)]);
  const [egg, bread] = log.days[DAY];
  const more = changeItem(log, DAY, egg.i, { a: 3 });
  assert.equal(more.days[DAY][0].k, 215);
  assert.deepEqual(more.days[DAY][1], bread);
  assert.deepEqual(changeItem(log, DAY, egg.i, { m: 3 }).days[DAY][0], { ...egg, m: 3 });
  const none = removeItem(removeItem(log, DAY, egg.i), DAY, bread.i);
  assert.equal(DAY in none.days, false, 'a day with no foods is not kept');
  assert.equal(log.days[DAY].length, 2, 'the log before is untouched, so undo can put it back');
});

test('1.44.0: amounts read as people say them', () => {
  assert.equal(formatAmount(getFood(emptyFoodLog(), 'egg'), 1), '1 egg');
  assert.equal(formatAmount(getFood(emptyFoodLog(), 'egg'), 2.5), '2.5 eggs');
  assert.equal(formatAmount(getFood(emptyFoodLog(), 'milk'), 200), '200 ml');
  assert.equal(formatAmount({ u: 'glass' }, 2), '2 glasses');
  const bread = COMMON_FOODS.bread;
  assert.equal(countedAmount(bread, 25), '1 slice');
  assert.equal(countedAmount(bread, 50), '2 slices');
  assert.equal(countedAmount(bread, 60), '');
  assert.equal(countedAmount(COMMON_FOODS.rice, 60), '');
});

test('1.44.0: the last amount is the newest one, and past amounts come most used first', () => {
  let log = logWith([entry('rice', 60), entry('rice', 55)], '2026-12-18');
  log = logWith([entry('rice', 55), entry('rice', 70)], '2026-12-19', log);
  assert.deepEqual(lastAmounts(log).rice, { a: 70, day: '2026-12-19' });
  assert.equal(pastAmounts(log, 'rice')[0], 55);
  assert.deepEqual(new Set(pastAmounts(log, 'rice')), new Set([55, 60, 70]));
});

test('1.44.0, 1.61.0: sliding left is more, and it holds at the start and at amounts logged before', () => {
  assert.deepEqual(slideAmount(55, 0, 5), { amount: 55, held: true, travel: 0 });
  assert.equal(slideAmount(55, -21, 5).amount, 60);
  assert.equal(slideAmount(55, 21, 5).amount, 50);
  // From 12 the first step lands on a whole multiple of 5
  assert.equal(slideAmount(12, -21, 5).amount, 15);
  // 62 was logged before, so it is a stop between 60 and 65, and leaving it takes 22 px more
  const stops = [62];
  assert.equal(slideAmount(55, -21, 5, stops).amount, 60);
  assert.deepEqual(slideAmount(55, -31, 5, stops), { amount: 62, held: true, travel: -20 });
  assert.equal(slideAmount(55, -62, 5, stops).amount, 62);
  assert.equal(slideAmount(55, -63, 5, stops).amount, 65);
  // It never goes under one step, and never runs away
  assert.equal(slideAmount(10, 4000, 5).amount, 5);
  assert.ok(slideAmount(4990, -4000, 5).amount <= 5000);
  let last = 0;
  for (let dx = 0; dx > -300; dx -= 1) {
    const { amount } = slideAmount(20, dx, 5, [30, 45]);
    assert.ok(amount >= last);
    last = amount;
  }
});

test('1.61.0: a finger that swings while it slides stays on, one that leaves up or down cancels', () => {
  assert.equal(isAway(0, 120), false);
  assert.equal(isAway(0, -121), true);
  assert.equal(isAway(-150, 170), false, 'the arc of a thumb');
  assert.equal(isAway(150, -190), true);
  assert.equal(isAway(0, 90, true), true, 'still away a little nearer than where it left');
  assert.equal(isAway(0, 80, true), false);
});

test('1.211.0: the Add food screen opens on the meal of the hour', () => {
  const at = (hours, minutes = 0) => mealAt(hours * 60 + minutes);
  assert.deepEqual([at(0), at(8), at(11, 59)], [0, 0, 0], 'breakfast before 12');
  assert.deepEqual([at(12), at(14, 59)], [1, 1], 'lunch from 12 to 3');
  assert.deepEqual([at(19), at(20, 59)], [2, 2], 'dinner from 7 to 9');
  assert.deepEqual([at(15), at(18, 59), at(21), at(23, 59)], [3, 3, 3, 3], 'snacks at any other time');
  assert.equal(startingMeal([], 480), 0);
  assert.equal(startingMeal([{ m: 0, t: 710 }], 725), 1, 'the clock wins over the food just logged');
  assert.equal(startingMeal([{ m: 0, t: null }, { m: 1, t: null }], null), 2, 'a past day opens on its first empty meal');
});

test('1.64.0: the foods to add are the ones you log, the most in this meal first', () => {
  assert.deepEqual(usualFoods(emptyFoodLog(), 0), [], 'nothing Scale made up');
  let log = logWith([entry('egg', 2), entry('milk', 200), entry('rice', 60, 1)], '2026-12-18');
  log = logWith([entry('egg', 2), entry('rice', 60, 1), entry('curd', 100, 1)], '2026-12-19', log);
  log = logWith([entry('oats', 50), entry('egg', 1), entry('rice', 60, 2)], '2026-12-20', log);
  assert.deepEqual(usualFoods(log, 0), ['egg', 'oats', 'milk', 'rice', 'curd']);
  assert.deepEqual(usualFoods(log, 1), ['rice', 'curd', 'egg', 'oats', 'milk']);
  // A food made from a label but never logged is not one of them, nor one whose only entry was deleted
  assert.equal(usualFoods(putFood(log, 'o:bar', { n: 'Bar', k: 4 }), 0).includes('o:bar'), false);
  const [curd] = log.days['2026-12-19'].filter((item) => item.f === 'curd');
  assert.equal(usualFoods(removeItem(log, '2026-12-19', curd.i), 1).includes('curd'), false);
});

test('1.44.0: search finds foods by any word, in English or Hindi, best first', () => {
  const log = emptyFoodLog();
  assert.equal(searchFoods(log, 'egg')[0], 'egg');
  assert.equal(searchFoods(log, 'anda')[0], 'egg');
  assert.equal(searchFoods(log, 'mil')[0], 'milk');
  assert.equal(searchFoods(log, 'moong dal')[0], 'moong-dal');
  assert.equal(searchFoods(log, 'Chicken cooked')[0], 'chicken-cooked');
  assert.deepEqual(searchFoods(log, 'zzz'), []);
  assert.deepEqual(searchFoods(log, '  '), []);
  // A food logged before comes ahead of a similar one
  assert.equal(searchFoods(logWith([entry('milk-toned', 200)]), 'doodh')[0], 'milk-toned');
});

test('1.44.0: a saved log reads back the same, and damage drops only what is damaged', () => {
  const log = logWith([entry('egg', 2), entry('dates', 24, 3, null)]);
  assert.deepEqual(parseFoodLog(JSON.stringify(log)), log);
  assert.equal(parseFoodLog('{broken'), null);
  assert.equal(parseFoodLog(null), null);
  assert.equal(sanitizeFoodLog([]), null);
  const damaged = JSON.parse(JSON.stringify(log));
  damaged.foods.bad = { n: 'Bad', k: 'lots' };
  damaged.days[DAY].push({ i: 'a', f: 'bad', a: 1 }, { i: 'b', f: 'egg', a: -2 }, null);
  damaged.days.nonsense = [];
  damaged.grid = ['egg', 'missing'];
  const clean = sanitizeFoodLog(damaged);
  assert.deepEqual(clean.days, log.days);
  assert.equal('bad' in clean.foods, false);
  assert.deepEqual(clean.grid.slice(0, 3), ['egg', null, null], 'the old grid is kept, sixteen places of it');
});

test('1.44.0: restoring adds days with no food here and never changes the others', () => {
  const phone = { ...logWith([entry('egg', 2)]), grid: ['egg'] };
  let backup = { ...logWith([entry('rice', 60)]), grid: ['rice', 'dates'] };
  backup = logWith([entry('dates', 24)], '2026-12-19', backup);
  const { log, daysAdded } = mergeFoodLog(phone, backup);
  assert.equal(daysAdded, 1);
  assert.deepEqual(log.days[DAY], phone.days[DAY]);
  // The longer log's grid stays, whichever side it is on
  assert.deepEqual(log.grid, backup.grid);
  assert.deepEqual(mergeFoodLog(backup, phone).log.grid, backup.grid);
  assert.deepEqual(mergeFoodLog(phone, phone).log.grid, phone.grid);
  assert.ok(log.foods.dates && log.foods.egg);
  // A phone with no food yet takes the backup's grid too
  assert.deepEqual(mergeFoodLog(emptyFoodLog(), backup).log.grid, backup.grid);
  // Restored foods fill in a day's calories only where the phone has none
  const entries = fillFoodCalories({ [DAY]: { calories: 1900 }, '2026-12-19': { weightKg: 70 } }, log);
  assert.deepEqual(entries, { [DAY]: { calories: 1900 }, '2026-12-19': { weightKg: 70, calories: 66 } });
  // Calories typed on the phone that are less than the restored foods stay beside them
  assert.deepEqual(fillFoodCalories({ '2026-12-19': { calories: 20 } }, log)['2026-12-19'], { calories: 86 });
});

test('a food of your own is kept with its values, and correcting it leaves past days alone', () => {
  const mine = { n: ' Granola bar ', u: 'piece', k: 180, p: 6, a: 1, s: 1, y: 1 };
  let log = putFood(emptyFoodLog(), 'o:granola bar', mine);
  assert.equal(getFood(log, 'o:granola bar').n, 'Granola bar');
  log = addItems(log, '2026-12-23', [{ i: 'a', f: 'o:granola bar', a: 2, m: 3, t: null }], '2026-12-24').log;
  log = putFood(log, 'o:granola bar', { ...mine, k: 200 });
  log = addItems(log, '2026-12-24', [{ i: 'b', f: 'o:granola bar', a: 2, m: 3, t: null }], '2026-12-24').log;
  assert.equal(log.days['2026-12-23'][0].k, 360);
  assert.equal(log.days['2026-12-24'][0].k, 400);
  assert.equal(searchFoods(log, 'granola bar')[0], 'o:granola bar');
  assert.deepEqual(sanitizeFoodLog(JSON.parse(JSON.stringify(log))), log);
  // Not a food: nothing changes
  assert.equal(putFood(log, 'o:x', { n: '', k: 10 }), log);
});

test('the protein rating is grams for every ten kcal', () => {
  assert.equal(proteinRating(112, 15), 1.34);
  assert.equal(proteinRating(120, 14), 1.17);
  assert.equal(proteinRating(150, 15), 1);
  assert.equal(proteinRating(884, 0), null);
  assert.equal(proteinRating(0, 0), null);
});

test('by the clock, foods close together are one sitting; by size, the biggest comes first', () => {
  const item = (i, t, k) => ({ i, f: 'egg', a: 1, m: 0, t, k, p: 1 });
  const items = [item('d', null, 90), item('b', 520, 100), item('a', 500, 50), item('c', 900, 300)];
  items[3].m = 1;
  assert.deepEqual(groupByTime(items).map((g) => [g.start, g.kcal, g.items.map((x) => x.i).join('')]), [
    [500, 150, 'ab'], [900, 300, 'c'], [null, 90, 'd'],
  ]);
  // Foods without a time are one group, in the order of the meals
  assert.deepEqual(groupByTime([{ ...item('a', null, 1), m: 2 }, item('b', null, 1)]).map((g) => [g.start, g.items.map((x) => x.i).join('')]), [[null, 'ba']]);
  assert.deepEqual(groupByTime([]), []);
  assert.equal(biggestFirst(items).map((x) => x.i).join(''), 'cbda');
  assert.equal(items[0].i, 'd'); // the log itself is not sorted
});

test('a plural finds the food it is the plural of', () => {
  const log = emptyFoodLog();
  const first = (query) => getFood(log, searchFoods(log, query, 1)[0])?.n;
  for (const [query, name] of [['bananas', 'Banana'], ['rotis', 'Roti'], ['idlis', 'Idli'], ['dosas', 'Dosa'], ['potatoes', 'Potato'], ['eggs', 'Egg'], ['almonds', 'Almonds']]) assert.equal(first(query), name, query);
  assert.deepEqual(otherForms('berries'), ['berrie', 'berri', 'berry']);
  assert.deepEqual(otherForms('bus'), []);
  assert.deepEqual(otherForms('glass'), []);
});

test('a number can be part of a name', () => {
  assert.equal(hasPhrase('Cadbury 5 Star', '5 star'), true);
  assert.equal(hasPhrase('Cadbury 5 Star', '5 st'), true);
  assert.equal(hasPhrase('Banana, raw 200 g', '2 bananas'), false);
  assert.equal(hasPhrase('Star biscuits, pack of 5', '5 star'), false);
  assert.equal(hasPhrase('Milk', ''), false);
});

test('describeFood returns compact offline nutrition facts with no middle dots', () => {
  const egg = describeFood(COMMON_FOODS.egg);
  assert.equal(egg.perLabel, 'Per egg');
  assert.equal(egg.perKcal, 72);
  assert.equal(egg.perProtein, 6.3);
  assert.equal(egg.portion, '1 egg is 50 g');
  assert.equal(egg.barcode, null);
  assert.equal(egg.density, 8.8);

  const milk = describeFood(COMMON_FOODS.milk);
  assert.equal(milk.perLabel, 'Per 100 ml');
  assert.equal(milk.perKcal, 61);
  assert.equal(milk.perProtein, 3.1);
  assert.equal(milk.portion, null);
  assert.equal(milk.barcode, null);

  const usda = describeFood({ n: 'Tofu', u: 'g', k: 0.76, p: 0.08, a: 100, s: 10, w: 85, o: 'block' });
  assert.equal(usda.portion, '1 block is 85 g');
  assert.equal(usda.barcode, null);

  const packet = describeFood({ n: 'Protein shake', u: 'ml', k: 0.8, p: 0.1, a: 250, s: 50, c: '8901234' });
  assert.equal(packet.barcode, '8901234');

  const own = describeFood({ n: 'Homemade mix', u: 'g', k: 0, p: 0, a: 50, s: 5, y: 1 });
  assert.equal(own.barcode, null);
  assert.equal(own.density, null);

  for (const d of [egg, milk, usda, packet, own]) {
    for (const s of [d.perLabel, d.portion, d.barcode]) {
      assert.ok(!s || !s.includes('·'));
    }
  }
});

test('words are read in any script, and accents and signs don’t count', () => {
  assert.deepEqual(words('दाल मखनी'), ['दाल', 'मखनी']);
  assert.deepEqual(words('Crème brûlée, 2% ½'), ['creme', 'brulee', '2%']);
  const log = putFood(emptyFoodLog(), 'o:दाल', { n: 'दाल', u: 'g', k: 1.2, p: 0.05 });
  assert.equal(rankFoods(log, 'दा')[0].id, 'o:दाल');
});

test('the typed letters are lit in a name', () => {
  const lit = (name, text) => litParts(name, text).map(([part, isLit]) => (isLit ? `[${part}]` : part)).join('');
  assert.equal(lit('Oat milk', 'oat'), '[Oat] milk');
  assert.equal(lit('Rolled oats, dry', 'oats'), 'Rolled [oats], dry');
  assert.equal(lit('Oat milk', 'oats'), '[Oat] milk'); // found as a singular
  assert.equal(lit('Chicken breast, raw', 'br chick'), '[Chick]en [br]east, raw');
  assert.equal(lit('Groats', 'oat'), 'Groats'); // in the middle of a word nothing is found
  assert.equal(lit('Crème fraîche', 'creme fr'), '[Crème] [fr]aîche');
  assert.equal(lit('Rice, raw', 'chawal'), 'Rice, raw');
  assert.equal(lit('Rice, raw', ''), 'Rice, raw');
});

test('a carried food lands right where it was let go', () => {
  const entry = (i, m) => ({ f: 'egg', a: 1, m, t: null, i });
  const { log } = addItems(emptyFoodLog(), '2026-01-05', [entry('a', 0), entry('b', 1), entry('c', 0), entry('d', 1), entry('e', 0)]);
  const order = (next) => groupByMeal(next.days['2026-01-05']).map((group) => group.name[0] + group.items.map((item) => item.i).join('')).join(' ');
  const put = (...args) => order(placeItems(log, '2026-01-05', ...args));
  assert.equal(order(log), 'Bace Lbd');
  assert.equal(put(['e'], 0, null), 'Beac Lbd');
  assert.equal(put(['a'], 0, 'c'), 'Bcae Lbd');
  assert.equal(put(['c'], 1, 'b'), 'Bae Lbcd');
  assert.equal(put(['c'], 1, null), 'Bae Lcbd');
  assert.equal(put(['d'], 2, null), 'Bace Lb Dd'); // a meal without food
  assert.equal(put(['a', 'd'], 1, 'b'), 'Bce Lbad');
  assert.equal(placeItems(log, '2026-01-05', ['c'], 0, 'a'), log); // where it was
});

const pancakes = (log = emptyFoodLog()) => putMeal(log, 'm:1', { name: 'Pancakes', parts: [['maida', 200], ['milk', 300], ['egg', 2]], portions: 4 });

test('1.202.0: a meal of your own counts in portions and keeps the foods in it', () => {
  const log = pancakes();
  const meal = getFood(log, 'm:1');
  assert.deepEqual([meal.u, meal.q, meal.s], ['portion', 4, 0.25]);
  assert.ok(Math.abs(meal.k * 4 - (200 * 3.64 + 300 * 0.61 + 2 * 71.5)) < 0.001);
  assert.ok(log.foods.maida && log.foods.milk && log.foods.egg, 'with the foods it needs');
  assert.deepEqual(partsOf(meal, 0.5), [['maida', 25], ['milk', 37.5], ['egg', 0.25]]);
  assert.deepEqual(sanitizeFoodLog(JSON.parse(JSON.stringify(log))), log, 'the same after saving');
});

test('1.202.0: portions are said as people say them', () => {
  const meal = getFood(pancakes(), 'm:1');
  assert.deepEqual([0.25, 1 / 3, 0.33, 0.5, 1, 1.5, 2, 1.1].map((a) => formatAmount(meal, a)), ['¼ portion', '⅓ portion', '⅓ portion', '½ portion', '1 portion', '1½ portions', '2 portions', '1.1 portions']);
  assert.equal(formatPortions(2.75), '2¾');
  assert.deepEqual(['½', '1¼', '0.5', '12', ''].map(plainFractions), ['0.5', '1.25', '0.5', '12', '']);
});

test('1.202.0: a logged meal keeps its own foods, whatever happens to the meal later', () => {
  let log = logWith([entry('m:1', 0.5), { ...entry('m:1', 1), i: 'other' }], DAY, pancakes());
  log = changePart(changePart(log, DAY, 'other', 1, 100), DAY, 'other', 2, null);
  const [half, changed] = log.days[DAY];
  assert.deepEqual(half.r, [['maida', 25], ['milk', 37.5], ['egg', 0.25]]);
  assert.equal(half.k, Math.round(25 * 3.64 + 37.5 * 0.61 + 0.25 * 71.5));
  assert.equal(changed.k, Math.round(50 * 3.64 + 100 * 0.61));
  // Another meal under the same name, and then none
  log = dropMeal(putMeal(log, 'm:1', { name: 'Pancakes', parts: [['oil', 500]], portions: 1 }), 'm:1');
  assert.deepEqual(log.days[DAY], [half, changed]);
  assert.deepEqual(sanitizeFoodLog(JSON.parse(JSON.stringify(log))), log);
  // More of it is more of what was in it that day
  const [twice] = changeItem(log, DAY, half.i, { a: 1 }).days[DAY];
  assert.deepEqual(twice.r, [['maida', 50], ['milk', 75], ['egg', 0.5]]);
  assert.equal(twice.k, Math.round(50 * 3.64 + 75 * 0.61 + 0.5 * 71.5));
  assert.deepEqual(changeItem(log, DAY, half.i, { m: 2 }).days[DAY][0], { ...half, m: 2 });
});

test('1.235.7: everyday spellings find the food, also one logged before they were known', () => {
  const first = (query, log = emptyFoodLog()) => rankFoods(log, query)[0]?.id;
  assert.deepEqual(['panneer', 'chapatti', 'chapattis', 'dhal', 'broccolli', 'bannana', 'black coffee'].map((query) => first(query)), ['paneer', 'roti', 'roti', 'dal', 'broccoli', 'banana', 'coffee-black']);
  assert.deepEqual(otherForms('omelettes'), ['omelette', 'omelett', 'omelet']);
  assert.equal(findFoods(emptyFoodLog(), null, 'cornflakes', 1)[0], 'corn-flakes');
  const { log } = addItems(emptyFoodLog(), '2026-12-01', [{ i: 'a', f: 'roti', a: 2, m: 0 }]);
  assert.equal(first('chapatti', log), 'roti');
});

test('1.235.6: a food in a shared meal is shown in whole grams and in thirds, halves and quarters', () => {
  const [oats, milk, banana, oil] = ['oats', 'milk', 'banana', 'oil'].map((id) => getFood(emptyFoodLog(), id));
  assert.deepEqual([16.67, 50, 12.5, 2.5, 1.67, 0.1].map((a) => formatPart(oats, a)), ['17 g', '50 g', '13 g', '2.5 g', '1.5 g', '0.1 g']);
  assert.equal(formatPart(milk, 83.33), '83 ml');
  assert.equal(formatPart(oil, 9.9), '10 g');
  assert.deepEqual([0.33, 0.5, 0.25, 0.67, 0.75, 0.17, 0.2, 0.13].map((a) => formatPart(banana, a)), ['⅓ banana', '½ banana', '¼ banana', '⅔ banana', '¾ banana', '⅙ banana', '⅕ banana', '⅛ banana']);
  assert.deepEqual([1, 1.33, 2, 2.98, 0.01].map((a) => formatPart(banana, a)), ['1 banana', '1⅓ bananas', '2 bananas', '3 bananas', '0.01 bananas']);
});

test('1.221.1: a meal with more than 5,000 kcal in a portion is not kept, and the log says so by staying itself', () => {
  const log = pancakes();
  const big = { name: 'Feast', parts: [['oil', 600]], portions: 1 };
  assert.equal(putMeal(log, 'm:9', big), log);
  assert.equal(putMeal(log, 'm:1', big), log);
  assert.equal(putMeal(log, 'm:9', { ...big, portions: 2 }).foods['m:9'].n, 'Feast');
});

test('1.202.0: your meals have a list of their own, one just made first, and a deleted one is nowhere', () => {
  let log = putMeal(pancakes(), 'm:2', { name: 'Porridge', parts: [['oats', 50]], portions: 1 });
  log = logWith([entry('m:2', 1), entry('egg', 2)], '2026-12-19', log);
  log = logWith([entry('m:1', 1)], DAY, log);
  assert.deepEqual(ownMeals(log), ['m:1', 'm:2']);
  assert.deepEqual(ownMeals(putMeal(log, 'm:3', { name: 'Toast', parts: [['bread', 50]], portions: 1 })), ['m:3', 'm:1', 'm:2']);
  assert.deepEqual(usualFoods(log, 0), ['egg']);
  assert.equal(searchFoods(log, 'pancakes')[0], 'm:1');
  const without = dropMeal(log, 'm:1');
  assert.deepEqual(ownMeals(without), ['m:2']);
  assert.equal(searchFoods(without, 'pancakes').includes('m:1'), false);
  assert.equal(getFood(without, 'm:1').n, 'Pancakes', 'the days it is on still name it');
});

test('1.202.0: damaged meals are repaired as they are read', () => {
  const raw = JSON.parse(JSON.stringify(logWith([entry('m:1', 1)], DAY, pancakes())));
  raw.foods['m:1'].r.push(['gone', 5], ['egg', -1], ['m:1', 1], 'x');
  raw.foods['m:1'].q = 0;
  raw.days[DAY][0].r = [['gone', 1]];
  const log = sanitizeFoodLog(raw);
  assert.deepEqual(log.foods['m:1'].r, [['maida', 200], ['milk', 300], ['egg', 2]]);
  assert.equal(log.foods['m:1'].q, 1);
  assert.equal(log.days[DAY][0].r, undefined);
  assert.equal(log.days[DAY][0].k, raw.days[DAY][0].k);
});

test('1.203.0: one food in a logged meal can be another amount, or gone, and the rest stays', () => {
  const log = logWith([entry('m:1', 1), entry('egg', 1)], DAY, pancakes());
  const [meal, egg] = log.days[DAY];
  const [more, still] = changePart(log, DAY, meal.i, 1, 100).days[DAY];
  assert.deepEqual(more.r, [['maida', 50], ['milk', 100], ['egg', 0.5]]);
  assert.equal(more.k, Math.round(50 * 3.64 + 100 * 0.61 + 0.5 * 71.5));
  assert.equal(more.a, 1);
  assert.equal(still, egg);
  const [less] = changePart(log, DAY, meal.i, 0, null).days[DAY];
  assert.deepEqual(less.r, [['milk', 75], ['egg', 0.5]]);
  assert.equal(less.k, Math.round(75 * 0.61 + 0.5 * 71.5));
  assert.deepEqual(log.foods['m:1'].r, [['maida', 200], ['milk', 300], ['egg', 2]], 'the meal itself is as it was');
});

test('1.222.1: a tick of the slide fits the food', () => {
  const step = (id) => stepOf(COMMON_FOODS[id]);
  assert.deepEqual(['oil', 'ghee', 'butter', 'almonds', 'sugar', 'cheese', 'oats', 'atta', 'moong-dal'].map(step), [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(['bread', 'rice', 'mango', 'potato', 'paneer', 'chicken-breast'].map(step), [5, 5, 5, 5, 5, 5]);
  assert.deepEqual(['milk', 'curd', 'biryani', 'tea-milk'].map(step), [10, 10, 10, 10]);
  // Pieces stay pieces
  assert.deepEqual(['egg', 'banana', 'dates', 'biscuits'].map(step), [1, 1, 8, 7]);
  // A food kept with the log has the step it was logged with, such as 10 g for a fruit weighed out
  assert.equal(stepOf({ u: 'g', k: 0.9, a: 120, s: 10, w: 118 }), 5);
  assert.equal(stepOf({ u: 'g', k: 2.5, a: 60, s: 30, w: 30 }), 30);
  assert.equal(stepOf({ u: 'portion', k: 300, a: 1, s: 0.25 }), 0.25);
  for (const [id, food] of Object.entries(COMMON_FOODS)) assert.ok(stepOf(food) > 0 && stepOf(food) <= food.s, id);
});
