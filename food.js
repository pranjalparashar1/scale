// The food log on screen: the food card under the graph and calendar, the Add food screen, and the
// sheet for one logged food. The rules and sums are in food-core.js; app.js hands over what both share.
import {
  MAX_AMOUNT,
  MEALS,
  addItems,
  balanceTilt,
  biggestFirst,
  caloriesAfter,
  changeItem,
  countedAmount,
  emptyFoodLog,
  foodKcal,
  foodProtein,
  formatAmount,
  getFood,
  getGrid,
  groupByMeal,
  groupByTime,
  isAside,
  lastAmounts,
  parseFoodLog,
  pastAmounts,
  proteinRating,
  putFood,
  rememberFood,
  removeItem,
  searchFoods,
  slideAmount,
  startingMeal,
  sumItems,
  typedRest,
} from './food-core.js';
import { PICK_PX, REST_MS, REST_PX, createLine, isSwipe } from './food-draw.js';
import { attachRowTouch } from './food-rows.js';
import { findPacket, loadTables, searchTables } from './food-table.js';
import { parseTyped, typedAmount } from './food-typed.js';
import { addDays, formatCalories, formatRelativeDay, upsertEntry } from './scale-core.js';

export const FOOD_KEY = 'scale.v1.food';
const FOOD_BACKUP_KEY = 'scale.v1.foodBackup';
const FOOD_DAMAGED_KEY = 'scale.v1.foodDamaged';
const VIEW_KEY = 'scale.v1.foodView';
const HOLD_MS = 250; // a finger that stays this long on a food sets its amount
const DRAW_START_PX = 6;
const OUT_PX = 36; // this far above or below the foods, a line has left them: letting go does nothing
const READOUT_GAP = 72; // between the amount shown and the food, so a finger sliding up doesn't cover it
const FINGER_PX = 36; // what a fingertip hides around the point it touches
const OPEN_MS = 380; // the Add food screen's slide up, as in styles.css
const MAX_RESULTS = 6; // what fits between the meals and the keyboard
const MAX_TYPED = 8; // foods shown of a typed line; all of them are added
const HOLE_Y = 10; // a hole's centre below the top of its food, as in styles.css
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

function loadFoodLog(keepCopy) {
  try {
    const raw = localStorage.getItem(FOOD_KEY);
    const saved = parseFoodLog(raw);
    if (saved) {
      if (Object.keys(saved.days).length > 0) keepCopy(FOOD_BACKUP_KEY, JSON.stringify(saved));
      return saved;
    }
    if (raw) keepCopy(FOOD_DAMAGED_KEY, raw);
    return parseFoodLog(localStorage.getItem(FOOD_BACKUP_KEY)) ?? emptyFoodLog();
  } catch {
    return emptyFoodLog();
  }
}

