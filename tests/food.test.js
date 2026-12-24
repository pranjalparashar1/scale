import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMON_FOODS, STARTER_GRID } from '../food-common.js';
import {
  GRID_SIZE,
  addItems,
  balanceTilt,
  biggestFirst,
  caloriesAfter,
  changeItem,
  countedAmount,
  emptyFoodLog,
  fillFoodCalories,
  formatAmount,
  getFood,
  getGrid,
  gridWith,
  groupByMeal,
  groupByTime,
  hasPhrase,
  isAside,
  lastAmounts,
  mealAt,
  mergeFoodLog,
  parseFoodLog,
  pastAmounts,
  proteinRating,
  putFood,
  removeItem,
  sanitizeFoodLog,
  searchFoods,
  singulars,
  slideAmount,
  startingMeal,
  sumItems,
  typedRest,
} from '../food-core.js';

const DAY = '2026-12-20';
let serial = 0;
const entry = (f, a, m = 0, t = 500) => ({ f, a, m, t, i: `t${(serial += 1)}` });
const logWith = (entries, day = DAY, log = emptyFoodLog()) => addItems(log, day, entries, day).log;

test('1.44.0: every everyday food has a name, a unit and sane values, and the grid holds sixteen of them', () => {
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
  assert.equal(STARTER_GRID.length, GRID_SIZE);
  assert.equal(new Set(STARTER_GRID).size, GRID_SIZE);
  assert.ok(STARTER_GRID.every((id) => COMMON_FOODS[id]));
});

