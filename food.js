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
  describeFood,
  emptyFoodLog,
  foodKcal,
  foodProtein,
  formatAmount,
  getFood,
  groupByMeal,
  groupByTime,
  hasPhrase,
  isAway,
  lastAmounts,
  parseFoodLog,
  pastAmounts,
  proteinRating,
  putFood,
  rememberFood,
  removeItem,
  slideAmount,
  startingMeal,
  sumItems,
  typedRest,
  usualFoods,
} from './food-core.js';
import { createDial } from './food-dial.js';
import { attachRowTouch } from './food-rows.js';
import { findFoods, findPacket, loadTables } from './food-table.js';
import { parseTyped, typedAmount } from './food-typed.js';
import { addDays, formatCalories, formatClock, formatRelativeDay, upsertEntry } from './scale-core.js';

export const FOOD_KEY = 'scale.v1.food';
const FOOD_BACKUP_KEY = 'scale.v1.foodBackup';
const FOOD_DAMAGED_KEY = 'scale.v1.foodDamaged';
const VIEW_KEY = 'scale.v1.foodView';
const READOUT_GAP = 12; // between the amount shown and the food under the finger
const HAND_PX = 44; // and where it only fits below the food, on the side the hand comes from
const OPEN_MS = 380; // the Add food screen's slide up, as in styles.css
const OPTION_HOLD_MS = 250; // same hold as logged rows
const OPTION_START_PX = 8; // movement that cancels the hold so scrolling or pulling works
const MAX_RESULTS = 12;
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
    top: $('food-top'),
    head: $('food-head'),
    select: $('food-select-btn'),
    title: $('food-title'),
    sum: $('food-sum'),
    list: $('food-list'),
    addBtn: $('add-food-btn'),
    actions: $('food-actions'),
    pickBar: $('pick-bar'),
    pickText: $('pick-text'),
    pickAll: $('pick-all-btn'),
    pickMeals: $('pick-meals'),
    viewWrap: $('food-view-wrap'),
    viewBtn: $('food-view-btn'),
    viewLabel: $('food-view-label'),
    viewMenu: $('food-view-menu'),
    sheet: $('food-sheet'),
    prevDay: $('food-prev-day'),
    nextDay: $('food-next-day'),
    dateLabel: $('food-date-label'),
    daySum: $('food-day-sum'),
    meals: $('food-meals'),
    mealList: $('food-meal-list'),
    mealHead: $('food-meal-head'),
    mealSum: $('food-meal-sum'),
    mealSelect: $('food-meal-select-btn'),
    lower: $('food-lower'),
    slide: $('food-slide'),
    slideName: $('food-slide-name'),
    slideNumber: $('food-slide-number'),
    slideUnit: $('food-slide-unit'),
    slideLine: $('food-slide-line'),
    slideTicks: $('food-slide-ticks'),
    options: $('food-options'),
    set: $('food-set'),
    setName: $('set-name'),
    setDetails: $('set-details'),
    setCancel: $('set-cancel-btn'),
    setDelete: $('set-delete-btn'),
    bands: $('meal-bands'),
    bar: $('food-bar'),
    search: $('food-search'),
    clear: $('food-clear-btn'),
    doneBtn: $('food-done-btn'),
    amountSheet: $('amount-sheet'),
    overBackdrop: $('over-backdrop'),
    amountTitle: $('amount-title'),
    amountDelete: $('amount-delete-btn'),
    amountMeals: $('amount-meals'),
    amountSave: $('amount-save-btn'),
    infoSheet: $('info-sheet'),
    infoTitle: $('info-title'),
    infoDelete: $('info-delete-btn'),
    infoDetails: $('info-details'),
    infoDone: $('info-done-btn'),
    scanBtn: $('food-scan-btn'),
    scanView: $('food-scan'),
    scanCancel: $('scan-cancel-btn'),
    scanVideo: $('scan-video'),
    scanLine: $('scan-line'),
    scanPhotoBtn: $('scan-photo-btn'),
    scanPhoto: $('scan-photo'),
    labelView: $('food-label'),
    labelCancel: $('label-cancel-btn'),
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
    if (app.isTestMode()) return true;
    return app.write(FOOD_KEY, JSON.stringify(log));
  }

  function setDayCalories(day, calories) {
    app.persisted.entries = upsertEntry(app.persisted.entries, day, { calories });
    return app.saveState();
  }

  function change(day, next, message, dropped) {
    const before = { log, calories: app.persisted.entries[day]?.calories ?? null };
    const calories = caloriesAfter(before.calories, log.days[day], next.days[day]);
    log = next;
    const foodSaved = save();
    const stateSaved = setDayCalories(day, calories);
    glide(app.renderAll, dropped);
    app.offerUndo(message, () => {
      log = before.log;
      save();
      setDayCalories(day, before.calories);
      glide(app.renderAll);
    }, 2000, foodSaved && stateSaved);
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
    if (app.guard('Add food')) return false;
    const t = sheetDay === app.todayKey() ? nowMinutes() : null;
    const entries = foods.map(({ f, a }) => ({ f, a, m: sheetMeal, t, i: newId() }));
    // A food of your own comes with its values, new or corrected; past days keep the calories they had
    const base = foods.reduce((sum, { f, food }) => (food ? putFood(sum, f, food) : sum), log);
    const { log: next, added } = addItems(base, sheetDay, entries);
    if (added.length === 0) return false;
    freshIds = new Set(added.map((item) => item.i));
    const what = added.length === 1
      ? `${getFood(next, added[0].f).n}, ${formatAmount(getFood(next, added[0].f), added[0].a)}, added`
      : `${added.length} foods added`;
    change(sheetDay, next, `${what}.`);
    ui.mealList.scrollTop = ui.mealList.scrollHeight;
    return true;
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
    if (hasNumber) {
      el.classList.add('has-number');
      el.append(document.createElement('b'));
    }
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
    for (const el of [ui.top, ui.actions]) el.classList.toggle('has-food', items.length > 0);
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
    else if (view === 'time') groupByTime(items).forEach((g, n) => parts.push(...group(`t${n}`, g.start === null ? g.name : `${formatClock(g.start)}, ${g.name}`, g.items, g.kcal)));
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
    ui.list.replaceChildren(...parts);
    keepPicking(ui.list);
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
  let viewMenuOpen = false;
  function syncViewMenu() {
    ui.viewLabel.textContent = VIEWS[view];
    for (const opt of ui.viewMenu.querySelectorAll('.food-view-option')) {
      opt.setAttribute('aria-selected', String(opt.dataset.view === view));
    }
  }
  function setViewMenuOpen(open) {
    if (viewMenuOpen === open) return;
    viewMenuOpen = open;
    ui.viewBtn.setAttribute('aria-expanded', String(open));
    ui.viewMenu.classList.toggle('is-open', open);
    ui.viewMenu.setAttribute('aria-hidden', String(!open));
    ui.viewMenu.inert = !open;
  }
  syncViewMenu();
  ui.viewBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setViewMenuOpen(!viewMenuOpen);
  });
  ui.viewMenu.addEventListener('click', (e) => {
    const opt = e.target.closest('.food-view-option');
    if (!opt || !Object.hasOwn(VIEWS, opt.dataset.view ?? '')) return;
    const next = opt.dataset.view;
    setViewMenuOpen(false);
    if (next === view) return;
    view = next;
    syncViewMenu();
    app.write(VIEW_KEY, view);
    ui.stage.scrollTo({ top: cardTop() });
    glide(renderCard);
  });
  document.addEventListener('pointerdown', (e) => {
    if (viewMenuOpen && !ui.viewWrap.contains(e.target)) setViewMenuOpen(false);
  }, { capture: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && viewMenuOpen) {
      e.stopPropagation();
      setViewMenuOpen(false);
      ui.viewBtn.focus();
    }
  });
  ui.stage.addEventListener('scroll', () => {
    if (viewMenuOpen) setViewMenuOpen(false);
  }, { passive: true });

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
    // A logged food being changed can also be moved, deleted or slid to another amount from its row
    if (pending?.item && !items.some((item) => item.i === pending.item.i && item.a === pending.item.a)) closeSet();
    if (items.length === 0) {
      ui.mealList.replaceChildren();
    } else {
      ui.mealList.replaceChildren(...items.map((item) => buildRow(sheetDay, item)));
    }
    ui.mealHead.classList.toggle('has-food', items.length > 0);
    ui.mealSum.textContent = `${formatCalories(sumItems(items).kcal)} kcal`;
    keepPicking(ui.mealList);
    renderOptions();
  }

  /* The foods to add: the ones you log most, or the results of a search. What each row holds:
     { id, a the amount it would log, part its place in a typed line }, { text } for a food of the
     line that wasn't found, or { make: name } for a new food. */
  let shownOptions = [];
  let usualIds = []; // the foods logged most, in an order that stays while the screen shows one meal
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
      if (isOpen() && ui.search.value.trim() && optionTouch?.state !== 'slide') renderOptions();
    });
  }

  // Foods logged for the first time join at the end, so nothing moves under a finger
  function refreshUsual() {
    const now = usualFoods(log, sheetMeal);
    const kept = usualIds.filter((id) => now.includes(id));
    usualIds = [...kept, ...now.filter((id) => !kept.includes(id))];
  }

  // In a line such as "3 eggs 28 oil 55 rice" each food is found by its own words and takes its own
  // amount; with one amount, every result takes it.
  function readOptions(query, last) {
    const usual = (id) => ({ id, a: usualAmount(id, last) });
    typedParts = parseTyped(query);
    typed = [];
    if (query === '') {
      refreshUsual();
      return usualIds.map(usual);
    }
    if (/^\d{8,14}$/.test(query)) {
      const mine = ownPacket(query);
      if (mine) return [usual(mine)];
      const packet = findPacket(tables, query);
      return packet ? [usual(rememberFood(packet.id, packet.food))] : [{ make: query, code: query.replace(/^0+/, '') }];
    }
    if (typedParts.length === 0) return [...findFoods(log, tables, query, MAX_RESULTS - 1).map(usual), { make: query }];
    const withAmount = (id, part) => ({ id, a: typedAmount(getFood(log, id), part) });
    if (typedParts.length === 1) {
      const [part] = typedParts;
      // The number may be part of a name, as in 5 Star or 7up: then those foods come first
      const named = findFoods(log, tables, query, MAX_RESULTS).filter((id) => hasPhrase(getFood(log, id).n, query)).slice(0, 2);
      const foods = findFoods(log, tables, part.text, MAX_RESULTS - 1).filter((id) => !named.includes(id));
      if (named.length === 0 && foods.length > 0) typed = [withAmount(foods[0], part)];
      return [...named.map(usual), ...foods.slice(0, MAX_RESULTS - 1 - named.length).map((id) => withAmount(id, part)), { make: part.text }];
    }
    const options = typedParts.map((part, n) => {
      const [id] = findFoods(log, tables, part.text, 1);
      return id ? { ...withAmount(id, part), part: n } : { text: part.text };
    });
    typed = options.filter((option) => option.id);
    return options;
  }

  // The food of yours with this barcode. Leading zeros differ between readers, so they don't count.
  function ownPacket(code) {
    const id = code.replace(/^0+/, '');
    return Object.keys(log.foods).find((f) => log.foods[f].c?.replace(/^0+/, '') === id) ?? null;
  }

  // Why a search may have found less than there is
  const TABLES_TEXT = { opening: 'Opening the food tables.', missing: 'The large food tables need the internet once.' };

  const button = (className, part, ...children) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.dataset.part = part;
    el.append(...children);
    return el;
  };

  // Tapping the food shows its nutrition details, and the plus logs the amount it shows at once
  function buildOption(shown) {
    const row = document.createElement('div');
    row.className = 'food-option';
    if (shown.make) {
      row.classList.add('is-new');
      row.append(button('food-option-main', 'New Food Row', span('food-name', 'New food'), span('food-option-amount', `“${shown.make}”`)));
      return row;
    }
    if (!shown.id) {
      row.classList.add('is-missing');
      row.append(span('food-name', shown.text), span('food-option-amount', 'Not found'));
      return row;
    }
    const food = getFood(log, shown.id);
    const amount = formatAmount(food, shown.a);
    const kcal = foodKcal(food, shown.a);
    const main = button('food-option-main', 'Food To Add', span('food-name', food.n), setBalance(buildBalance(), food.k * shown.a, food.p * shown.a), span('food-option-amount', amount), span('food-kcal', formatCalories(kcal)));
    main.setAttribute('aria-label', `${food.n}, ${amount}, ${kcal} kcal`);
    const plus = button('food-plus-btn', 'Add At Once Button');
    plus.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>';
    plus.setAttribute('aria-label', `Add ${food.n}, ${amount}`);
    row.append(main, plus);
    return row;
  }

  let shownQuery = null;

  function renderOptions() {
    const query = ui.search.value.trim();
    shownOptions = readOptions(query, lastAmounts(log));
    const parts = shownOptions.map(buildOption);
    const isFound = shownOptions.some((shown) => !shown.make);
    const text = query === '' && !isFound ? 'Search to add your first food.' : !isFound && TABLES_TEXT[tablesState];
    ui.options.classList.toggle('is-empty', parts.length === 0);
    if (text) {
      const none = document.createElement('p');
      none.className = 'food-empty';
      none.textContent = text;
      parts.unshift(none);
    }
    ui.options.replaceChildren(...parts);
    if (query !== shownQuery) ui.options.scrollTop = 0;
    shownQuery = query;
    renderBar();
  }

  // The button beside the search line: what it says is what it does
  function barAction() {
    if (pending) {
      if (pending.mode === 'details' && pending.item) return { name: 'Done', run: closeSet };
      if (pending.mode === 'details') return { name: 'Add', run: keepPending };
      return { name: pending.item ? 'Save' : 'Add', run: keepPending };
    }
    if (typed.length > 0) return { name: typed.length === 1 ? 'Add' : `Add ${typed.length}`, run: addTyped };
    if (isSearching()) return { name: 'Cancel', run: endSearch, isQuiet: true };
    return { name: 'Done', run: app.closeSheets };
  }

  function renderBar() {
    const isMoving = isSearching() !== ui.sheet.classList.contains('is-searching') && isOpen();
    const from = isMoving ? ui.bar.getBoundingClientRect().top : 0;
    ui.sheet.classList.toggle('is-searching', isSearching());
    ui.sheet.classList.toggle('has-query', ui.search.value !== '');
    ui.sheet.classList.toggle('is-setting', pending !== null);
    ui.sheet.classList.toggle('is-details', pending?.mode === 'details');
    ui.setDelete.hidden = !pending?.item;
    ui.setCancel.hidden = Boolean(pending?.item && pending.mode === 'details');
    for (const row of ui.mealList.querySelectorAll('.food-row')) row.classList.toggle('is-set', row.dataset.id === pending?.item?.i);
    const { name, isQuiet = false } = barAction();
    ui.doneBtn.textContent = name;
    ui.doneBtn.classList.toggle('is-quiet', isQuiet);
    placeToast();
    if (isMoving && !app.reduceMotion()) {
      ui.bar.getAnimations?.().forEach((a) => a.cancel());
      moveBar(from - ui.bar.getBoundingClientRect().top);
    }
  }

  // The search line glides between its two places, by the thumb and under the meals, and the foods fade in
  function moveBar(dy) {
    ui.bar.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE });
    if (!pending) ui.options.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  }

  // The undo bar stands just above the foods to tap, or while searching just above the keyboard, and on
  // the main screen above Add food
  function placeToast() {
    const inSheet = () => (isSearching() ? searchLift - 26 : ui.lower.offsetHeight - 86 + searchLift);
    const raise = isOpen() ? inSheet() : app.activeSheet() ? 0 : 58;
    document.documentElement.style.setProperty('--toast-raise', `${Math.max(0, Math.round(raise))}px`);
  }

  function showDay(day) {
    sheetDay = day;
    ui.search.value = '';
    usualIds = [];
    renderSheet();
    ui.mealList.scrollTop = ui.mealList.scrollHeight;
  }

  // The screen opens on the meal of the hour, or for a past day on its first empty meal. After that
  // the meal only changes by its tabs, so it stays while the arrows change the day.
  function open() {
    stopPicking();
    closeSet();
    closeSub();
    const day = app.activeDay();
    sheetMeal = startingMeal(itemsOn(day), day === app.todayKey() ? nowMinutes() : null);
    showDay(day);
    app.openSheet('food');
    placeToast();
    ui.options.scrollTop = 0;
    // A second tap meant for Add food must not land on what slides under the finger
    app.swallowClicks(OPEN_MS);
    // After the sheet has slid up
    setTimeout(openTables, 500);
  }

  function moveDay(step) {
    const day = addDays(sheetDay, step);
    if (day > app.todayKey()) return;
    showDay(day);
  }

  // Above the food the finger is on, or below one too near the top. It stays there, whatever the finger
  // does. With the keyboard up, iOS may have moved the page up under the screen's top edge (offsetTop),
  // and the readout must not go with it.
  function placeReadout(anchor) {
    const box = anchor.getBoundingClientRect();
    const height = ui.slide.offsetHeight;
    const view = window.visualViewport;
    const seenFrom = Math.max((view?.offsetTop ?? 0) + 8, ui.stage.getBoundingClientRect().top - 40);
    const seenTo = (view ? view.offsetTop + view.height : window.innerHeight) - 8;
    const isBelow = box.top - height < seenFrom && box.bottom + HAND_PX + height <= seenTo;
    const top = isBelow ? box.bottom + HAND_PX : Math.max(seenFrom, box.top - height - READOUT_GAP);
    Object.assign(ui.slide.style, { top: `${top}px`, left: `${box.left}px`, width: `${box.width}px` });
    ui.slide.classList.add('is-shown');
  }

  /* The number and ruler shown while a finger that is at x0, y0 sets an amount: the ruler goes with
     the finger, so left is more, as on the weight dial. anchor is what the readout stands above. */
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
    ui.slide.classList.remove('is-out');
    ui.slideName.textContent = food.n;
    show(from, 0);
    placeReadout(anchor);
    const slide = {
      amount: from,
      isOut: false, // the finger went up or down, where letting go changes nothing
      // Returns whether the amount changed, which is when the phone ticks
      move(x, y) {
        const isOut = isAway(x - x0, y - y0);
        if (isOut !== slide.isOut) {
          slide.isOut = isOut;
          showOut(isOut);
          if (!isOut) show(slide.amount, last);
        }
        if (isOut) return false;
        const { amount, travel } = slideAmount(from, x - x0, food.s, stops);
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
    if (isOut) ui.slideLine.textContent = 'Let go to cancel.';
  }

  /* The food being added, or a logged one being changed: its amount on a dial, always at the same place
     above the search line. The yellow button keeps it, and Cancel goes back to the foods as they were. */
  let pending = null; // the option it came from, or { id, a, item } for a logged food
  let optionsAt = 0; // how far the foods were scrolled
  const setAmount = mountAmount('set', keepPending);

  function renderDetails(container, id, amount) {
    const food = getFood(log, id);
    const info = describeFood(id, food, amount);
    const hero = document.createElement('div');
    hero.className = 'food-details-hero';
    const summary = document.createElement('p');
    summary.className = 'food-details-summary';
    summary.textContent = `${info.amountText}, ${formatCalories(info.kcal)} kcal, ${info.protein} g protein`;
    hero.append(summary, setBalance(buildBalance(true), food.k * 100, food.p * 100));

    const rows = document.createElement('div');
    rows.className = 'food-details-rows';
    const addRow = (label, value) => {
      const row = document.createElement('div');
      row.className = 'food-detail-row';
      row.append(span('food-detail-label', label), span('food-detail-value', value));
      rows.append(row);
    };
    addRow(info.perLabel, `${formatCalories(info.perKcal)} kcal, ${info.perProtein} g protein`);
    if (info.density !== null) addRow('Protein per 100 kcal', `${info.density} g`);
    if (info.portion) addRow('Portion', info.portion);
    if (info.barcode) addRow('Barcode', info.barcode);
    container.replaceChildren(hero, rows);
  }

  function openSet(shown) {
    if (!pending) optionsAt = ui.options.scrollTop;
    const mode = shown.mode || 'details';
    pending = { ...shown, mode };
    stopPicking();
    app.hideToast();
    if (shown.item && ui.search.value !== '') {
      ui.search.value = '';
      optionsAt = 0;
      renderOptions();
    }
    ui.setName.textContent = getFood(log, shown.id).n;
    if (mode === 'details') renderDetails(ui.setDetails, shown.id, shown.a);
    else setAmount.open(shown.id, shown.a);
    ui.search.blur();
    renderBar();
    if (!app.reduceMotion()) ui.set.animate?.([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
  }

  function closeSet() {
    if (!pending) return;
    pending = null;
    if (ui.set.contains(document.activeElement)) document.activeElement.blur();
    renderBar();
    ui.options.scrollTop = optionsAt;
  }

  function keepPending() {
    const shown = pending;
    if (shown.mode === 'details' && !shown.item) {
      pending = null;
      if (ui.set.contains(document.activeElement)) document.activeElement.blur();
      if (!addOptions([{ ...shown, a: shown.a }])) {
        pending = shown;
        return;
      }
      ui.options.scrollTop = optionsAt;
      return;
    }
    const a = setAmount.take();
    if (a === null) {
      app.shake(setAmount.input);
      return;
    }
    if (shown.item) {
      closeSet();
      saveItem(sheetDay, shown.item, { a });
      return;
    }
    pending = null;
    if (ui.set.contains(document.activeElement)) document.activeElement.blur();
    if (!addOptions([{ ...shown, a }])) {
      pending = shown;
      return;
    }
    ui.options.scrollTop = optionsAt;
  }

  ui.setCancel.addEventListener('click', closeSet);
  ui.setDelete.addEventListener('click', () => {
    const { item } = pending;
    closeSet();
    deleteItems(sheetDay, [item]);
  });

  function takeOption(shown, isAtOnce) {
    if (shown.make) openLabel(shown.code ? '' : shown.make, shown.code);
    else if (isAtOnce) addOptions([shown]);
    else openSet({ ...shown, mode: 'details' });
  }

  ui.options.addEventListener('click', (e) => {
    const pressed = e.target.closest('button');
    const row = pressed?.closest('.food-option');
    if (row) takeOption(shownOptions[[...ui.options.querySelectorAll('.food-option')].indexOf(row)], pressed.matches('.food-plus-btn'));
  });

  // Hold a food in the list or search results and slide sideways to set its amount before logging
  let optionTouch = null; // { id, row, shown, x, y, now, state: 'wait' | 'slide', timer, slide }
  const optionAt = (row) => shownOptions[[...ui.options.querySelectorAll('.food-option')].indexOf(row)];

  function beginOptionSlide() {
    if (!optionTouch || !optionTouch.row.isConnected) {
      optionTouch = null;
      return;
    }
    clearTimeout(optionTouch.timer);
    optionTouch.state = 'slide';
    optionTouch.row.setPointerCapture?.(optionTouch.id);
    app.clearPress();
    optionTouch.slide = openSlide(optionTouch.shown.id, optionTouch.shown.a, optionTouch.row, optionTouch.now.x, optionTouch.now.y);
  }

  function endOptionSlide(cancelled) {
    if (!optionTouch) return;
    clearTimeout(optionTouch.timer);
    const t = optionTouch;
    optionTouch = null;
    if (t.state !== 'slide') return;
    t.slide.close();
    app.swallowClicks(60);
    if (!cancelled && !t.slide.isOut) addOptions([{ ...t.shown, a: t.slide.amount }]);
    else renderOptions();
  }

  ui.options.addEventListener('pointerdown', (e) => {
    if (optionTouch || !e.isPrimary || e.button !== 0) return;
    const main = e.target.closest('.food-option-main');
    const row = main?.closest('.food-option');
    const shown = row && optionAt(row);
    if (!shown?.id) return;
    optionTouch = { id: e.pointerId, row, shown, x: e.clientX, y: e.clientY, now: { x: e.clientX, y: e.clientY }, state: 'wait', timer: 0, slide: null };
    optionTouch.timer = setTimeout(beginOptionSlide, OPTION_HOLD_MS);
  });
  ui.options.addEventListener('touchmove', (e) => {
    if (optionTouch?.state === 'slide' && e.cancelable) e.preventDefault();
  }, { passive: false });
  ui.options.addEventListener('pointermove', (e) => {
    if (!optionTouch || e.pointerId !== optionTouch.id) return;
    optionTouch.now = { x: e.clientX, y: e.clientY };
    if (optionTouch.state === 'wait') {
      if (Math.hypot(e.clientX - optionTouch.x, e.clientY - optionTouch.y) >= OPTION_START_PX) {
        clearTimeout(optionTouch.timer);
        optionTouch = null;
      }
      return;
    }
    if (optionTouch.state === 'slide' && optionTouch.slide.move(e.clientX, e.clientY)) {
      const food = getFood(log, optionTouch.shown.id);
      optionTouch.row.querySelector('.food-option-amount').textContent = formatAmount(food, optionTouch.slide.amount);
      optionTouch.row.querySelector('.food-kcal').textContent = formatCalories(foodKcal(food, optionTouch.slide.amount));
    }
  });
  ui.options.addEventListener('pointerup', (e) => {
    if (e.pointerId === optionTouch?.id) endOptionSlide(false);
  });
  ui.options.addEventListener('pointercancel', (e) => {
    if (e.pointerId === optionTouch?.id) endOptionSlide(true);
  });
  ui.options.addEventListener('contextmenu', (e) => {
    if (optionTouch) e.preventDefault();
  });

  // Logs some of the foods shown, unless they can't be saved. The rest of a typed line stays to be picked.
  function addOptions(options) {
    const parts = options.map((option) => option.part);
    const query = ui.search.value;
    ui.search.value = typedParts.length > 1 ? typedParts.filter((_, n) => !parts.includes(n)).map((part) => part.raw).join(' ') : '';
    const isLogged = logFoods(options.map(({ id, a }) => ({ f: id, a })));
    if (!isLogged) ui.search.value = query;
    return isLogged;
  }

  function addTyped() {
    if (addOptions(typed)) endSearch();
  }

  /* Search. Its line stands under the meals with the foods found below it, out of the keyboard's way.
     It lasts while the line has the keyboard or any words in it, so putting the keyboard away leaves
     the results to look through. A tap on them keeps the keyboard up for the next word, and scrolling
     them puts it away. */
  let searchLift = 0;
  const hasKeyboard = () => document.activeElement === ui.search;
  const isSearching = () => !pending && (hasKeyboard() || ui.search.value.trim() !== '');

  function endSearch() {
    ui.search.value = '';
    ui.search.blur();
    renderOptions();
  }

  ui.sheet.addEventListener('mousedown', (e) => {
    if (hasKeyboard() && e.target.closest('.food-lower, .seg-btn') && !e.target.closest('input')) e.preventDefault();
  });
  ui.sheet.addEventListener('pointerdown', (e) => {
    if (hasKeyboard() && !e.target.closest('.food-lower, .seg-btn')) ui.search.blur();
  });
  ui.doneBtn.addEventListener('click', () => barAction().run());
  ui.search.addEventListener('focus', () => {
    closeSet();
    stopPicking();
    renderBar();
  });
  ui.search.addEventListener('blur', renderBar);
  ui.clear.addEventListener('click', () => {
    ui.search.value = '';
    ui.search.focus({ preventScroll: true });
    renderOptions();
  });
  let isTouching = false;
  for (const type of ['touchstart', 'touchend', 'touchcancel']) {
    ui.options.addEventListener(type, () => { isTouching = type === 'touchstart'; }, { passive: true });
  }
  ui.options.addEventListener('scroll', () => {
    if (isTouching && hasKeyboard() && ui.search.value.trim()) ui.search.blur();
  }, { passive: true });
  ui.search.addEventListener('input', () => {
    app.hideToast();
    renderOptions();
  });
  ui.search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (typed.length > 0) addTyped();
    else ui.search.blur();
  });

  // How far the keyboard covers the screen, and how far iOS moved the page up under the screen's top edge
  // to show the line being typed in. The search and a typed amount make room for both.
  function setLift(px, top, isOpen = px > 0 || top > 0) {
    ui.sheet.style.setProperty('--view-top', `${top}px`);
    const wasOpen = ui.sheet.classList.contains('has-lift');
    if (px === searchLift && isOpen === wasOpen) return;
    searchLift = px;
    ui.sheet.style.setProperty('--search-lift', `${px}px`);
    ui.sheet.classList.toggle('has-lift', isOpen);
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
    if (sheet.contains(document.activeElement)) document.activeElement.blur();
    app.swallowClicks();
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.inert = true;
    ui.overBackdrop.classList.remove('is-open');
    ui.overBackdrop.setAttribute('aria-hidden', 'true');
    app.settle();
  }

  /* Inline subviews inside Add food (Barcode scan and New food), avoiding nested modals */
  let subview = null; // 'scan' | 'label' | null

  function openSub(kind) {
    if (subview === 'scan' && kind !== 'scan') endScan();
    subview = kind;
    stopPicking();
    app.hideToast();
    ui.search.blur();
    ui.sheet.classList.toggle('is-scanning', kind === 'scan');
    ui.sheet.classList.toggle('is-labeling', kind === 'label');
    ui.scanView.hidden = kind !== 'scan';
    ui.labelView.hidden = kind !== 'label';
  }

  function closeSub() {
    if (!subview) return;
    const active = subview === 'scan' ? ui.scanView : ui.labelView;
    if (subview === 'scan') endScan();
    if (active.contains(document.activeElement)) document.activeElement.blur();
    subview = null;
    ui.sheet.classList.remove('is-scanning', 'is-labeling');
    ui.scanView.hidden = true;
    ui.labelView.hidden = true;
    placeToast();
    app.settle();
  }

  // A number typed by hand, or null if it isn't one between min and max
  function readNumber(input, min, max) {
    const text = input.value.trim().replace(',', '.');
    const value = Math.round(Number(text) * 100) / 100;
    return text !== '' && Number.isFinite(value) && value >= min && value <= max ? value : null;
  }

  /* An amount to set: a number to type, what it comes to, and the dial under it. save is what the
     keyboard's Done does. */
  function mountAmount(name, save) {
    const [input, unit, line, host] = ['input', 'unit', 'line', 'dial'].map((part) => $(`${name}-${part}`));
    const balance = buildBalance(true);
    line.after(balance);
    let food = null;
    const read = () => readNumber(input, 0.01, MAX_AMOUNT);

    function render() {
      const amount = read() ?? 0;
      const counted = countedAmount(food, amount);
      unit.textContent = formatAmount(food, amount).split(' ').slice(1).join(' ');
      line.textContent = `${counted ? `${counted}, ` : ''}${formatCalories(foodKcal(food, amount))} kcal, ${foodProtein(food, amount)} g protein`;
    }

    function write(amount) {
      input.value = String(amount);
      app.fitInput(input);
      render();
    }

    const dial = createDial(host, { attachDrag: app.attachDrag, changed: write, text: (amount) => formatAmount(food, amount) });
    input.addEventListener('input', () => {
      const amount = read();
      if (amount !== null) dial.set(amount);
      render();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save();
    });
    return {
      input,
      isHeld: dial.isHeld,
      open(id, amount) {
        food = getFood(log, id);
        dial.open(food, amount, pastAmounts(log, id));
        write(amount);
        setBalance(balance, food.k * 100, food.p * 100);
      },
      // Null if what was typed is no amount
      take() {
        dial.settle();
        return read();
      },
    };
  }

  /* One logged food, opened from the food card: its amount and meal */
  let editing = null; // { day, item, meal }
  const amountSheet = mountAmount('amount', saveAmount);

  function openAmount(day, itemId) {
    const item = itemsOn(day).find((entry) => entry.i === itemId);
    if (!item) return;
    if (isOpen()) {
      openSet({ id: item.f, a: item.a, item, mode: 'dial' });
      return;
    }
    editing = { day, item, meal: item.m };
    ui.amountTitle.textContent = getFood(log, item.f).n;
    setMealTabs(ui.amountMeals, item.m);
    amountSheet.open(item.f, item.a);
    openOver(ui.amountSheet);
  }

  function saveAmount() {
    const { day, item, meal } = editing;
    const amount = amountSheet.take();
    if (amount === null) {
      app.shake(amountSheet.input);
      return;
    }
    closeOver();
    saveItem(day, item, { a: amount, m: meal });
  }

  /* One logged food's nutrition details, opened by tapping its name */
  let inspecting = null; // { day, item }

  function openDetails(day, itemId) {
    const item = itemsOn(day).find((entry) => entry.i === itemId);
    if (!item) return;
    if (isOpen()) {
      openSet({ id: item.f, a: item.a, item, mode: 'details' });
      return;
    }
    inspecting = { day, item };
    ui.infoTitle.textContent = getFood(log, item.f).n;
    renderDetails(ui.infoDetails, item.f, item.a);
    openOver(ui.infoSheet);
  }

  ui.infoDone.addEventListener('click', closeOver);
  ui.infoDelete.addEventListener('click', () => {
    if (!inspecting) return;
    const { day, item } = inspecting;
    closeOver();
    deleteItems(day, [item]);
  });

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
    ui.scanLine.textContent = '';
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
    openSub('scan');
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
    if (found) {
      closeSub();
      openSet({ id: found, a: usualAmount(found), mode: 'details' });
    } else {
      openLabel('', id);
    }
  }

  ui.scanBtn.addEventListener('click', openScan);
  ui.scanCancel.addEventListener('click', closeSub);
  ui.scanPhotoBtn.addEventListener('click', () => {
    endScan();
    ui.scanPhoto.click();
  });
  ui.scanPhoto.addEventListener('cancel', () => {
    if (subview === 'scan') beginScan();
  });
  ui.scanPhoto.addEventListener('change', async () => {
    const [file] = ui.scanPhoto.files;
    ui.scanPhoto.value = '';
    if (!file || subview !== 'scan') return;
    const mine = { stop: null };
    scan = mine;
    ui.scanLine.textContent = 'Reading the photo.';
    const { readPhoto } = await scanner();
    const code = await readPhoto(file).catch(() => null);
    if (scan !== mine) return;
    if (code) resolveCode(code, mine);
    else {
      await beginScan();
      if (subview === 'scan') ui.scanLine.textContent = 'No barcode was found in that photo. Try again closer, with the bars sharp.';
    }
  });
  // The camera never runs behind the app
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && scan?.stop) closeSub();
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
    openSub('label');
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
    ui.labelLine.textContent = why ?? (food ? `${formatAmount(food, amount)}: ${formatCalories(foodKcal(food, amount))} kcal, ${foodProtein(food, amount)} g protein` : '');
    ui.labelAmount.placeholder = String(LABEL_UNITS[labelUnit].per);
  }

  function saveLabel() {
    const { food, amount, wrong } = readLabel();
    if (wrong) {
      app.shake(wrong);
      return;
    }
    const id = labelId();
    const query = ui.search.value;
    ui.search.value = '';
    ui.search.blur();
    closeSub();
    if (!logFoods([{ f: id, a: amount, food }])) {
      ui.search.value = query;
      renderOptions();
    }
  }

  ui.labelUnits.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab) return;
    setLabelUnit(Number(tab.dataset.per));
    renderLabel();
  });
  ui.labelCancel.addEventListener('click', closeSub);
  ui.labelName.addEventListener('change', recallLabel);
  ui.labelView.addEventListener('input', renderLabel);
  ui.labelView.addEventListener('change', renderLabel);
  ui.labelView.addEventListener('keydown', (e) => {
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

  /* Picking several logged foods. The word Select over a list puts a circle beside each of its foods,
     and a bar in place of what stands under it. It ends with the same word, which reads Cancel
     meanwhile, once the foods are deleted or moved, and when the list shows another day or meal. */
  let picking = null; // { list, host what the bar stands in place of, button the Select that began it, day, place the day and meal it began in, ids: Set of the picked items' }

  const placeOf = (list) => (list === ui.list ? app.activeDay() : `${sheetDay} ${sheetMeal}`);
  const pickedItems = () => itemsOn(picking.day).filter((item) => picking.ids.has(item.i));

  function startPicking(list) {
    const isCard = list === ui.list;
    if (!isCard) {
      closeSet();
      endSearch();
    }
    const [host, button, day] = isCard ? [ui.actions, ui.select, app.activeDay()] : [ui.bar, ui.mealSelect, sheetDay];
    picking = { list, host, button, day, place: placeOf(list), ids: new Set() };
    button.textContent = 'Cancel';
    button.setAttribute('aria-pressed', 'true');
    list.classList.add('is-picking');
    host.classList.add('has-pick-bar');
    ui.pickBar.classList.remove('is-moving');
    host.append(ui.pickBar);
    void ui.pickBar.offsetWidth; // so it comes in from where it was put
    ui.pickBar.classList.add('is-shown');
    drawPicks();
  }

  for (const [button, list] of [[ui.select, ui.list], [ui.mealSelect, ui.mealList]]) {
    button.addEventListener('click', () => {
      if (picking) stopPicking();
      else startPicking(list);
    });
  }

  function stopPicking() {
    if (!picking) return;
    const { list, host, button } = picking;
    picking = null;
    button.textContent = 'Select';
    button.setAttribute('aria-pressed', 'false');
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
    if (placeOf(list) !== picking.place || !list.querySelector('.food-row[data-id]')) stopPicking();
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
    ui.pickText.textContent = n === 0 ? '' : `${n} ${n === 1 ? 'food' : 'foods'}, ${formatCalories(sumItems(items).kcal)} kcal`;
    for (const button of ui.pickMeals.querySelectorAll('[data-meal]')) button.disabled = items.every((item) => item.m === Number(button.dataset.meal));
  }

  ui.pickBar.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || !picking) return;
    const { day, list } = picking;
    const items = pickedItems();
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
    } else if (row.dataset.typed) {
      app.openCalories(row.dataset.typed);
    } else {
      const chip = row.querySelector('.food-amount')?.getBoundingClientRect();
      const onAmount = Boolean(e.target.closest('.food-amount')) || (chip && e.detail !== 0 && e.clientX >= chip.left - 8 && e.clientX <= chip.right + 6);
      if (onAmount) openAmount(row.dataset.day, row.dataset.id);
      else openDetails(row.dataset.day, row.dataset.id);
    }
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
  app.attachSheetDrag(ui.infoSheet, ui.overBackdrop, closeOver);

  ui.addBtn.addEventListener('click', open);
  ui.prevDay.addEventListener('click', () => moveDay(-1));
  ui.nextDay.addEventListener('click', () => moveDay(1));
  ui.meals.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab) return;
    sheetMeal = Number(tab.dataset.meal);
    usualIds = [];
    ui.options.scrollTop = 0;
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
    for (const el of [ui.top, ui.actions]) el.classList.toggle('is-shown', shown);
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

  ui.sheet.addEventListener('transitionend', (e) => {
    if (e.target === ui.sheet && !isOpen()) {
      closeSet();
      closeSub();
    }
  });

  return {
    render,
    renderCard: () => (rowTouches.some((rows) => rows.isActive()) ? undefined : renderCard()),
    closeOver,
    closeSet,
    closeSub,
    stopScan: endScan,
    setLift,
    placeToast,
    isShown,
    overSheet: () => over,
    hasSub: () => subview !== null,
    isPicking: () => picking !== null,
    stopPicking,
    // A finger is setting an amount or holding a food, or may still turn out to
    holdsFinger: () => amountSheet.isHeld() || setAmount.isHeld() || optionTouch?.state === 'slide' || rowTouches.some((rows) => rows.holdsFinger()),
    sheet: ui.sheet,
    getLog: () => log,
    getReceiptData() {
      const day = app.activeDay();
      const items = itemsOn(day);
      const { kcal, protein } = sumItems(items);
      const rest = typedRest(app.persisted.entries[day]?.calories, items);
      const groups = groupByMeal(items).map((g) => ({
        name: g.name,
        kcal: g.kcal,
        items: g.items.map((item) => {
          const food = getFood(log, item.f);
          return { name: food.n, amount: formatAmount(food, item.a), kcal: item.k };
        }),
      }));
      const dateLabel = new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      return {
        day,
        dateLabel,
        groups,
        rest,
        total: kcal + rest,
        target: app.persisted.settings.calorieTarget,
        protein,
        rating: proteinRating(kcal, protein),
        hasFood: items.length > 0 || rest !== 0,
      };
    },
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
    // The line on the Calories tab that says how much of the day is foods, once the number typed is another
    renderCaloriesLine(day, typedKcal, isRefused = false) {
      const items = itemsOn(day);
      const sum = sumItems(items).kcal;
      ui.calLine.hidden = items.length === 0;
      ui.calLine.classList.toggle('is-same', typedKcal === sum);
      ui.calLine.classList.toggle('is-over', isRefused);
      const kcal = formatCalories(sum);
      const already = isRefused ? ' already' : '';
      ui.calLine.textContent = items.length === 1
        ? `The food logged is${already} ${kcal} kcal.`
        : `The ${items.length} foods logged${already} add up to ${kcal} kcal.`;
    },
  };
}
