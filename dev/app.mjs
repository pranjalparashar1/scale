// What the tools in dev/ know about Scale: made-up data, the flows `npm run touch` goes through, and the screens
// `npm run look` takes pictures of. Add a flow with every feature, and one with every bug that is fixed.
import assert from 'node:assert/strict';
import { COMMON_FOODS } from '../food-common.js';

const NOW = '2026-12-24T14:00:00', TODAY = '2026-12-24', MORNING = '2026-12-24T08:00:00';
const STATE = 'scale.v1.state', FOOD = 'scale.v1.food';
const kcal = { egg: 71.5, bread: 2.67, butter: 7.17, rice: 3.65, dal: 1.45, curd: 0.61, paneer: 2.99, roti: 119.6, potato: 0.77, oil: 8.84, banana: 105.02, oats: 3.79, milk: 0.61, 'chicken-breast': 1.2, almonds: 5.79 };
const protein = { egg: 6.3, bread: 0.09, butter: 0.01, rice: 0.07, dal: 0.09, curd: 0.035, paneer: 0.18, roti: 3.1, potato: 0.02, oil: 0, banana: 1.3, oats: 0.13, milk: 0.032, 'chicken-breast': 0.22, almonds: 0.21 };
// Each food: name, amount, meal (0 breakfast, 1 lunch, 2 dinner, 3 snacks)
const DAYS = [
  [['egg', 2, 0], ['bread', 50, 0], ['butter', 10, 0], ['rice', 60, 1], ['dal', 150, 1], ['curd', 100, 1], ['paneer', 50, 1], ['roti', 2, 2], ['potato', 150, 2], ['oil', 10, 2], ['banana', 1, 3]],
  [['oats', 50, 0], ['milk', 200, 0], ['banana', 1, 0], ['rice', 80, 1], ['chicken-breast', 150, 1], ['oil', 8, 1], ['roti', 3, 2], ['paneer', 100, 2], ['oil', 12, 2], ['almonds', 15, 3]],
];

// Made-up days up to and with today: weight, calories, sleep and steps, and foods on the last 12. Always the same.
export function seed({ days = 60, today = true, settings = {} } = {}) {
  let n = 7;
  const random = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296);
  const entries = {}, foods = {};
  for (let back = days; back >= (today ? 0 : 1); back -= 1) {
    const key = new Date(Date.UTC(2026, 11, 24 - back)).toISOString().slice(0, 10);
    if (back < 12) {
      foods[key] = (back ? DAYS[back % 2] : DAYS[0].slice(0, 7)).map(([f, a, m], i) => ({ i: `s${back}-${i}`, f, a, m, t: [540, 800, 1230, 1020][m] + i * 2, k: Math.round(kcal[f] * a), p: Math.round(protein[f] * a * 10) / 10 }));
    }
    const eaten = (foods[key] ?? []).reduce((sum, food) => sum + food.k, 0), sleepHours = Math.round((6.2 + random() * 2.2) * 4) / 4;
    entries[key] = {
      weightKg: Math.round((78.6 - (days - back) * 0.035 + (random() - 0.5) * 0.5) * 100) / 100, weighedAt: 450 + (back % 7) * 5,
      calories: eaten ? eaten + (back ? 420 : 0) : Math.round(1750 + random() * 700),
      sleepHours, sleepWake: 420, sleepBed: (420 - sleepHours * 60 + 1440) % 1440, steps: 4000 + ((back * 2713) % 9000),
    };
  }
  return {
    [STATE]: { settings: { calorieTarget: 2000, sleepTargetHours: 8, calendarView: 'calories', heightCm: 175, ...settings }, entries },
    [FOOD]: { foods: Object.fromEntries(Object.keys(kcal).map((id) => [id, COMMON_FOODS[id]])), grid: null, days: foods },
  };
}