export function mountFood(app) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    stage: $('main-stage'),
    card: $('food-card'),
    head: $('food-head'),
    title: $('food-title'),
    sum: $('food-sum'),
    list: $('food-list'),
    addBtn: $('add-food-btn'),
    actions: $('food-actions'),
    pickBar: $('pick-bar'),
    pickText: $('pick-text'),
    pickAll: $('pick-all-btn'),
    pickMeals: $('pick-meals'),
    viewLabel: $('food-view-label'),
    viewSelect: $('food-view-select'),
    sheet: $('food-sheet'),
    prevDay: $('food-prev-day'),
    nextDay: $('food-next-day'),
    dateLabel: $('food-date-label'),
    daySum: $('food-day-sum'),
    meals: $('food-meals'),
    mealList: $('food-meal-list'),
    lower: $('food-lower'),
    slide: $('food-slide'),
    slideName: $('food-slide-name'),
    slideNumber: $('food-slide-number'),
    slideUnit: $('food-slide-unit'),
    slideLine: $('food-slide-line'),
    slideTicks: $('food-slide-ticks'),
    grid: $('food-grid'),
    tiles: $('food-tiles'),
    line: $('food-line'),
    linePath: $('food-line-path'),
    none: $('food-none'),
    gridHx: $('food-grid-hx'),
    bands: $('meal-bands'),
    bar: $('food-bar'),
    search: $('food-search'),
    doneBtn: $('food-done-btn'),
    amountSheet: $('amount-sheet'),
    overBackdrop: $('over-backdrop'),
    amountTitle: $('amount-title'),
    amountDelete: $('amount-delete-btn'),
    amountInput: $('amount-input'),
    amountUnit: $('amount-unit'),
    amountLine: $('amount-line'),
    amountMeals: $('amount-meals'),
    amountSave: $('amount-save-btn'),
    scanBtn: $('food-scan-btn'),
    scanSheet: $('scan-sheet'),
    scanVideo: $('scan-video'),
    scanLine: $('scan-line'),
    scanPhotoBtn: $('scan-photo-btn'),
    scanPhoto: $('scan-photo'),
    labelSheet: $('label-sheet'),
    labelName: $('label-name'),
    labelUnits: $('label-units'),
    labelKcal: $('label-kcal'),
    labelProtein: $('label-protein'),
    labelAmount: $('label-amount'),
    labelAmountUnit: $('label-amount-unit'),
    labelLine: $('label-line'),
    labelSave: $('label-save-btn'),
    calLine: $('cal-foods-line'),
  };

  let log = loadFoodLog(app.keepCopy);
  let sheetDay = app.todayKey(); // the day and meal the Add food screen adds to
  let sheetMeal = 0;
  let freshIds = new Set(); // rows to bring in with a movement at the next render
  let serial = 0;

  const newId = () => `${Date.now().toString(36)}${(serial++ % 1296).toString(36)}`;
  const itemsOn = (day) => log.days[day] ?? [];
  const nowMinutes = () => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  };
  const usualAmount = (id, last = lastAmounts(log)) => last[id]?.a ?? getFood(log, id).a;
  const isOpen = () => app.activeSheet() === 'food';

  /* Saving. Every change goes through here: the day's calories follow its foods, the typed part
     stays, and one tap on Undo puts both back. */
  function save() {
    if (app.isTestMode()) return;
    app.write(FOOD_KEY, JSON.stringify(log));
  }

  function setDayCalories(day, calories) {
    app.persisted.entries = upsertEntry(app.persisted.entries, day, { calories });
    app.saveState();
  }

  function change(day, next, message, dropped) {
    const before = { log, calories: app.persisted.entries[day]?.calories ?? null };
    const calories = caloriesAfter(before.calories, log.days[day], next.days[day]);
    log = next;
    save();
    setDayCalories(day, calories);
    glide(app.renderAll, dropped);
    app.offerUndo(message, () => {
      log = before.log;
      save();
      setDayCalories(day, before.calories);
      glide(app.renderAll);
    });
  }

  // Rows and meal names that end up elsewhere after a change glide there from where they were.
  // dropped is a row let go in mid-air: { id, top }.
  function glide(update, dropped) {
    if (app.reduceMotion()) {
      update();
      return;
    }
    const lists = [ui.list, ui.mealList];
    const parts = () => lists.map((list) => new Map([...list.querySelectorAll('[data-id], [data-meal]')].map((el) => [el.dataset.id ?? el.dataset.meal, el])));
    const before = parts().map((map) => new Map([...map].map(([key, el]) => [key, el.offsetTop])));
    update();
    parts().forEach((map, n) => {
      for (const [key, el] of map) {
        const from = key === dropped?.id ? dropped.top - el.getBoundingClientRect().top + el.offsetTop : before[n].get(key);
        const dy = from === undefined ? 0 : from - el.offsetTop;
        if (Math.abs(dy) > 1) el.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE });
      }
    });
  }

  function logFoods(foods) {
    if (app.guard('Add food')) return;
    const t = sheetDay === app.todayKey() ? nowMinutes() : null;
    const entries = foods.map(({ f, a }) => ({ f, a, m: sheetMeal, t, i: newId() }));
    // A food of your own comes with its values, new or corrected; past days keep the calories they had
    const base = foods.reduce((sum, { f, food }) => (food ? putFood(sum, f, food) : sum), log);
    const { log: next, added } = addItems(base, sheetDay, entries, app.todayKey());
    if (added.length === 0) return;
    freshIds = new Set(added.map((item) => item.i));
    const what = added.length === 1
      ? `${getFood(next, added[0].f).n}, ${formatAmount(getFood(next, added[0].f), added[0].a)}, added`
      : `${added.length} foods added`;
    change(sheetDay, next, `${what}.`);
    ui.mealList.scrollTop = ui.mealList.scrollHeight;
  }

  /* Rows, the same in the food card and on the Add food screen */
  const span = (className, text) => {
    const el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    return el;
  };

  /* The protein balance: Scale's own logo as the rating of a food or a day. The dot is the protein:
     level at 1, and past it the protein end sinks and turns yellow. */
  function buildBalance(hasNumber = false) {
    const el = span('balance', '');
    el.dataset.part = 'Protein Balance';
    el.innerHTML = '<svg viewBox="0 0 26 18" aria-hidden="true"><path d="M13 8 17.5 17h-9Z" /><g><rect x="2" y="6" width="22" height="2.4" rx="1.2" /><circle cx="21.5" cy="4" r="3" /></g></svg>';
    if (hasNumber) el.append(document.createElement('b'));
    return el;
  }

  function setBalance(el, kcal, protein) {
    const rating = proteinRating(kcal, protein);
    el.classList.toggle('is-none', rating === null);
    if (rating === null) return el;
    el.classList.toggle('is-good', rating >= 1);
    el.querySelector('g').style.transform = `rotate(${balanceTilt(rating).toFixed(1)}deg)`;
    const number = el.querySelector('b');
    if (number) number.textContent = rating.toFixed(2);
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `Protein rating ${rating.toFixed(2)}`);
    return el;
  }

  const cardBalance = buildBalance(true);
  ui.head.append(cardBalance);
  const sheetBalance = buildBalance();
  ui.daySum.before(sheetBalance);
  const amountBalance = buildBalance(true);
  ui.amountLine.after(amountBalance);

  function buildRow(day, item) {
    const food = getFood(log, item.f);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'food-row';
    row.dataset.part = 'Food Row';
    row.dataset.day = day;
    row.dataset.id = item.i;
    row.append(span('food-pick', ''), span('food-name', food.n), setBalance(buildBalance(), item.k, item.p), span('food-amount', formatAmount(food, item.a)), span('food-kcal', formatCalories(item.k)));
    row.setAttribute('aria-label', `${food.n}, ${formatAmount(food, item.a)}, ${item.k} kcal`);
    if (freshIds.has(item.i) && !app.reduceMotion()) {
      row.animate?.([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
    }
    return row;
  }

  function dayTitle(day) {
    const today = app.todayKey();
    if (day === today) return 'Today’s food';
    if (day === addDays(today, -1)) return 'Yesterday’s food';
    return `Food on ${formatRelativeDay(day, today)}`;
  }

  // The food card on the main screen: the day the screen is about, meal by meal
  function renderCard() {
    const day = app.activeDay();
    const items = itemsOn(day);
    const { kcal, protein } = sumItems(items);
    ui.title.textContent = dayTitle(day);
    ui.sum.textContent = items.length > 0 ? `${formatCalories(kcal)} kcal, ${Math.round(protein)} g protein` : 'No food logged';

    setBalance(cardBalance, kcal, protein);

    // What was typed on the Calories tab beside the foods, so the card adds up to the day's total
    const rest = typedRest(app.persisted.entries[day]?.calories, items);
    const isReceipt = view === 'receipt' && (items.length > 0 || rest !== 0);
    ui.list.classList.toggle('is-receipt', isReceipt);
    ui.actions.classList.toggle('has-food', items.length > 0);
    const rows = (list) => list.map((item) => buildRow(day, item));
    const group = (key, name, list, sum) => {
      const head = document.createElement('div');
      head.className = 'food-meal';
      head.dataset.meal = key;
      head.append(span('food-meal-name', name), span('food-meal-kcal', isReceipt ? formatCalories(sum) : `${formatCalories(sum)} kcal`));
      return [head, ...rows(list)];
    };
    const parts = [];
    if (view === 'big') parts.push(...rows(biggestFirst(items)));
    else if (view === 'time') groupByTime(items).forEach((g, n) => parts.push(...group(`t${n}`, g.start === null ? g.name : `${clockTime(g.start)}, ${g.name}`, g.items, g.kcal)));
    else groupByMeal(items).forEach((g) => parts.push(...group(`m${g.m}`, g.name, g.items, g.kcal)));
    if (rest !== 0) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'food-row is-typed';
      row.dataset.part = 'Typed Calories Row';
      row.dataset.typed = day;
      row.append(span('food-name', 'Calories typed in'), span('food-kcal', formatCalories(rest)));
      parts.push(row);
    }
    if (isReceipt) {
      parts.unshift(receiptHead(day));
      parts.push(receiptTotals(kcal + rest, protein, proteinRating(kcal, protein)));
    }
    if (items.length > 1) parts.splice(isReceipt ? -1 : parts.length, 0, buildSelect(ui.list));
    ui.list.replaceChildren(...parts);
    keepPicking(ui.list);
  }

  function clockTime(minutes) {
    return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  /* The day as a receipt: the same rows on paper, so they still slide, swipe and move */
  function receiptHead(day) {
    const head = document.createElement('div');
    head.className = 'receipt-head';
    head.innerHTML = '<svg viewBox="0 0 26 18" aria-hidden="true"><path d="M13 8 17.5 17h-9Z" opacity="0.5" /><rect x="2" y="6" width="22" height="2.4" rx="1.2" /></svg>';
    const date = new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    head.append(span('receipt-name', 'Scale'), span('receipt-date', date));
    return head;
  }

  function receiptTotals(total, protein, rating) {
    const target = app.persisted.settings.calorieTarget;
    const foot = document.createElement('div');
    foot.className = 'receipt-totals';
    const line = (name, value, className = '') => {
      const row = span(`receipt-line ${className}`, '');
      row.append(span('', name), span('', value));
      foot.append(row);
    };
    line('Total', `${formatCalories(total)} kcal`, 'is-total');
    line('Target', formatCalories(target));
    line(total > target ? 'Over' : 'Left', formatCalories(Math.abs(target - total)));
    line('Protein', `${Math.round(protein)} g`);
    if (rating !== null) line('Protein rating', rating.toFixed(2));
    return foot;
  }

  /* How the card shows the day, remembered on this phone */
  const VIEWS = { meal: 'By meal', time: 'By time', big: 'Biggest first', receipt: 'As a receipt' };
  let view = 'meal';
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    if (Object.hasOwn(VIEWS, saved ?? '')) view = saved;
  } catch { /* no storage, so By meal */ }
  ui.viewSelect.value = view;
  ui.viewLabel.textContent = VIEWS[view];
  ui.viewSelect.addEventListener('change', () => {
    view = ui.viewSelect.value;
    ui.viewLabel.textContent = VIEWS[view];
    app.write(VIEW_KEY, view);
    ui.stage.scrollTo({ top: cardTop() });
    glide(renderCard);
  });

  /* The Add food screen */
  function setMealTabs(el, meal) {
    el.dataset.active = String(meal);
    for (const tab of el.querySelectorAll('.seg-btn')) {
      const on = Number(tab.dataset.meal) === meal;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
    }
  }

  function renderSheet() {
    const today = app.todayKey();
    ui.dateLabel.textContent = formatRelativeDay(sheetDay, today);
    ui.nextDay.disabled = sheetDay >= today;
    const total = app.persisted.entries[sheetDay]?.calories;
    ui.daySum.textContent = typeof total === 'number' ? `${formatCalories(total)} kcal` : '';
    const day = sumItems(itemsOn(sheetDay));
    setBalance(sheetBalance, day.kcal, day.protein);
    setMealTabs(ui.meals, sheetMeal);

    const items = itemsOn(sheetDay).filter((item) => item.m === sheetMeal);
    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'food-empty';
      empty.textContent = `Nothing logged for ${MEALS[sheetMeal].toLowerCase()}.`;
      ui.mealList.replaceChildren(empty);
    } else {
      ui.mealList.replaceChildren(...items.map((item) => buildRow(sheetDay, item)));
      if (items.length > 1) ui.mealList.append(buildSelect(ui.mealList));
    }
    keepPicking(ui.mealList);
    renderTiles();
  }

  // What each tile holds: { id, a the amount it would log, part its place in a typed line }, null for
  // a free place, { text } for a food of the line that wasn't found, or { make: name } for a new food
  let shownTiles = [];
  let typedParts = []; // the foods of the typed line, as typed
  let typed = []; // and the ones found, ready to be added together

  /* Searching looks at your foods and the everyday ones first, then at the two large tables. The
     tables are fetched when the Add food screen first opens, and stay on the phone after that. */
  let tables = null;
  let tablesState = 'none'; // 'none' | 'opening' | 'open' | 'missing'

  function openTables() {
    if (tablesState === 'opening' || tablesState === 'open') return;
    tablesState = 'opening';
    loadTables().then((opened) => {
      tables = opened;
      tablesState = 'open';
    }, () => { tablesState = 'missing'; }).then(() => {
      if (isOpen() && ui.search.value.trim() && !touch) renderTiles();
    });
  }

  function findFoods(query, max = MAX_RESULTS) {
    const known = searchFoods(log, query, max);
    if (known.length === max) return known;
    const names = new Set(known.map((id) => getFood(log, id).n.toLowerCase()));
    const more = searchTables(tables, query, max + known.length)
      .filter(({ id, food }) => !known.includes(id) && !names.has(food.n.toLowerCase()))
      .map(({ id, food }) => rememberFood(id, food));
    return [...known, ...more].slice(0, max);
  }

  // The grid, or the results of a search. In a line such as "3 eggs 28 oil 55 rice" each food is
  // found by its own words and takes its own amount; with one amount, every result takes it.
  function readTiles(query, last) {
    const usual = (id) => id && { id, a: usualAmount(id, last) };
    typedParts = parseTyped(query);
    typed = [];
    if (query === '') return getGrid(log).map(usual);
    if (/^\d{8,14}$/.test(query)) {
      const mine = ownPacket(query);
      if (mine) return [usual(mine)];
      const packet = findPacket(tables, query);
      return packet ? [usual(rememberFood(packet.id, packet.food))] : [{ make: query, code: query.replace(/^0+/, '') }];
    }
    if (typedParts.length === 0) return [...findFoods(query, MAX_RESULTS - 1).map(usual), { make: query }];
    const withAmount = (id, part) => ({ id, a: typedAmount(getFood(log, id), part) });
    if (typedParts.length === 1) {
      const [part] = typedParts;
      const foods = findFoods(part.text, MAX_RESULTS - 1);
      // A name can begin with a number too
      const named = findFoods(query, 2).filter((id) => !foods.includes(id));
      if (named.length === 0 && foods.length > 0) typed = [withAmount(foods[0], part)];
      return [...foods.slice(0, MAX_RESULTS - 1 - named.length).map((id) => withAmount(id, part)), ...named.map(usual), { make: part.text }];
    }
    const tiles = typedParts.map((part, n) => {
      const [id] = findFoods(part.text, 1);
      return id ? { ...withAmount(id, part), part: n } : { text: part.text };
    });
    typed = tiles.filter((tile) => tile.id);
    return tiles.slice(0, MAX_TYPED);
  }

  // The food of yours with this barcode. Leading zeros differ between readers, so they don't count.
  function ownPacket(code) {
    const id = code.replace(/^0+/, '');
    return Object.keys(log.foods).find((f) => log.foods[f].c?.replace(/^0+/, '') === id) ?? null;
  }

  function noneText(query) {
    if (tablesState === 'opening') return 'Opening the food tables.';
    const none = `No food found for “${query}”.`;
    return tablesState === 'missing' ? `${none} The large food tables need the internet once.` : none;
  }

  let isTilesStale = false; // the foods changed under a finger, so they wait for it to lift

  function renderTiles() {
    isTilesStale = touch !== null;
    if (isTilesStale) return;
    const query = ui.search.value.trim();
    const isSearch = query !== '';
    shownTiles = readTiles(query, lastAmounts(log));
    ui.sheet.classList.toggle('has-results', isSearch);
    ui.none.hidden = !isSearch || shownTiles.some((shown) => !shown.make);
    if (!ui.none.hidden) ui.none.textContent = noneText(query);
    ui.doneBtn.textContent = typed.length === 0 ? 'Done' : typed.length === 1 ? 'Add' : `Add ${typed.length}`;
    const tiles = shownTiles.map((shown, n) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'food-tile';
      tile.dataset.part = 'Food Tile';
      tile.dataset.n = String(n);
      if (shown?.make) {
        tile.classList.add('is-new');
        tile.dataset.part = 'New Food Tile';
        tile.append(span('food-tile-name', 'New food'), span('food-tile-amount', `“${shown.make}”`));
        return tile;
      }
      if (!shown?.id) {
        tile.classList.add('is-free');
        tile.disabled = true;
        if (shown) tile.append(span('food-tile-name', shown.text), span('food-tile-amount', 'Not found'));
        else tile.setAttribute('aria-hidden', 'true');
        return tile;
      }
      const food = getFood(log, shown.id);
      const amount = formatAmount(food, shown.a);
      const line = span('food-tile-amount', amount);
      // Foods with the same name differ in their calories, so results show them
      if (isSearch) line.append(span('food-tile-kcal', `${formatCalories(foodKcal(food, shown.a))} kcal`));
      tile.append(span('food-hole', ''), setBalance(buildBalance(), food.k * shown.a, food.p * shown.a), span('food-tile-name', food.n), line);
      tile.setAttribute('aria-label', `Add ${food.n}, ${amount}`);
      return tile;
    });
    ui.tiles.replaceChildren(...tiles);
    placeToast();
  }

  // The undo bar stands just above the foods to tap, and on the main screen above Add food
  function placeToast() {
    const raise = isOpen() ? ui.lower.offsetHeight - 86 + searchLift : app.activeSheet() ? 0 : 58;
    document.documentElement.style.setProperty('--toast-raise', `${Math.max(0, Math.round(raise))}px`);
  }

  function showDay(day) {
    sheetDay = day;
    ui.search.value = '';
    renderSheet();
    ui.mealList.scrollTop = ui.mealList.scrollHeight;
  }

  // The screen opens on the meal of the hour, or for a past day on its first empty meal. After that
  // the meal only changes by its tabs, so it stays while the arrows change the day.
  function open() {
    stopPicking();
    const day = app.activeDay();
    sheetMeal = startingMeal(itemsOn(day), day === app.todayKey() ? nowMinutes() : null);
    showDay(day);
    app.openSheet('food');
    placeToast();
    // A second tap meant for Add food must not land on what slides under the finger
    openedAt = performance.now();
    app.swallowClicks(OPEN_MS);
    // After the sheet has slid up
    setTimeout(openTables, 500);
  }

  function moveDay(step) {
    const day = addDays(sheetDay, step);
    if (day > app.todayKey()) return;
    showDay(day);
  }

  /* Touching a food: a tap logs the amount used last; holding it, then sliding up or down, sets the
     amount first (up is more) and logs it on letting go. The hole at the top of a food starts a line
     instead, which logs every food it reaches (food-draw.js).
     Dragging away logs nothing: before the hold any movement lets the food go, and one that goes
     down pulls the whole screen shut (attachSheetDrag in app.js); after it, moving off to the side
     and letting go there; with a line, moving above or below the foods. */
  let touch = null; // { shown the food touched, tile, x, y, now the finger's place, time, state: 'wait' | 'slide' | 'off' | 'hole' | 'draw', isOut, slide, draw, timer, haptics, box where the foods were }
  let openedAt = 0;

  // The hole is small, so a finger may land up to a thumb's width around it
  const holeOf = (tile) => {
    const r = tile.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + HOLE_Y };
  };

  function holeAt(x, y) {
    return [...ui.tiles.children].find((tile, n) => {
      if (!shownTiles[n]?.id) return false;
      const hole = holeOf(tile);
      return Math.abs(x - hole.x) <= PICK_PX + 2 && y >= hole.y - 18 && y <= hole.y + 14;
    }) ?? null;
  }

  function tileAt(x, y) {
    for (const tile of ui.tiles.children) {
      if (tile.disabled) continue;
      const r = tile.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return tile;
    }
    return null;
  }

  // Above what the finger is on, or over it where the screen ends. With the keyboard up, iOS may have
  // moved the page up under the screen's top edge (offsetTop), and the readout must not go with it.
  // A food too near the top for that has it below. Returns what to call with the finger's y as it
  // moves: a finger that comes near the readout pushes it along, so it never covers the number.
  function placeReadout(anchor, gap = 6) {
    const box = anchor.getBoundingClientRect();
    const height = ui.slide.offsetHeight;
    const view = window.visualViewport;
    const seenFrom = Math.max((view?.offsetTop ?? 0) + 8, ui.stage.getBoundingClientRect().top - 40);
    const seenTo = (view ? view.offsetTop + view.height : window.innerHeight) - 8;
    const isBelow = box.top - height - seenFrom < gap / 2 && box.bottom + gap + height <= seenTo;
    const top = isBelow ? box.bottom + gap : Math.max(seenFrom, box.top - height - gap);
    Object.assign(ui.slide.style, { top: `${top}px`, left: `${box.left}px`, width: `${box.width}px`, translate: '' });
    ui.slide.classList.add('is-shown');
    return (y) => {
      const px = isBelow
        ? Math.max(0, Math.min(seenTo - height, y + FINGER_PX) - top)
        : Math.min(0, Math.max(seenFrom, y - FINGER_PX - height) - top);
      ui.slide.style.translate = `0 ${px.toFixed(1)}px`;
    };
  }

  /* The number and ruler shown while a finger that is at x0, y0 sets an amount: up is more, down is
     less, and the ruler runs sideways as it does. anchor is what the readout stands above. */
  function openSlide(id, from, anchor, x0, y0) {
    const food = getFood(log, id);
    const stops = pastAmounts(log, id);
    const show = (amount, travel) => {
      const [number, ...unit] = formatAmount(food, amount).split(' ');
      ui.slideNumber.textContent = number;
      ui.slideUnit.textContent = unit.join(' ');
      const counted = countedAmount(food, amount);
      ui.slideLine.textContent = `${counted ? `${counted}, ` : ''}${formatCalories(foodKcal(food, amount))} kcal`;
      ui.slideTicks.style.transform = `translate3d(${(travel % 50).toFixed(1)}px, 0, 0)`;
      last = travel;
    };
    let last = 0;
    app.hideToast();
    ui.slide.classList.remove('is-line', 'is-out');
    ui.slideName.textContent = food.n;
    show(from, 0);
    const push = placeReadout(anchor, READOUT_GAP);
    const slide = {
      amount: from,
      isOut: false, // the finger is off to the side, where letting go changes nothing
      // Returns whether the amount changed, which is when the phone ticks
      move(x, y) {
        push(y);
        const isOut = isAside(x - x0, y - y0);
        if (isOut !== slide.isOut) {
          slide.isOut = isOut;
          showOut(isOut);
          if (!isOut) show(slide.amount, last);
        }
        if (isOut) return false;
        const { amount, travel } = slideAmount(from, y - y0, food.s, stops);
        const isNew = amount !== slide.amount;
        slide.amount = amount;
        show(amount, travel);
        return isNew;
      },
      close: () => ui.slide.classList.remove('is-shown'),
    };
    return slide;
  }

  // The finger has left what it was setting, or come back to it
  function showOut(isOut) {
    ui.slide.classList.toggle('is-out', isOut);
    ui.line.classList.toggle('is-out', isOut);
    if (isOut) ui.slideLine.textContent = 'Let go to cancel.';
  }

  function beginSlide() {
    clearTimeout(touch.timer);
    touch.state = 'slide';
    // From where the finger is now, so one that trembled while it held still changes nothing
    touch.slide = openSlide(touch.shown.id, touch.shown.a, ui.grid, touch.now.x, touch.now.y);
  }

  /* The line. The tiles stand still while it is drawn, so their holes are read once. */
  function beginDraw() {
    const tiles = [...ui.tiles.children];
    const frame = ui.lower.getBoundingClientRect();
    const holes = tiles.map((tile, n) => (shownTiles[n]?.id && tile.offsetWidth > 0 ? holeOf(tile) : null));
    touch.state = 'draw';
    touch.tile.classList.remove('is-pressed');
    showOut(false);
    touch.draw = { line: createLine(holes, tiles.indexOf(touch.tile)), tiles, holes, frame, rest: null };
    app.hideToast();
    showPicks();
  }

  function drawTo(x, y) {
    const { line } = touch.draw;
    if (line.move(x, y)) {
      touch.haptics.tick();
      showPicks();
    }
    // On a food already on the line, a finger that stops there goes back to it
    const { rest } = touch.draw;
    if (!line.isVisiting()) {
      clearTimeout(touch.timer);
      touch.draw.rest = null;
    } else if (!rest || Math.hypot(x - rest.x, y - rest.y) > REST_PX) {
      clearTimeout(touch.timer);
      touch.draw.rest = { x, y };
      touch.timer = setTimeout(() => {
        if (!touch?.draw?.line.rest()) return;
        touch.haptics.tick();
        showPicks();
        showLine();
      }, REST_MS);
    }
    showLine();
  }

  function showLine() {
    const { line, holes, frame } = touch.draw;
    const points = [...line.picks.map((n) => holes[n]), line.tip()];
    ui.linePath.setAttribute('points', points.map((p) => `${(p.x - frame.left).toFixed(1)},${(p.y - frame.top).toFixed(1)}`).join(' '));
    ui.line.classList.add('is-shown');
  }

  // The foods on the line so far, above the grid, with what they add
  function showPicks() {
    const { line, tiles } = touch.draw;
    tiles.forEach((tile, n) => tile.classList.toggle('is-picked', line.picks.includes(n)));
    const foods = line.picks.map((n) => getFood(log, shownTiles[n].id));
    const kcal = line.picks.reduce((sum, n, i) => sum + foodKcal(foods[i], shownTiles[n].a), 0);
    ui.slide.classList.toggle('is-shown', foods.length > 1);
    if (foods.length < 2) return;
    ui.slide.classList.add('is-line');
    ui.slideName.textContent = foods.map((food) => food.n).join(', ');
    ui.slideNumber.textContent = formatCalories(kcal);
    ui.slideUnit.textContent = 'kcal';
    ui.slideLine.textContent = '';
    placeReadout(ui.grid);
  }

  function endDraw() {
    ui.slide.classList.remove('is-shown');
    ui.line.classList.remove('is-shown');
    touch.draw.tiles.forEach((tile) => tile.classList.remove('is-picked'));
  }

  function endTouch() {
    clearTimeout(touch.timer);
    touch.tile.classList.remove('is-pressed');
    touch.slide?.close();
    if (touch.draw) endDraw();
    const ended = touch;
    touch = null;
    return ended;
  }

  // The finger dragged away: nothing is logged, whatever it does next
  function letGo() {
    clearTimeout(touch.timer);
    if (touch.draw) endDraw();
    touch.draw = null;
    touch.state = 'off';
    touch.tile.classList.remove('is-pressed');
  }

  app.attachDrag(ui.grid, ui.gridHx, {
    start(x, y, haptics, time) {
      const hole = holeAt(x, y);
      const tile = hole ?? tileAt(x, y);
      if (!tile || touch || performance.now() - openedAt < OPEN_MS) return false;
      touch = { shown: shownTiles[Number(tile.dataset.n)], tile, x, y, now: { x, y }, time, state: hole ? 'hole' : 'wait', isOut: false, haptics, box: ui.grid.getBoundingClientRect() };
      tile.classList.add('is-pressed');
      // Among search results a hold on the hole sets the amount as well: those holes are in the middle
      // of wide foods, where a thumb lands
      if (touch.shown.make || (hole && !ui.sheet.classList.contains('has-results'))) return true;
      touch.timer = setTimeout(() => {
        if (touch?.state === 'wait' || touch?.state === 'hole') beginSlide();
      }, HOLD_MS);
      return true;
    },
    move(x, y, haptics, time) {
      if (!touch || touch.state === 'off') return;
      const distance = Math.hypot(x - touch.x, y - touch.y);
      touch.now = { x, y };
      if (touch.state === 'wait' && distance > app.TAP_PX) letGo();
      if ((touch.state === 'hole' || touch.state === 'draw') && isSwipe(distance, time - touch.time)) letGo();
      if (touch.state === 'hole' && distance > DRAW_START_PX) beginDraw();
      if (touch.state === 'slide' && touch.slide.move(x, y)) haptics.tick();
      if (touch.state !== 'draw') return;
      const isOut = y < touch.box.top - OUT_PX || y > touch.box.bottom + OUT_PX;
      if (isOut !== touch.isOut) {
        touch.isOut = isOut;
        showOut(isOut);
      }
      drawTo(x, y);
    },
    end(cancelled) {
      if (!touch) return;
      const { shown, state, slide, draw, isOut } = endTouch();
      const picked = draw ? draw.line.end().map((n) => shownTiles[n]) : [slide ? { ...shown, a: slide.amount } : shown];
      if (isTilesStale) renderTiles();
      if (cancelled || isOut || slide?.isOut || state === 'off') return;
      if (shown.make) {
        openLabel(shown.code ? '' : shown.make, shown.code);
        return;
      }
      if (picked.length > 0) addTiles(picked); // none: the line reached no second food, or was taken back
    },
  });

  // Keyboard and VoiceOver presses arrive as a click with no pointer behind them
  ui.tiles.addEventListener('click', (e) => {
    const tile = e.target.closest('.food-tile');
    if (!tile || e.detail !== 0) return;
    const shown = shownTiles[Number(tile.dataset.n)];
    if (shown.make) openLabel(shown.code ? '' : shown.make, shown.code);
    else addTiles([shown]);
  });

  // Logs the foods on some tiles. The rest of a typed line stays to be picked.
  function addTiles(tiles) {
    const parts = tiles.map((tile) => tile.part);
    ui.search.value = typedParts.length > 1 ? typedParts.filter((_, n) => !parts.includes(n)).map((part) => part.raw).join(' ') : '';
    logFoods(tiles.map(({ id, a }) => ({ f: id, a })));
  }

  function addTyped(foods) {
    addTiles(foods);
    ui.search.value = '';
    ui.search.blur();
  }

  /* Search. While typing, the search line stands above its results, and those above the keyboard.
     Touching a result keeps the keyboard up for the next word; touching anything else puts it away. */
  let searchLift = 0;
  const isSearching = () => document.activeElement === ui.search;

  function keepKeyboard(e) {
    if (isSearching() && e.target.closest('.food-grid')) e.preventDefault();
  }
  ui.grid.addEventListener('touchstart', keepKeyboard, { passive: false });
  ui.grid.addEventListener('touchmove', keepKeyboard, { passive: false });
  ui.grid.addEventListener('mousedown', keepKeyboard);

  let pressedTyped = []; // the typed line as Done was pressed, in case the press takes the focus from it
  ui.sheet.addEventListener('pointerdown', (e) => {
    const isDone = Boolean(e.target.closest('.food-done-btn'));
    pressedTyped = isDone ? typed : [];
    if (isDone && typed.length > 0) return;
    if (isSearching() && !e.target.closest('.food-search, .food-grid')) ui.search.blur();
  });
  ui.doneBtn.addEventListener('mousedown', (e) => {
    if (typed.length > 0) e.preventDefault();
  });
  ui.doneBtn.addEventListener('click', () => {
    const foods = typed.length > 0 ? typed : pressedTyped;
    pressedTyped = [];
    if (foods.length > 0) addTyped(foods);
    else app.closeSheets();
  });
  ui.search.addEventListener('focus', () => ui.sheet.classList.add('is-searching'));
  ui.search.addEventListener('blur', () => {
    ui.sheet.classList.remove('is-searching');
    ui.search.value = '';
    renderTiles();
  });
  ui.search.addEventListener('input', renderTiles);
  ui.search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (typed.length > 0) addTyped(typed);
    else ui.search.blur();
  });

  // How far the keyboard covers the screen: the foods and the search line move up by it
  function setLift(px) {
    if (px === searchLift) return;
    searchLift = px;
    ui.sheet.style.setProperty('--search-lift', `${px}px`);
    ui.mealList.scrollTop = ui.mealList.scrollHeight;
    placeToast();
  }

  /* A small sheet over whatever is open: one logged food, or a new one */
  let over = null; // the sheet that is up

  function openOver(sheet) {
    app.hideToast();
    over = sheet;
    sheet.style.transition = '';
    ui.overBackdrop.style.transition = '';
    sheet.inert = false;
    sheet.setAttribute('aria-hidden', 'false');
    ui.overBackdrop.setAttribute('aria-hidden', 'false');
    ui.overBackdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  }

  function closeOver() {
    if (!over) return;
    const sheet = over;
    over = null;
    if (sheet === ui.scanSheet) endScan();
    if (sheet.contains(document.activeElement)) document.activeElement.blur();
    app.swallowClicks();
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.inert = true;
    ui.overBackdrop.classList.remove('is-open');
    ui.overBackdrop.setAttribute('aria-hidden', 'true');
    app.settle();
  }

  // A number typed by hand, or null if it isn't one between min and max
  function readNumber(input, min, max) {
    const text = input.value.trim().replace(',', '.');
    const value = Math.round(Number(text) * 100) / 100;
    return text !== '' && Number.isFinite(value) && value >= min && value <= max ? value : null;
  }

  /* One logged food: its amount and meal. A scanned packet opens here too, before it is logged. */
  let editing = null; // { day, item, meal }, day null for a food not logged yet

  const readAmount = () => readNumber(ui.amountInput, 0.01, MAX_AMOUNT);

  function writeAmount(amount) {
    ui.amountInput.value = String(amount);
    app.fitInput(ui.amountInput);
    renderAmountLine();
  }

  function renderAmountLine() {
    const food = getFood(log, editing.item.f);
    const amount = readAmount() ?? 0;
    const counted = countedAmount(food, amount);
    ui.amountUnit.textContent = formatAmount(food, amount).split(' ').slice(1).join(' ');
    ui.amountLine.textContent = `${counted ? `${counted}, ` : ''}${formatCalories(foodKcal(food, amount))} kcal, ${foodProtein(food, amount)} g protein`;
    setBalance(amountBalance, food.k * 100, food.p * 100);
  }

  function openAmount(day, itemId) {
    const item = itemsOn(day).find((entry) => entry.i === itemId);
    if (!item) return;
    showAmount(day, item);
  }

  function showAmount(day, item) {
    editing = { day, item, meal: item.m };
    ui.amountDelete.hidden = day === null;
    ui.amountSave.textContent = day === null ? 'Add' : 'Save';
    ui.amountTitle.textContent = getFood(log, item.f).n;
    setMealTabs(ui.amountMeals, item.m);
    writeAmount(item.a);
    openOver(ui.amountSheet);
  }

  function saveAmount() {
    const { day, item, meal } = editing;
    const amount = readAmount();
    if (amount === null) {
      app.shake(ui.amountInput);
      return;
    }
    closeOver();
    if (day === null) {
      sheetMeal = meal;
      logFoods([{ f: item.f, a: amount }]);
    } else saveItem(day, item, { a: amount, m: meal });
  }

  function saveItem(day, item, patch, dropped) {
    const { a, m } = { ...item, ...patch };
    if (a === item.a && m === item.m) return;
    if (app.guard('Change food')) return;
    const food = getFood(log, item.f);
    const message = a === item.a
      ? `${food.n} moved to ${MEALS[m].toLowerCase()}.`
      : `${food.n} changed to ${formatAmount(food, a)}.`;
    change(day, changeItem(log, day, item.i, { a, m }), message, dropped);
  }

  /* The barcode of a packet. The camera and the reader are in food-scan.js, loaded when first used. */
  let scan = null; // { stop, isWaiting } while the scan sheet is up
  const scanner = () => import('./food-scan.js');

  function endScan() {
    scan?.stop?.();
    scan = null;
  }

  async function beginScan() {
    endScan();
    const mine = { stop: null };
    scan = mine;
    ui.scanLine.textContent = 'Hold the barcode in front of the camera, about a hand’s width away.';
    try {
      const { startScan } = await scanner();
      const { stop } = await startScan(ui.scanVideo, (code) => {
        if (scan === mine) resolveCode(code, mine);
      });
      mine.stop = stop;
      if (scan !== mine) stop(); // closed while the camera was starting
    } catch (error) {
      if (scan !== mine) return;
      ui.scanLine.textContent = error?.name === 'NotAllowedError'
        ? 'Scale is not allowed to use the camera. Allow it in the phone’s settings, or use a photo.'
        : 'The camera did not start. Use a photo of the barcode.';
    }
  }

  function openScan() {
    openOver(ui.scanSheet);
    beginScan();
  }

  // The food behind a barcode: one of yours, the table on the phone, Open Food Facts itself, or its label
  async function resolveCode(code, mine) {
    const id = code.replace(/^0+/, '');
    let found = ownPacket(code);
    if (!found) {
      ui.scanLine.textContent = `Looking up ${code}.`;
      const opened = tables ?? await loadTables().catch(() => null);
      let food = findPacket(opened, code)?.food;
      if (!food) {
        const { lookUpPacket } = await scanner();
        food = await lookUpPacket(code).catch(() => null);
      }
      if (scan !== mine) return; // closed meanwhile
      if (food) found = rememberFood(`b:${id}`, food);
    }
    closeOver();
    if (found) showAmount(null, { f: found, a: usualAmount(found), m: sheetMeal });
    else openLabel('', id);
  }

  ui.scanBtn.addEventListener('click', openScan);
  ui.scanPhotoBtn.addEventListener('click', () => {
    endScan();
    ui.scanPhoto.click();
  });
  ui.scanPhoto.addEventListener('cancel', () => {
    if (over === ui.scanSheet) beginScan();
  });
  ui.scanPhoto.addEventListener('change', async () => {
    const [file] = ui.scanPhoto.files;
    ui.scanPhoto.value = '';
    if (!file || over !== ui.scanSheet) return;
    const mine = { stop: null };
    scan = mine;
    ui.scanLine.textContent = 'Reading the photo.';
    const { readPhoto } = await scanner();
    const code = await readPhoto(file).catch(() => null);
    if (scan !== mine) return;
    if (code) resolveCode(code, mine);
    else {
      await beginScan();
      if (over === ui.scanSheet) ui.scanLine.textContent = 'No barcode was found in that photo. Try again closer, with the bars sharp.';
    }
  });
  // The camera never runs behind the app
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && scan?.stop) closeOver();
  });

  /* A food of your own, from its label. The values are for 100 g, 100 ml or one piece, as printed,
     and it is logged in the same step. Typing the name of one you made before brings back its values. */
  const LABEL_UNITS = [{ u: 'g', per: 100 }, { u: 'ml', per: 100 }, { u: 'piece', per: 1 }];
  let labelUnit = 0;
  let labelCode = null; // the barcode it was read from, if any
  let labelFilled = ''; // the values a food made before filled in, until one of them is typed over
  const labelValues = () => [ui.labelKcal, ui.labelProtein, ui.labelAmount].map((input) => input.value.trim()).join(' ');

  function setLabelUnit(n) {
    labelUnit = n;
    ui.labelUnits.dataset.active = String(n);
    ui.labelUnits.querySelectorAll('.seg-btn').forEach((tab, i) => {
      tab.classList.toggle('is-active', i === n);
      tab.setAttribute('aria-selected', String(i === n));
    });
    ui.labelAmountUnit.textContent = LABEL_UNITS[n].u === 'piece' ? 'pieces' : LABEL_UNITS[n].u;
  }

  function openLabel(name, code = null) {
    labelCode = code;
    labelFilled = '';
    ui.labelName.value = name.charAt(0).toUpperCase() + name.slice(1);
    for (const input of [ui.labelKcal, ui.labelProtein, ui.labelAmount]) input.value = '';
    setLabelUnit(0);
    recallLabel();
    renderLabel();
    openOver(ui.labelSheet);
    (name ? ui.labelKcal : ui.labelName).focus({ preventScroll: true });
  }

  // Counted by the piece it is a food of its own, so amounts logged in grams keep their meaning
  function labelId(n = labelUnit) {
    const base = labelCode ? `b:${labelCode}` : `o:${ui.labelName.value.trim().toLowerCase()}`;
    return n === 0 ? base : `${base}/${LABEL_UNITS[n].u}`;
  }

  // Values typed by hand stay, as a correction of the food with that name
  function recallLabel() {
    if (ui.labelKcal.value.trim() && labelValues() !== labelFilled) return;
    const known = LABEL_UNITS.findIndex((_, n) => log.foods[labelId(n)]);
    if (known < 0) return;
    setLabelUnit(known);
    const mine = log.foods[labelId()];
    const { per } = LABEL_UNITS[known];
    ui.labelKcal.value = String(Math.round(mine.k * per * 10) / 10);
    ui.labelProtein.value = String(Math.round(mine.p * per * 10) / 10);
    ui.labelAmount.value = String(usualAmount(labelId()));
    labelFilled = labelValues();
  }

  // What the label says as a food, or the input that needs another look and why
  function readLabel() {
    const { u, per } = LABEL_UNITS[labelUnit];
    const name = ui.labelName.value.trim();
    const kcal = readNumber(ui.labelKcal, 0, 5000);
    const protein = ui.labelProtein.value.trim() === '' ? 0 : readNumber(ui.labelProtein, 0, 1000);
    const typedAmount = ui.labelAmount.value.trim();
    const amount = typedAmount === '' ? per : readNumber(ui.labelAmount, 0.01, MAX_AMOUNT);
    if (kcal === null) return { wrong: ui.labelKcal };
    if (per === 100 && kcal > 910) return { wrong: ui.labelKcal, why: `No food has more than 900 kcal in 100 ${u}. The label may show kJ beside it.` };
    if (protein === null) return { wrong: ui.labelProtein };
    if (protein * 4 > kcal * 1.15 + 5) return { wrong: ui.labelProtein, why: `${protein} g of protein alone has ${Math.round(protein * 4)} kcal.` };
    if (amount === null) return { wrong: ui.labelAmount };
    const food = { n: name, u, k: kcal / per, p: protein / per, a: amount, s: u === 'piece' ? 1 : amount < 30 ? 1 : 5, y: 1 };
    if (labelCode) food.c = labelCode;
    return name ? { food, amount } : { food, amount, wrong: ui.labelName };
  }

  function renderLabel() {
    const { food, amount, why } = readLabel();
    ui.labelLine.classList.toggle('is-over', Boolean(why));
    const isUnknown = labelCode && !food && !why;
    ui.labelLine.textContent = isUnknown ? 'Scale doesn’t know this packet yet. Copy its label once.' : why ?? (food ? `${formatAmount(food, amount)}: ${formatCalories(foodKcal(food, amount))} kcal, ${foodProtein(food, amount)} g protein` : '');
    ui.labelAmount.placeholder = String(LABEL_UNITS[labelUnit].per);
  }

  function saveLabel() {
    const { food, amount, wrong } = readLabel();
    if (wrong) {
      app.shake(wrong);
      return;
    }
    const id = labelId();
    closeOver();
    logFoods([{ f: id, a: amount, food }]);
  }

  ui.labelUnits.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab) return;
    setLabelUnit(Number(tab.dataset.per));
    renderLabel();
  });
  ui.labelName.addEventListener('change', recallLabel);
  ui.labelSheet.addEventListener('input', renderLabel);
  ui.labelSheet.addEventListener('change', renderLabel);
  ui.labelSheet.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveLabel();
  });
  ui.labelSave.addEventListener('click', saveLabel);

  function deleteItems(day, items) {
    if (items.length === 0 || app.guard('Delete food')) return;
    const next = items.reduce((sum, item) => removeItem(sum, day, item.i), log);
    change(day, next, `${items.length === 1 ? getFood(log, items[0].f).n : `${items.length} foods`} deleted.`);
  }

  function moveItems(day, items, meal, dropped) {
    if (items.length === 1) {
      saveItem(day, items[0], { m: meal }, dropped);
      return;
    }
    if (app.guard('Change food')) return;
    const next = items.reduce((sum, item) => changeItem(sum, day, item.i, { m: meal }), log);
    change(day, next, `${items.length} foods moved to ${MEALS[meal].toLowerCase()}.`, dropped);
  }

  app.registerStepper('amount', {
    get sizes() {
      const { s, u } = getFood(log, editing.item.f);
      return u === 'g' || u === 'ml' ? [s, s * 2, s * 10] : [s, s, s * 5];
    },
    min: 0,
    max: MAX_AMOUNT,
    read: () => readAmount() ?? 0,
    write: (amount) => writeAmount(Math.round(amount * 100) / 100),
    input: ui.amountInput,
    isDraft: false,
  });

  /* Picking several logged foods. The word Select under two foods or more puts a circle beside each
     food of that list, and a bar in place of what stands under it. It ends with the bar's cross, once
     the foods are deleted or moved, and when the list shows another day or meal. */
  let picking = null; // { list, host what the bar stands in place of, day, place the day and meal it began in, ids: Set of the picked items' }

  const placeOf = (list) => (list === ui.list ? app.activeDay() : `${sheetDay} ${sheetMeal}`);
  const pickedItems = () => itemsOn(picking.day).filter((item) => picking.ids.has(item.i));

  function buildSelect(list) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'food-select-btn';
    button.dataset.part = 'Select Foods Button';
    button.textContent = 'Select';
    button.addEventListener('click', () => {
      stopPicking();
      const [host, day] = list === ui.list ? [ui.actions, app.activeDay()] : [ui.bar, sheetDay];
      picking = { list, host, day, place: placeOf(list), ids: new Set() };
      list.classList.add('is-picking');
      host.classList.add('has-pick-bar');
      ui.pickBar.classList.remove('is-moving');
      host.append(ui.pickBar);
      void ui.pickBar.offsetWidth; // so it comes in from where it was put
      ui.pickBar.classList.add('is-shown');
      drawPicks();
    });
    return button;
  }

  function stopPicking() {
    if (!picking) return;
    const { list, host } = picking;
    picking = null;
    list.classList.remove('is-picking');
    host.classList.remove('has-pick-bar');
    ui.pickBar.classList.remove('is-shown');
    drawCircles(list, new Set());
  }

  // A list drawn again keeps what was picked, as long as it is the same day and meal
  function keepPicking(list) {
    if (picking?.list !== list) return;
    const here = new Set(itemsOn(picking.day).map((item) => item.i));
    picking.ids = new Set([...picking.ids].filter((id) => here.has(id)));
    if (placeOf(list) !== picking.place || !list.querySelector('.food-select-btn')) stopPicking();
    else drawPicks();
  }

  function pick(ids) {
    if (ids.size === picking.ids.size && [...ids].every((id) => picking.ids.has(id))) return;
    picking.ids = ids;
    drawPicks();
  }

  function drawCircles(list, ids) {
    for (const row of list.querySelectorAll('.food-row[data-id]')) {
      row.classList.toggle('is-picked', ids.has(row.dataset.id));
      if (picking) row.setAttribute('aria-pressed', String(ids.has(row.dataset.id)));
      else row.removeAttribute('aria-pressed');
    }
  }

  function drawPicks() {
    drawCircles(picking.list, picking.ids);
    const items = pickedItems();
    const n = items.length;
    ui.pickBar.classList.toggle('has-picks', n > 0);
    ui.pickText.textContent = n === 0 ? 'Tap the foods to pick.' : `${n} ${n === 1 ? 'food' : 'foods'}, ${formatCalories(sumItems(items).kcal)} kcal`;
    ui.pickAll.textContent = `All ${picking.list.querySelectorAll('.food-row[data-id]').length}`;
    for (const button of ui.pickMeals.querySelectorAll('[data-meal]')) button.disabled = items.every((item) => item.m === Number(button.dataset.meal));
  }

  ui.pickBar.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || !picking) return;
    const { day, list } = picking;
    const items = pickedItems();
    if (button.id === 'pick-stop-btn') stopPicking();
    if (button === ui.pickAll) pick(new Set([...list.querySelectorAll('.food-row[data-id]')].map((row) => row.dataset.id)));
    if (button.id === 'pick-move-btn' || button.id === 'pick-back-btn') ui.pickBar.classList.toggle('is-moving');
    if (button.id === 'pick-delete-btn') {
      stopPicking();
      deleteItems(day, items);
    }
    if (button.dataset.meal) {
      stopPicking();
      moveItems(day, items, Number(button.dataset.meal));
    }
  });

  function onRowClick(e) {
    const row = e.target.closest('.food-row');
    if (!row) return;
    if (picking) {
      const ids = new Set(picking.ids);
      if (!ids.delete(row.dataset.id)) ids.add(row.dataset.id);
      if (row.dataset.id) pick(ids);
    } else if (row.dataset.typed) app.openCalories(row.dataset.typed);
    else openAmount(row.dataset.day, row.dataset.id);
  }

  /* The same row by finger: slide its amount, pull it left for its Delete button, or hold it and drop it on
     another meal (food-rows.js). In the card the four meals cover the list for that moment, so none
     needs a scroll; on the Add food screen the meal tabs are right there. */
  const itemOf = (row) => itemsOn(row.dataset.day).find((item) => item.i === row.dataset.id);
  const mealBands = [...ui.bands.children];

  function showBands() {
    const stage = ui.stage.getBoundingClientRect();
    const top = Math.max(stage.top, ui.card.getBoundingClientRect().top) + ui.head.offsetHeight;
    Object.assign(ui.bands.style, { top: `${top}px`, left: `${stage.left}px`, width: `${stage.width}px`, height: `${stage.bottom - top}px` });
    ui.bands.classList.add('is-shown');
    return mealBands;
  }

  const rowTouches = [ui.list, ui.mealList].map((list) => attachRowTouch(list, {
    canMove: (row) => Boolean(row.dataset.id),
    claimed: app.clearPress,
    amount(row) {
      const item = itemOf(row);
      let slide;
      return {
        start: (x, y) => { slide = openSlide(item.f, item.a, row, x, y); },
        move(x, y) {
          if (!slide.move(x, y)) return;
          const food = getFood(log, item.f);
          row.querySelector('.food-amount').textContent = formatAmount(food, slide.amount);
          row.querySelector('.food-kcal').textContent = formatCalories(foodKcal(food, slide.amount));
        },
        end(isKept) {
          slide.close();
          if (isKept && !slide.isOut && itemOf(row)) saveItem(row.dataset.day, item, { a: slide.amount });
          else redraw();
        },
      };
    },
    meals: () => (list === ui.list ? showBands() : [...ui.meals.querySelectorAll('.seg-btn')]),
    ceiling: () => (list === ui.list ? 0 : ui.meals.getBoundingClientRect().bottom + 4),
    moved(rows, meal, held, top) {
      ui.bands.classList.remove('is-shown');
      const items = rows.map(itemOf).filter(Boolean); // another open copy of Scale may have deleted one meanwhile
      const dropped = { id: held.dataset.id, top };
      if (meal === null || items.every((item) => item.m === meal)) {
        glide(redraw, dropped);
        return;
      }
      stopPicking();
      moveItems(held.dataset.day, items, meal, dropped);
    },
    picked: () => (picking?.list === list ? picking.ids : null),
    pick,
    name: (row) => getFood(log, itemOf(row).f).n,
    deleted(row) {
      const item = itemOf(row);
      if (item) deleteItems(row.dataset.day, [item]);
    },
    // After a swipe or a run down the circles the next tap can come at once, and only a mouse still clicks
    ended(isTapNext) {
      app.swallowClicks(isTapNext ? 60 : undefined);
      if (isStale) redraw();
    },
  }, app));

  ui.list.addEventListener('click', onRowClick);
  ui.mealList.addEventListener('click', onRowClick);
  ui.amountInput.addEventListener('input', renderAmountLine);
  ui.amountInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveAmount();
  });
  ui.amountMeals.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab || !editing) return;
    editing.meal = Number(tab.dataset.meal);
    setMealTabs(ui.amountMeals, editing.meal);
  });
  ui.amountSave.addEventListener('click', saveAmount);
  ui.amountDelete.addEventListener('click', () => {
    const { day, item } = editing;
    closeOver();
    deleteItems(day, [item]);
  });
  ui.overBackdrop.addEventListener('click', closeOver);
  app.attachSheetDrag(ui.amountSheet, ui.overBackdrop, closeOver);
  app.attachSheetDrag(ui.labelSheet, ui.overBackdrop, closeOver);
  app.attachSheetDrag(ui.scanSheet, ui.overBackdrop, closeOver);

  ui.addBtn.addEventListener('click', open);
  ui.prevDay.addEventListener('click', () => moveDay(-1));
  ui.nextDay.addEventListener('click', () => moveDay(1));
  ui.meals.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab) return;
    sheetMeal = Number(tab.dataset.meal);
    renderSheet();
  });

  /* The page: pulling the card up is native scrolling; its head is also a button there and back */
  const cardTop = () => ui.card.offsetTop;
  const isShown = () => ui.stage.scrollTop > cardTop() / 2;

  ui.head.addEventListener('click', () => {
    ui.stage.scrollTo({ top: isShown() ? 0 : cardTop(), behavior: app.reduceMotion() ? 'auto' : 'smooth' });
  });

  let wasShown = false;
  ui.stage.addEventListener('scroll', () => {
    const shown = isShown();
    if (shown === wasShown) return;
    wasShown = shown;
    ui.actions.classList.toggle('is-shown', shown);
    if (!shown && picking?.list === ui.list) stopPicking();
    app.onPage(shown);
  }, { passive: true });

  let isStale = false; // something changed while a finger held a row, so the rows wait for it to lift

  function render() {
    isStale = rowTouches.some((rows) => rows.isActive());
    if (isStale) return;
    redraw();
  }

  function redraw() {
    renderCard();
    if (isOpen()) renderSheet();
    freshIds = new Set();
    isStale = false;
  }

  return {
    render,
    renderCard: () => (rowTouches.some((rows) => rows.isActive()) ? undefined : renderCard()),
    closeOver,
    setLift,
    placeToast,
    isShown,
    overSheet: () => over,
    isPicking: () => picking !== null,
    stopPicking,
    // A finger is setting an amount, drawing a line or holding a food, or may still turn out to
    holdsFinger: () => (touch !== null && touch.state !== 'off') || rowTouches.some((rows) => rows.holdsFinger()),
    sheet: ui.sheet,
    getLog: () => log,
    // A restored backup or another open copy of Scale
    setLog(next, { keep = true } = {}) {
      log = next;
      if (keep) save();
    },
    itemsOn,
    // The day changed while the app stayed open
    syncToday(previous) {
      if (sheetDay === previous) sheetDay = app.todayKey();
    },
    // The line on the Calories tab that says how much of the day is foods
    renderCaloriesLine(day, isRefused = false) {
      const items = itemsOn(day);
      ui.calLine.hidden = items.length === 0;
      ui.calLine.classList.toggle('is-over', isRefused);
      const kcal = formatCalories(sumItems(items).kcal);
      const already = isRefused ? ' already' : '';
      ui.calLine.textContent = items.length === 1
        ? `The food logged is${already} ${kcal} kcal.`
        : `The ${items.length} foods logged${already} add up to ${kcal} kcal.`;
    },
  };
}