test('1.44.0: logging a food keeps its kcal, and the day adds up to whole numbers', () => {
  const log = logWith([entry('egg', 2), entry('bread', 50), entry('rice', 60, 2)]);
  assert.deepEqual(log.days[DAY].map((i) => i.k), [143, 134, 219]);
  assert.equal(sumItems(log.days[DAY]).kcal, 143 + 134 + 219);
  assert.deepEqual(groupByMeal(log.days[DAY]).map((g) => [g.name, g.kcal]), [['Breakfast', 277], ['Dinner', 219]]);
  // The food is kept with the log, so a later change to Scale's list never changes a past day
  assert.equal(log.foods.egg.k, COMMON_FOODS.egg.k);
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

test('1.44.0, 1.57.0: sliding up is more, and it holds at the start and at amounts logged before', () => {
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
  for (let dy = 0; dy > -300; dy -= 1) {
    const { amount } = slideAmount(20, dy, 5, [30, 45]);
    assert.ok(amount >= last);
    last = amount;
  }
});

test('1.57.0: a finger that swings while it slides stays on, one that leaves to the side cancels', () => {
  assert.equal(isAside(64, 0), false);
  assert.equal(isAside(-65, 0), true);
  assert.equal(isAside(100, -150), false, 'the arc of a thumb');
  assert.equal(isAside(-130, 150), true);
  // From the middle of a phone 375 px wide there is always a way out
  assert.equal(isAside(187, 300), true);
});

test('1.44.0: the Add food screen opens on the meal of the hour, or the one just eaten', () => {
  assert.deepEqual([60, 480, 800, 1020, 1200].map(mealAt), [3, 0, 1, 3, 2]);
  assert.equal(startingMeal([], 480), 0);
  assert.equal(startingMeal([{ m: 0, t: 640 }], 670), 0, 'still at breakfast at 11:10');
  assert.equal(startingMeal([{ m: 0, t: 500 }], 670), 1);
  assert.equal(startingMeal([{ m: 0, t: null }, { m: 1, t: null }], null), 2, 'a past day opens on its first empty meal');
});

test('1.44.0: a new food takes the place of one never logged, and nothing else moves', () => {
  const start = getGrid(emptyFoodLog());
  let log = logWith([entry('sugar', 5), entry('dates', 24)]);
  const grid = getGrid(log);
  assert.equal(grid[15], 'sugar', 'a logged food keeps its place');
  assert.equal(grid[14], 'dates', 'the last food never logged gives up its place');
  assert.deepEqual(grid.slice(0, 14), start.slice(0, 14));
  // Once every place holds a food in use, a new one waits until one has not been used for two weeks
  log = logWith(grid.map((id) => entry(id, 1)), '2026-12-01', log);
  assert.deepEqual(gridWith(log, 'honey', '2026-12-10'), grid);
  const later = gridWith(log, 'honey', '2026-12-20');
  assert.equal(later.filter((id, i) => id !== grid[i]).length, 1);
  assert.equal(later.includes('sugar') && later.includes('dates'), true, 'foods used since then stay');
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
  damaged.grid[3] = 'missing';
  const clean = sanitizeFoodLog(damaged);
  assert.deepEqual(clean.days, log.days);
  assert.equal('bad' in clean.foods, false);
  assert.equal(clean.grid[3], null);
});

test('1.44.0: restoring adds days with no food here and never changes the others', () => {
  const phone = logWith([entry('egg', 2)]);
  let backup = logWith([entry('rice', 60)]);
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

test('the protein rating is grams for every ten kcal, and the balance tips with it', () => {
  assert.equal(proteinRating(112, 15), 1.34);
  assert.equal(proteinRating(120, 14), 1.17);
  assert.equal(proteinRating(150, 15), 1);
  assert.equal(proteinRating(884, 0), null);
  assert.equal(proteinRating(0, 0), null);
  assert.equal(balanceTilt(1), 0);
  assert.ok(balanceTilt(0.5) < 0 && balanceTilt(1.4) > 0);
  assert.equal(balanceTilt(9), 20);
  assert.equal(balanceTilt(0), -20);
});

test('by the clock, foods close together are one sitting; by size, the biggest comes first', () => {
  const item = (i, t, k) => ({ i, f: 'egg', a: 1, m: 0, t, k, p: 1 });
  const items = [item('d', null, 90), item('b', 520, 100), item('a', 500, 50), item('c', 900, 300)];
  items[3].m = 1;
  assert.deepEqual(groupByTime(items).map((g) => [g.start, g.name, g.kcal, g.items.map((x) => x.i).join('')]), [
    [500, 'Breakfast', 150, 'ab'], [900, 'Lunch', 300, 'c'], [null, 'Breakfast', 90, 'd'],
  ]);
  items[2].m = 2;
  assert.equal(groupByTime(items)[0].name, 'Breakfast and dinner');
  assert.equal(groupByTime([item('a', 500, 1), { ...item('b', 510, 1), m: 1 }, { ...item('c', 520, 1), m: 3 }])[0].name, 'Breakfast, lunch and snacks');
  assert.deepEqual(groupByTime([]), []);
  assert.equal(biggestFirst(items).map((x) => x.i).join(''), 'cbda');
  assert.equal(items[0].i, 'd'); // the log itself is not sorted
});

test('a plural finds the food it is the plural of', () => {
  const log = emptyFoodLog();
  const first = (query) => getFood(log, searchFoods(log, query, 1)[0])?.n;
  for (const [query, name] of [['bananas', 'Banana'], ['rotis', 'Roti'], ['idlis', 'Idli'], ['dosas', 'Dosa'], ['potatoes', 'Potato'], ['eggs', 'Egg'], ['almonds', 'Almonds']]) assert.equal(first(query), name, query);
  assert.deepEqual(singulars('berries'), ['berrie', 'berri', 'berry']);
  assert.deepEqual(singulars('bus'), []);
  assert.deepEqual(singulars('glass'), []);
});

test('a number can be part of a name', () => {
  assert.equal(hasPhrase('Cadbury 5 Star', '5 star'), true);
  assert.equal(hasPhrase('Cadbury 5 Star', '5 st'), true);
  assert.equal(hasPhrase('Banana, raw 200 g', '2 bananas'), false);
  assert.equal(hasPhrase('Star biscuits, pack of 5', '5 star'), false);
  assert.equal(hasPhrase('Milk', ''), false);
});