const PAGES = ['calendar', 'number', 'list'];
export const app = {
  name: 'Scale', base: '/scale/', at: NOW, seed,
  live: 'https://pranjalparashar1.github.io/scale/',
  folders: ['icons', 'food-data'], stamp: 7, // what ships besides the files in the main folder, and how much of the commit is stamped
  checks: 'scripts/check-parts.mjs',
  versions: [['package.json', '"version": "', '"'], ['app.js', "APP_VERSION = '", "'"], ['index.html', '>Scale v', '<'], ['PROGRESS.md', '**Version**: `v', '`']],
  checksKept: 15, // of the owner's checks under "Next steps"; older ones move to docs/
  ignore: /ERR_FAILED|Failed to load resource/,
  // Steps for `npm run safari`: a name, and what the page runs. Returning false fails the step.
  safari: [
    ['number', "return /\\d/.test(document.querySelector('#food-left').textContent)"],
    ['foods', "const e = document.querySelector('#pages'); e.scrollTo({ top: 2 * e.clientHeight }); return document.querySelectorAll('#food-list .food-row').length > 5"],
    ['open food', "document.querySelector('#food-list .food-amount').click()"],
    ['food closed', "document.querySelector('#open-done-btn').click(); document.querySelector('#add-food-btn').click()"],
    ['add food', "return document.querySelectorAll('#food-options .food-option').length > 5"],
    ['calendar', "document.querySelector('#food-done-btn').click(); const e = document.querySelector('#pages'); e.scrollTo({ top: 0 })"],
    ['calendar shows', "return document.querySelectorAll('#calendar-grid [data-date]').length > 27"],
    ['year', "document.querySelector('#month-title').click()"],
    ['settings', "document.querySelector('#month-title').click(); document.querySelector('#settings-btn').click()"],
    ['settings show', "return document.querySelector('#settings-sheet').getBoundingClientRect().top < innerHeight - 200"],
  ],
  ready: (p) => p.until(() => document.querySelector('#food-left')?.textContent, null, 'Scale has started'),
};

// Turns to a page as a swipe would end
const go = async (p, name) => {
  await p.page.evaluate((n) => { const e = document.querySelector('#pages'); e.scrollTo({ top: n * e.clientHeight }); }, PAGES.indexOf(name));
  await p.until((n) => { const e = document.querySelector('#pages'); return Math.abs(e.scrollTop - n * e.clientHeight) < 1; }, PAGES.indexOf(name));
  await p.wait(250);
};
const day = (key) => `#calendar-grid [data-date="${key}"]:not(.is-outside)`;
const menuOpen = (p, open = true) => p.until((o) => document.querySelector('#day-menu').classList.contains('is-open') === o, open, `the day's menu is ${open ? 'open' : 'closed'}`);
const openDay = async (p, key) => { await p.hold(day(key), 500); await p.tap('.day-pop.is-open'); await menuOpen(p); };
const openAdd = async (p) => { await p.tap('#add-food-btn'); await p.page.locator('#food-options .food-option').first().waitFor(); };
const option = (p, name) => p.page.locator('#food-options .food-option', { hasText: name });
const barSays = (p, text) => p.until((t) => document.querySelector('#food-done-btn').textContent === t, text, `the button says ${text}`);
const todays = async (p) => (await p.stored(FOOD)).days[TODAY] ?? [];
const entry = async (p, key = TODAY) => (await p.stored(STATE)).entries[key];
const saved = (p, test, what) => p.until(`(${test})(JSON.parse(localStorage.getItem('${STATE}')), JSON.parse(localStorage.getItem('${FOOD}')))`, null, what);

export const flows = [
  { name: 'opens empty the first time', phone: { storage: {} }, async run(p) {
    await go(p, 'list');
    assert.deepEqual(await p.page.locator('#food-list .food-meal').allTextContents(), ['Breakfast', 'Lunch', 'Dinner', 'Snacks']);
    await go(p, 'calendar');
  } },
  { name: 'pages turn with a swipe', async run(p) {
    const swipe = async (from, to, page) => {
      await p.still();
      await p.wait(400); // the browser is done with the last swipe
      await p.swipe(150, from, 150, to, 300); // over more than half the screen, so that it counts on a slow machine too
      await p.until((name) => document.documentElement.dataset.page === name, page, `the ${page} page`);
    };
    await swipe(800, 200, 'list');
    await swipe(220, 820, 'number');
    await swipe(220, 820, 'calendar');
  } },
  { name: 'the weight change goes by the days on the graph', async run(p) {
    await go(p, 'calendar');
    const says = async (from) => {
      const { entries } = await p.stored(STATE);
      const kg = Object.keys(entries).sort().filter((key) => key >= from).map((key) => entries[key].weightKg).filter(Boolean);
      const by = kg.at(-1) - kg[0];
      await p.until((t) => document.querySelector('#weight-change').textContent === t, `${by < 0 ? '−' : '+'}${Math.abs(by).toFixed(2)} kg`);
    };
    await says('2026-12-11');
    await p.tap('#graph-range-btn');
    await p.tap('#graph-range-list [data-value="30"]');
    await says('2026-11-25');
  } },
  { name: 'the bar turns the pages, and Today is always today', async run(p) {
    const turn = async (to) => {
      await p.tap(`#page-bar [data-to=${to}]`);
      await p.until((n) => document.documentElement.dataset.page === n && document.querySelector('#page-bar [aria-current]').dataset.to === n, to, `the ${to} page`);
      await p.wait(500);
    };
    await turn('calendar');
    await p.tap(day('2026-12-22'));
    await turn('list');
    assert.match(await p.text('#food-day-btn'), /22 Dec/);
    await turn('number');
    assert.equal(await p.page.locator('#log-day').isVisible(), false);
    await turn('list');
    await p.tap('#food-more-btn');
    await p.tap('#food-more-list [data-value=some]');
    await p.page.locator('#page-bar').waitFor({ state: 'hidden' }); // the bar for the picked foods is there
  } },
  { name: 'the plus of a meal in the food log adds to that meal', async run(p) {
    await go(p, 'list');
    await p.tap('#food-list [data-meal=m3] .meal-plus');
    await p.until(() => document.querySelector('#food-meal-name').textContent === 'Snacks');
    await p.wait(400);
    await p.tap('#food-options .food-option-main');
    await p.tap('#food-done-btn');
    await saved(p, `(s, f) => f.days['${TODAY}'].at(-1).m === 3`, 'it is logged as a snack');
    await p.tap('#food-done-btn');
    await p.page.locator('#food-sheet').waitFor({ state: 'hidden' });
    // And one held and let go on an empty meal lands there
    await p.wait(400);
    const from = await p.at(p.page.locator('#food-list .food-row', { hasText: 'Egg' }).locator('.food-name')), to = await p.at('#food-list [data-meal=m2]');
    await p.down(60, from.y);
    await p.wait(600);
    await p.move(60, to.y + 24, 400);
    await p.wait(200);
    await p.up();
    await saved(p, `(s, f) => f.days['${TODAY}'].find((x) => x.f === 'egg').m === 2`, 'the egg is dinner now');
  } },
  { name: 'ticks several foods, sets their amounts, and adds them at once', async run(p) {
    const before = (await todays(p)).length;
    await openAdd(p);
    await p.wait(400);
    await p.tap(option(p, 'Rice').locator('.tick-btn'));
    await barSays(p, 'Add 1');
    await p.until(() => document.querySelector('#food-left').textContent === '784'); // 1,003 less the rice
    // Held and slid to the left: more of it, and ticked
    const curd = await p.at(option(p, 'Curd').locator('.food-amount'));
    await p.down(curd.x, curd.y);
    await p.wait(400);
    await p.move(curd.x - 60, curd.y, 300);
    await p.up();
    await barSays(p, 'Add 2');
    // Opened, typed and ticked by the circle beside its name
    await p.tap(option(p, 'Oil').locator('.food-option-main'));
    await barSays(p, 'Add 3');
    await p.tap('#set-amount');
    await p.page.keyboard.type('7');
    await p.tap('#set-tick-btn');
    await p.page.locator('#food-set').waitFor({ state: 'hidden' });
    // A ticked one opened again keeps its new amount on a tap on its name, and not with Cancel
    const type = async (n, close) => {
      await p.tap(option(p, 'Rice').locator('.food-option-main'));
      await p.tap('#set-amount');
      await p.page.keyboard.type(n);
      await p.tap(close);
      await p.page.locator('#food-set').waitFor({ state: 'hidden' });
    };
    await type('90', '#set-name-btn');
    await type('300', '#set-cancel-btn');
    // And one more from the search
    await p.tap('#food-search');
    await p.page.keyboard.type('banana');
    await p.until(() => /banana/i.test(document.querySelector('.food-option-main')?.textContent));
    await p.tap(p.page.locator('#food-options .tick-btn').first());
    await barSays(p, 'Add 4');
    assert.equal((await todays(p)).length, before); // nothing is logged yet
    await p.tap('#food-done-btn');
    await saved(p, `(s, f) => f.days['${TODAY}'].length === ${before + 4}`, 'four foods are stored');
    await p.page.locator('#food-sheet').waitFor({ state: 'hidden' });
    const added = Object.fromEntries((await todays(p)).slice(-4).map((x) => [x.f, x.a]));
    assert.equal(added.rice, 90);
    assert.equal(added.oil, 7);
    assert.ok(added.curd > 100 && added.banana > 0);
    await p.tap('.toast-action');
    await saved(p, `(s, f) => f.days['${TODAY}'].length === ${before}`, 'one Undo takes all four back');
  } },
  { name: 'closing Add food over ticked foods offers to add them', async run(p) {
    const before = (await todays(p)).length;
    await openAdd(p);
    await p.wait(400);
    for (const name of ['Rice', 'Oil']) await p.tap(option(p, name).locator('.tick-btn'));
    await barSays(p, 'Add 2');
    await p.tap(option(p, 'Oil').locator('.tick-btn'));
    await barSays(p, 'Add 1');
    await p.swipe(200, 360, 200, 760);
    await p.page.locator('#food-sheet').waitFor({ state: 'hidden' });
    assert.equal(await p.text('#food-left'), '1,003');
    assert.equal((await todays(p)).length, before);
    await p.tap('.toast-action');
    await saved(p, `(s, f) => f.days['${TODAY}'].length === ${before + 1}`, 'the rice is stored after all');
  } },
  { name: 'adds a food from the search', async run(p) {
    const before = (await todays(p)).length;
    await openAdd(p);
    await p.tap('#food-search');
    await p.page.keyboard.type('banana');
    await p.until(() => /banana/i.test(document.querySelector('.food-option-main')?.textContent));
    await p.tap('#food-options .food-option-main');
    await p.page.locator('#food-set').waitFor();
    await p.tap('#food-done-btn');
    await saved(p, `(s, f) => f.days['${TODAY}'].length === ${before + 1}`, 'the food is stored');
    assert.equal((await todays(p)).at(-1).f, 'banana');
    // The list has to be back in sight, with the search empty (v1.239.4)
    await p.until(() => document.querySelector('#food-search').value === '' && document.querySelectorAll('#food-options .food-option').length > 5);
  } },
  { name: 'adds calories typed as a number', async run(p) {
    const before = (await entry(p)).calories;
    await openAdd(p);
    await p.tap('#food-search');
    await p.page.keyboard.type('450');
    await p.until(() => /Add 450/.test(document.querySelector('#food-options').textContent));
    await p.tap('#food-options button');
    await saved(p, `(s) => s.entries['${TODAY}'].calories === ${before + 450}`, '450 more calories are stored');
  } },
  { name: 'changes a logged amount, only with Done', async run(p) {
    await go(p, 'list');
    const amount = async () => (await todays(p)).find((f) => f.f === 'rice').a;
    const row = p.page.locator('#food-list .food-row', { hasText: 'Rice' }).locator('.food-amount');
    const type = async (n) => { await p.tap(row); await p.tap('#open-input'); await p.page.locator('#open-input').fill(n); };
    await type('90');
    await p.tap('#open-done-btn');
    await saved(p, `(s, f) => f.days['${TODAY}'].find((x) => x.f === 'rice').a === 90`, '90 g are stored');
    await p.page.locator('#food-open').waitFor({ state: 'hidden' });
    await type('300');
    await p.tap('#open-name-btn');
    await p.page.locator('#food-open').waitFor({ state: 'hidden' });
    assert.equal(await amount(), 90);
  } },
  { name: 'deletes a food and takes it back', async run(p) {
    await go(p, 'list');
    const before = (await todays(p)).length;
    await p.tap(p.page.locator('#food-list .food-row', { hasText: 'Paneer' }).locator('.food-amount'));
    await p.tap('#open-delete-btn');
    await saved(p, `(s, f) => f.days['${TODAY}'].length === ${before - 1}`, 'the food is gone');
    await p.tap('.toast-action');
    await saved(p, `(s, f) => f.days['${TODAY}'].length === ${before}`, 'the food is back');
  } },
  { name: 'logs a weight in the morning, and Undo takes it off', phone: { at: MORNING, storage: seed({ today: false }) }, async run(p) {
    await p.tap('#plus-today-btn');
    await menuOpen(p);
    await p.tap('.day-row[data-kind=weight] .day-row-open');
    await p.tap('.wheel-type');
    await p.page.keyboard.type('76.4');
    await p.page.evaluate(() => document.activeElement.blur());
    await p.wait(400);
    assert.equal((await entry(p))?.weightKg, undefined); // nothing is stored before the tick
    await p.tap('#plus-today-btn');
    await saved(p, `(s) => s.entries['${TODAY}']?.weightKg === 76.4`, 'the weight is stored');
    await menuOpen(p, false);
    await p.tap('.toast-action');
    await saved(p, `(s) => !s.entries['${TODAY}']?.weightKg`, 'the weight is taken off');
  } },
  { name: 'asks about a mistyped weight', phone: { at: MORNING, storage: seed({ today: false }) }, async run(p) {
    await p.tap('#plus-today-btn');
    await menuOpen(p);
    await p.tap('.day-row[data-kind=weight] .day-row-open');
    await p.tap('.wheel-type');
    await p.page.keyboard.type('176.4');
    await p.page.evaluate(() => document.activeElement.blur());
    await p.wait(400);
    await p.tap('#plus-today-btn');
    await p.until(() => /176\.40/.test(document.querySelector('#plus-today').textContent), null, 'the tick asks');
    assert.equal((await entry(p))?.weightKg, undefined);
    await p.wait(700); // sooner than 600 ms (SURE_AFTER_MS) is a double tap and no answer
    await p.tap('#plus-today-btn');
    await saved(p, `(s) => s.entries['${TODAY}']?.weightKg === 176.4`, 'it is stored on the second press');
  } },
  { name: 'closing a held day changes nothing', async run(p) {
    await go(p, 'calendar');
    const before = JSON.stringify(await entry(p, '2026-12-15'));
    await openDay(p, '2026-12-15');
    await p.tap('.day-row[data-kind=steps] .day-row-open');
    await p.tap('.step-pair button:last-child');
    await p.tap('.day-menu-cross');
    await menuOpen(p, false);
    assert.equal(JSON.stringify(await entry(p, '2026-12-15')), before);
  } },
  { name: 'a picked day turns the corner to a pencil that opens its menu', async run(p) {
    await go(p, 'calendar');
    const corner = p.page.locator('#plus-today'), pencil = p.page.locator('.corner-pencil');
    assert.equal(await corner.isVisible(), false);
    await p.tap(day('2026-12-15'));
    await corner.waitFor();
    assert.equal(await p.page.getAttribute('#plus-today-btn', 'aria-label'), 'Edit 15 Dec');
    await p.tap(day('2026-12-15'));
    await corner.waitFor({ state: 'hidden' });
    await p.tap(day('2026-12-16'));
    await p.wait(300);
    await p.tap('#plus-today-btn');
    await menuOpen(p);
    assert.match(await p.text('.day-menu-title'), /16 Dec/);
    await p.wait(300);
    assert.equal(await pencil.evaluate((el) => getComputedStyle(el).opacity), '0'); // it is the tick now
    const { steps } = await entry(p, '2026-12-16');
    await p.tap('.day-row[data-kind=steps] .day-row-open');
    await p.tap('.step-pair button:last-child');
    await p.tap('.day-menu-cross');
    await menuOpen(p, false);
    await p.tap('.toast-action'); // Reopen: the same day, not today
    await menuOpen(p);
    assert.match(await p.text('.day-menu-title'), /16 Dec/);
    await p.wait(400);
    await p.tap('#plus-today-btn');
    await saved(p, `(s) => s.entries['2026-12-16'].steps > ${steps}`, 'the steps are stored on that day');
    await corner.waitFor({ state: 'hidden' });
  } },
  { name: 'in the morning the pencil gives way to the plus again', phone: { at: MORNING, storage: seed({ today: false }) }, async run(p) {
    await p.tap(day('2026-12-15'));
    await p.until(() => document.querySelector('#plus-today').classList.contains('is-pencil'));
    await p.tap(day('2026-12-15'));
    await p.until(() => !document.querySelector('#plus-today').classList.contains('is-pencil'));
    await p.wait(300);
    await p.tap('#plus-today-btn');
    await menuOpen(p);
    assert.match(await p.text('.day-menu-title'), /Today/);
  } },
  { name: 'calendar turns to sleep and steps, and out to the year', async run(p) {
    await go(p, 'calendar');
    const view = () => p.page.getAttribute('#cal-view-btn', 'data-view');
    for (const next of ['sleep', 'steps', 'calories']) {
      await p.tap('#cal-view-btn');
      await p.until((v) => document.querySelector('#cal-view-btn').dataset.view === v, next);
      await p.wait(700);
    }
    assert.equal(await view(), 'calories');
    await p.tap('#month-title');
    await p.until(() => document.querySelector('#month-title').textContent.trim() === '2026');
    await p.wait(600);
    await p.tap('#month-title');
    await p.until(() => /December/.test(document.querySelector('#month-title').textContent));
  } },
  { name: 'every sheet opens and closes, and the page answers after it', async run(p) {
    await go(p, 'calendar');
    await p.tap('#settings-btn');
    await p.tap('#settings-done-btn');
    await p.page.locator('#settings-sheet').waitFor({ state: 'hidden' });
    await go(p, 'list');
    await p.tap('#food-more-btn');
    await p.tap('#food-receipt-option');
    await p.page.locator('#receipt-export-btn').waitFor();
    await p.wait(500);
    await p.swipe(200, 420, 200, 800);
    await p.page.locator('#receipt-sheet').waitFor({ state: 'hidden' });
    await openAdd(p);
    await p.tap('#food-done-btn');
    await p.page.locator('#food-sheet').waitFor({ state: 'hidden' });
    await p.tap('#food-day-btn');
    await p.page.locator('#day-picker').waitFor();
  } },
  { name: 'the keyboard goes into a sheet and back to its button', async run(p) {
    const has = (id) => p.until((i) => document.activeElement.id === i, id, `the focus is on ${id}`);
    for (const [page, button, sheet, first] of [['calendar', 'settings-btn', 'settings-sheet', 'settings-done-btn'], ['number', 'add-food-btn', 'food-sheet', null]]) {
      await go(p, page);
      await p.wait(300); // the page takes no click for 280 ms after a sheet has closed
      await p.page.focus(`#${button}`);
      await p.page.keyboard.press('Enter');
      await has(sheet);
      await p.page.keyboard.press('Tab');
      if (first) await has(first);
      await p.page.keyboard.press('Escape');
      await has(button);
    }
  } },
  { name: 'keeps everything when it is opened again', async run(p) {
    const keep = () => p.page.evaluate(([a, b]) => [localStorage.getItem(a), localStorage.getItem(b)].join(), [STATE, FOOD]);
    const before = JSON.parse(`[${await keep()}]`);
    await p.page.reload();
    await app.ready(p);
    assert.deepEqual(JSON.parse(`[${await keep()}]`), before);
  } },
  { name: 'opens without a connection', phone: { worker: true }, async run(p) {
    await p.page.evaluate(() => navigator.serviceWorker.ready);
    await p.context.setOffline(true);
    await p.page.reload();
    await app.ready(p);
    await p.context.setOffline(false);
  } },
];

// What `npm run look` compares: a name, what the phone starts with, and how to get there
export const screens = [
  { name: 'number' },
  { name: 'foods', go: (p) => go(p, 'list') },
  { name: 'calendar', go: (p) => go(p, 'calendar') },
  { name: 'calendar-sleep', phone: { storage: seed({ settings: { calendarView: 'sleep' } }) }, go: (p) => go(p, 'calendar') },
  { name: 'calendar-steps', phone: { storage: seed({ settings: { calendarView: 'steps' } }) }, go: (p) => go(p, 'calendar') },
  { name: 'year', async go(p) { await go(p, 'calendar'); await p.tap('#month-title'); await p.wait(700); } },
  { name: 'morning', phone: { at: MORNING, storage: seed({ today: false }) } },
  { name: 'picked-day', async go(p) { await go(p, 'calendar'); await p.tap(day('2026-12-20')); await p.wait(500); } },
  { name: 'day-menu', async go(p) { await go(p, 'calendar'); await openDay(p, '2026-12-22'); await p.wait(500); } },
  { name: 'weight-wheel', async go(p) { await go(p, 'calendar'); await openDay(p, '2026-12-22'); await p.tap('.day-row[data-kind=weight] .day-row-open'); await p.wait(500); } },
  { name: 'add-food', async go(p) { await openAdd(p); await p.wait(500); } },
  { name: 'food-being-added', async go(p) { await openAdd(p); await p.tap('#food-options .food-option-main'); await p.wait(500); } },
  { name: 'ticked-foods', async go(p) { await openAdd(p); await p.wait(400); for (const n of ['Rice', 'Curd']) await p.tap(option(p, n).locator('.tick-btn')); await p.wait(300); } },
  { name: 'my-meals', async go(p) { await openAdd(p); await p.tap('#food-tabs button:last-child'); await p.wait(500); } },
  { name: 'open-food', async go(p) { await go(p, 'list'); await p.tap(p.page.locator('#food-list .food-row', { hasText: 'Rice' }).locator('.food-amount')); await p.wait(500); } },
  { name: 'food-menu', async go(p) { await go(p, 'list'); await p.tap('#food-more-btn'); await p.wait(400); } },
  { name: 'receipt', async go(p) { await go(p, 'list'); await p.tap('#food-more-btn'); await p.tap('#food-receipt-option'); await p.wait(700); } },
  { name: 'settings', async go(p) { await go(p, 'calendar'); await p.tap('#settings-btn'); await p.wait(600); } },
  { name: 'first-day', phone: { storage: {} } },
  { name: 'first-day-foods', phone: { storage: {} }, go: (p) => go(p, 'list') },
];
