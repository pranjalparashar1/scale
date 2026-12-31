// The food log on screen: the logbook (the number, where Scale opens, and the day's foods), the Add food screen, and the
// sheet for one logged food. The rules and sums are in food-core.js; app.js hands over what both share.
import {
  MAX_AMOUNT,
  MEALS,
  addItems,
  biggestFirst,
  caloriesAfter,
  changeItem,
  changePart,
  changedItem,
  countedAmount,
  describeFood,
  dropMeal,
  emptyFoodLog,
  foodKcal,
  foodProtein,
  formatAmount,
  formatPart,
  formatPortions,
  getFood,
  groupByMeal,
  groupByTime,
  hasPhrase,
  litParts,
  isAway,
  isMeal,
  lastAmounts,
  ownMeals,
  pairMeals,
  partsTotal,
  plainFractions,
  placeItems,
  parseFoodLog,
  pastAmounts,
  TYPED_FOOD,
  TYPED_IN,
  proteinRating,
  putFood,
  putMeal,
  rememberFood,
  removeItem,
  roundPart,
  partsOf,
  slideAmount, stepOf,
  startingMeal,
  sumItems,
  typedRest,
  usualFoods,
  withPart,
} from './food-core.js';
import { attachDayPicker } from './day-picker.js';
import { createDial } from './food-dial.js';
import { attachRowTouch, createRowSwipe } from './food-rows.js';
import { findFoods, findPacket, loadTables } from './food-table.js';
import { parseTyped, plainCalories, plainNumbers, typedAmount } from './food-typed.js';
import { mountMaker, mountParts } from './own-meals.js';
import { addDays, formatAxisDate, formatCalories, formatClock, formatRelativeDay, getCalorieStatus, upsertEntry, yearIfOld } from './scale-core.js';

export const FOOD_KEY = 'scale.v1.food';
const FOOD_BACKUP_KEY = 'scale.v1.foodBackup';
const FOOD_DAMAGED_KEY = 'scale.v1.foodDamaged';
const VIEW_KEY = 'scale.v1.foodView';
const MEAL_PROTEIN_KEY = 'scale.v1.mealProtein'; // '1' or '0'
const RECEIPT_PROTEIN_KEY = 'scale.v1.receiptProtein'; // '1' or '0'
const READOUT_GAP = 24; // between the amount shown and the food under the finger, for the tip of a thumb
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
    stage: $('log-stage'),
    card: $('food-card'),
    top: $('food-top'),
    dayLine: $('log-day'),
    spokenToday: $('number-heading'), // today's name is only for VoiceOver
    toToday: $('log-today-btn'),
    day: $('food-day'),
    dayBtn: $('food-day-btn'),
    pages: $('log-pages'),
    compare: $('compare'),
    compareBody: $('compare-body'),
    comparePrev: $('compare-prev-btn'),
    compareNext: $('compare-next-btn'),
    compareDone: $('compare-done-btn'),
    total: $('food-total-btn'),
    left: $('food-left'),
    leftWords: document.querySelectorAll('.log-number-word'),
    protein: $('day-protein'),
    proteinValue: $('day-protein-value'),
    steps: $('day-steps'),
    stepsKcal: $('steps-kcal'),
    stepsValue: $('day-steps-value'),
    none: $('food-none'),
    dayMeals: $('day-meals'),
    more: $('food-more'),
    cancel: $('food-cancel-btn'),
    receipt: $('food-receipt-option'),
    title: $('food-title'),
    list: $('food-list'),
    addBtn: $('add-food-btn'),
    actions: $('food-actions'),
    pickBar: $('pick-bar'),
    pickText: $('pick-text'),
    pickMove: $('pick-move-btn'),
    pickDelete: $('pick-delete-btn'),
    pickMeals: $('pick-meals'),
    sheet: $('food-sheet'),
    sheetTitle: $('add-food-title'),
    meals: $('food-meals'),
    mealName: $('food-meal-name'),
    lower: $('food-lower'),
    slide: $('food-slide'),
    slideNumber: $('food-slide-number'),
    slideUnit: $('food-slide-unit'),
    slideLine: $('food-slide-line'),
    slideTicks: $('food-slide-ticks'),
    head: document.querySelector('.add-food-head'),
    tabs: $('food-tabs'),
    options: $('food-options'),
    set: $('food-set'),
    setName: $('set-name'),
    setNameBtn: $('set-name-btn'),
    setAmount: $('set-amount'),
    setEdit: $('set-edit-btn'),
    setTick: $('set-tick-btn'),
    setInside: $('set-inside'),
    setInsideBtn: $('set-inside-btn'),
    setParts: $('set-parts'),
    partPanel: $('part-panel'),
    partAmount: $('part-amount'),
    setCancel: $('set-cancel-btn'),
    bar: $('food-bar'),
    search: $('food-search'),
    clear: $('food-clear-btn'),
    doneBtn: $('food-done-btn'),
    openFood: $('food-open'),
    openName: $('open-name'),
    openNameBtn: $('open-name-btn'),
    openMeal: $('open-meal'),
    openDelete: $('open-delete-btn'),
    openDone: $('open-done-btn'),
    amountSheet: $('amount-sheet'),
    receiptSheet: $('receipt-sheet'),
    receiptRoom: $('receipt-room'),
    receiptProtein: $('receipt-protein'),
    receiptExport: $('receipt-export-btn'),
    overBackdrop: $('over-backdrop'),
    amountTitle: $('amount-title'),
    amountCancel: $('amount-cancel-btn'),
    amountDelete: $('amount-delete-btn'),
    amountMeals: $('amount-meals'),
    amountSave: $('amount-save-btn'),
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
    labelAmountName: $('label-amount-name'),
    labelAmountUnit: $('label-amount-unit'),
    labelLine: $('label-line'),
    labelSave: $('label-save-btn'),
  };

  let log = loadFoodLog(app.keepCopy);
  let sheetDay = app.todayKey(); // the day and meal the Add food screen adds to
  let isSheetForToday = true; // whether that day was today when the screen opened
  let sheetMeal = 0;
  let freshIds = new Set(); // rows to bring in with a movement at the next render
  let serial = 0;

  const newId = () => `${Date.now().toString(36)}${(serial++ % 1296).toString(36)}`;
  const itemsOn = (day) => log.days[day] ?? [];
  const nowMinutes = () => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  };
  // Of a meal of your own always one portion: the half eaten last time says nothing about today
  const usualAmount = (id, last = lastAmounts(log)) => (isMeal(getFood(log, id)) ? getFood(log, id).a : last[id]?.a ?? getFood(log, id).a);
  const isOpen = () => app.activeSheet() === 'food';

  /* Saving. Every change goes through here: the day's calories follow its foods, the typed part
     stays, and one tap on Undo puts both back. */
  let isUnsaved = false; // there was no room for the last change; the next save tries again

  function save() {
    isUnsaved = !app.saveWithFoods(log);
    return !isUnsaved;
  }

  function setDayCalories(day, calories) {
    app.persisted.entries = upsertEntry(app.persisted.entries, day, { calories });
  }

  // message is null for a change that needs no Undo. extra is what the calories typed without a food gain or lose
  function change(day, next, message, dropped, extra = 0) {
    const before = { log, calories: app.persisted.entries[day]?.calories ?? null };
    const foods = caloriesAfter(before.calories, log.days[day], next.days[day]);
    const total = (foods ?? 0) + extra;
    const calories = extra === 0 ? foods : total > 0 || next.days[day]?.length > 0 ? total : null;
    log = next;
    setDayCalories(day, calories);
    const isSaved = save();
    glide(app.renderAll, dropped);
    app.offerUndo(message, () => {
      log = before.log;
      setDayCalories(day, before.calories);
      save();
      glide(app.renderAll);
    }, 2000, { isSaved });
  }

  // Rows and meal names that end up elsewhere after a change glide there from where they were.
  // dropped is the foods let go in mid-air: { ids, top }.
  function glide(update, dropped) {
    // An open food's own row is hidden, and what stands in its place isn't one of these: they only make room
    const parts = () => [...ui.list.querySelectorAll(':is([data-id], [data-typed]):not([hidden]), [data-meal], .food-sum')].map((el) => [el.dataset.id ?? el.dataset.meal ?? ('typed' in el.dataset ? 'typed' : 'sum'), el]);
    glideParts(ui.stage, parts, update, dropped);
  }

  // parts: what may move, as [key, el], asked for before and after the update. stage is what scrolls them.
  function glideParts(stage, parts, update, dropped) {
    if (app.reduceMotion()) {
      update();
      return;
    }
    // The list may scroll by itself when it gets shorter
    const scrolled = stage.scrollTop;
    const before = new Map(parts().map(([key, el]) => [key, el.offsetTop - scrolled]));
    update();
    for (const [key, el] of parts()) {
      // The foods in a dropped meal come along with it
      const [owner] = key.split('/');
      const lead = dropped?.ids.has(owner) ? stage.querySelector(`[data-id="${owner}"]`) : null;
      const dy = lead ? dropped.top - lead.getBoundingClientRect().top : before.has(key) ? before.get(key) + stage.scrollTop - el.offsetTop : 0;
      if (Math.abs(dy) > 1) el.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE });
    }
  }

  function logFoods(foods, day = sheetDay, meal = sheetMeal) {
    if (app.guard('Add food')) return false;
    const t = day === app.todayKey() ? nowMinutes() : null;
    const entries = foods.map(({ f, a }) => ({ f, a, m: meal, t, i: newId() }));
    // A food of your own comes with its values, new or corrected; past days keep the calories they had
    const base = foods.reduce((sum, { f, food }) => (food ? putFood(sum, f, food) : sum), log);
    const { log: next, added } = addItems(base, day, entries);
    if (added.length === 0) return false;
    freshIds = new Set(added.map((item) => item.i));
    const what = added.length === 1
      ? `${getFood(next, added[0].f).n}, ${formatAmount(getFood(next, added[0].f), added[0].a)}, added`
      : `${added.length} foods added`;
    change(day, next, what);
    showLogged(ui.list.querySelector(`[data-id="${added.at(-1).i}"]`));
    return true;
  }

  const span = (className, text) => {
    const el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    return el;
  };

  /* The protein badge, for foods with a protein rating of 1 or more only: an edge, a thick check mark, and
     a thinner bowl at the top of the check mark's long arm, which makes it a P. Its ratios are
     in DESIGN.md */
  const BADGE_EDGE = 'M9.36 0.32Q10.00 -0.32 10.64 0.32L11.93 1.61Q12.18 1.86 12.52 1.77L14.29 1.30Q15.16 1.06 15.39 1.93L15.87 3.70Q15.96 4.04 16.30 4.13L18.07 4.61Q18.94 4.84 18.70 5.71L18.23 7.48Q18.14 7.82 18.39 8.07L19.68 9.36Q20.32 10.00 19.68 10.64L18.39 11.93Q18.14 12.18 18.23 12.52L18.70 14.29Q18.94 15.16 18.07 15.39L16.30 15.87Q15.96 15.96 15.87 16.30L15.39 18.07Q15.16 18.94 14.29 18.70L12.52 18.23Q12.18 18.14 11.93 18.39L10.64 19.68Q10.00 20.32 9.36 19.68L8.07 18.39Q7.82 18.14 7.48 18.23L5.71 18.70Q4.84 18.94 4.61 18.07L4.13 16.30Q4.04 15.96 3.70 15.87L1.93 15.39Q1.06 15.16 1.30 14.29L1.77 12.52Q1.86 12.18 1.61 11.93L0.32 10.64Q-0.32 10.00 0.32 9.36L1.61 8.07Q1.86 7.82 1.77 7.48L1.30 5.71Q1.06 4.84 1.93 4.61L3.70 4.13Q4.04 4.04 4.13 3.70L4.61 1.93Q4.84 1.06 5.71 1.30L7.48 1.77Q7.82 1.86 8.07 1.61Z';
  const BADGE_TICK = 'M4.74 10.75L7.8 13.81L12.13 6.31';
  const BADGE_BOWL = 'M12.13 5.81h0.86a2.25 2.25 0 0 1 0 4.5H9.82';
  const isHighProtein = (kcal, protein) => proteinRating(kcal, protein) >= 1;

  function buildBadge(isShown = false) {
    const el = span('protein-badge', '');
    el.dataset.part = 'Protein Badge';
    el.hidden = !isShown;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'High protein');
    el.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${BADGE_EDGE}" /><path class="protein-badge-tick" d="${BADGE_TICK}" /><path class="protein-badge-bowl" d="${BADGE_BOWL}" /></svg>`;
    return el;
  }

  const daySum = document.createElement('div');
  daySum.className = 'food-sum';
  daySum.dataset.part = 'Day Sum';

  // The part before the comma says it: raw or cooked matters while adding, not once it is eaten. Two foods
  // that would then read the same keep their whole names
  const shortName = (name) => name.split(',')[0];

  function namesOn(items) {
    const full = [...new Set(items.map((item) => getFood(log, item.f).n))];
    return new Map(full.map((name) => [name, full.some((other) => other !== name && shortName(other) === shortName(name)) ? name : shortName(name)]));
  }

  function buildButton(className, part, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.part = part;
    button.setAttribute('aria-label', label);
    return button;
  }

  // The amount of a logged food, and the only part of its row that opens it: its name is kept free (the owner)
  function buildAmount(food, text) {
    const button = buildButton('food-amount', 'Food Row Amount', '');
    writeAmount(button, food, text);
    return button;
  }

  function writeAmount(button, food, text) {
    button.textContent = text;
    button.setAttribute('aria-label', `${food.n}, ${button.textContent}, change the amount`);
  }

  function buildRow(day, item, name) {
    const food = getFood(log, item.f);
    const isRich = isHighProtein(item.k, item.p);
    const row = document.createElement('div');
    row.className = 'food-row';
    row.dataset.part = 'Food Row';
    row.dataset.day = day;
    row.dataset.id = item.i;
    const circle = buildButton('food-pick', 'Food Circle', `Select ${food.n}`);
    circle.disabled = true; // until foods are picked
    row.append(circle, span('food-name', name), ...(item.r ? [buildFold(item, food)] : []), buildBadge(isRich), buildAmount(food, formatAmount(food, item.a)), span('food-kcal', formatCalories(item.k)));
    if (freshIds.has(item.i) && !app.reduceMotion()) {
      row.animate?.([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
    }
    return row;
  }

  /* The foods in a meal of your own are folded away behind an arrow beside its name, until Scale starts again.
     Folded ones aren't in the list at all, so nothing that measures the rows has to know of them. */
  const unfolded = new Set(); // the ids of the meals that show their foods

  function buildFold(item, food) {
    const button = buildButton('food-fold', 'Meal Arrow', `Foods in ${food.n}`);
    button.setAttribute('aria-expanded', String(unfolded.has(item.i)));
    button.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4l4 4 4-4" /></svg>';
    return button;
  }

  function toggleFold(row) {
    const { day, id } = row.dataset;
    const { item } = findLogged(day, id);
    if (!item) return;
    const isShown = !unfolded.delete(id);
    if (isShown) unfolded.add(id);
    row.querySelector('.food-fold').setAttribute('aria-expanded', String(isShown));
    const kids = isShown ? buildKids(day, item) : kidsOf(id);
    glide(() => {
      if (isShown) row.after(...kids);
      else kids.forEach((kid) => kid.remove());
    });
    if (!isShown) return;
    if (!app.reduceMotion()) for (const kid of kids) kid.animate?.([{ opacity: 0, transform: 'translate3d(0, -10px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
    showLogged(kids.at(-1));
  }

  /* The arrows stand in one line, as if every meal's name were in a box as wide as the longest one (the owner). The
     box ends where the narrowest row still has room for the arrow, and a longer name is cut there. */
  const ARROW_ROOM = 28; // px, for the arrow and the room around it

  function alignFolds() {
    const rows = [...ui.list.querySelectorAll('.food-row:has(> .food-fold)')].filter((row) => row.offsetWidth > 0);
    if (rows.length === 0) return;
    for (const row of rows) row.style.removeProperty('--name-box');
    const range = document.createRange();
    const boxes = rows.map((row) => {
      const name = row.querySelector('.food-name');
      const badge = row.querySelector('.protein-badge');
      range.selectNodeContents(name);
      const end = badge.hidden ? row.querySelector('.food-amount').offsetLeft : badge.offsetLeft;
      return { width: Math.ceil(range.getBoundingClientRect().width) + 1, room: end - name.offsetLeft - ARROW_ROOM };
    });
    const box = Math.min(Math.max(...boxes.map(({ width }) => width)), ...boxes.map(({ room }) => room));
    for (const row of rows) row.style.setProperty('--name-box', `${box}px`);
  }

  // The phone was turned
  window.addEventListener('resize', () => {
    if (!opened) alignFolds();
  });

  /* The foods in a meal of your own, set in a little under its row. Each is touched as a row of its own; its id is
     the meal's and its place there. */
  function buildKids(day, item) {
    return item.r.map(([f, a], n) => {
      const food = getFood(log, f);
      const kcal = foodKcal(food, a);
      const isRich = isHighProtein(kcal, foodProtein(food, a));
      const kid = document.createElement('div');
      kid.className = 'food-kid';
      kid.dataset.part = 'Food In Meal Row';
      kid.dataset.day = day;
      kid.dataset.id = `${item.i}/${n}`;
      kid.append(span('food-name', shortName(food.n)), buildBadge(isRich), buildAmount(food, formatPart(food, a)), span('food-kcal', formatCalories(kcal)));
      if (freshIds.has(item.i) && !app.reduceMotion()) {
        kid.animate?.([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
      }
      return kid;
    });
  }

  // A logged food by the id of its row: { item, n } where n is the place of a food in a meal, else null
  function findLogged(day, id) {
    const [itemId, n] = id.split('/');
    const item = itemsOn(day).find((entry) => entry.i === itemId);
    return { item, n: n === undefined ? null : Number(n) };
  }

  // A food in a meal as it is opened or slid: [id, amount]
  function shownPart(item, n) {
    const [f, a] = item.r[n];
    return [f, roundPart(getFood(log, f), a)];
  }

  const kidsOf = (id) => [...ui.list.querySelectorAll('.food-kid')].filter((kid) => kid.dataset.id.startsWith(`${id}/`));
  const blockOf = (row) => [row, ...kidsOf(row.dataset.id)];

  // Shows a logged food with another amount than it is stored with, while a finger or the keyboard sets it
  function showLive(item) {
    const row = ui.list.querySelector(`.food-row[data-id="${item.i}"]`);
    if (!row) return;
    writeAmount(row.querySelector('.food-amount'), getFood(log, item.f), formatAmount(getFood(log, item.f), item.a));
    row.querySelector('.food-kcal').textContent = formatCalories(item.k);
    kidsOf(item.i).forEach((kid, n) => {
      const [f, a] = item.r[n];
      writeAmount(kid.querySelector('.food-amount'), getFood(log, f), formatPart(getFood(log, f), a));
      kid.querySelector('.food-kcal').textContent = formatCalories(foodKcal(getFood(log, f), a));
    });
    if (item.r && !opened) alignFolds(); // a longer amount takes from the room of the names
  }

  const formatSum = (kcal, protein) => `${formatCalories(kcal)} kcal, ${Math.round(protein)} g protein`;

  // Whether the meals' names say their protein as well as their calories: Show protein amounts, in the three-dot menu
  let showsProtein = false;
  try {
    showsProtein = localStorage.getItem(MEAL_PROTEIN_KEY) === '1';
  } catch { /* no storage, so without */ }

  // A meal's name, or a sitting's time, and at the right edge what its foods come to
  function buildMealHead(key, name, items) {
    const head = document.createElement('div');
    head.className = 'food-meal';
    head.dataset.meal = key;
    const sum = span('food-meal-sum', '');
    sum.dataset.part = 'Meal Sum';
    head.append(span('', name), sum);
    head.firstChild.setAttribute('role', 'heading');
    head.firstChild.setAttribute('aria-level', '2');
    renderMealSum(head, items);
    return head;
  }

  function renderMealSum(head, items) {
    const { kcal, protein } = sumItems(items);
    const [name, sum] = head.children;
    const isEmpty = items.length === 0;
    // Alone, the calories need no letter: they stand over the column they add up
    const parts = showsProtein ? [`P: ${Math.round(protein)} g`, `C: ${formatCalories(kcal)} kcal`] : [formatCalories(kcal)];
    sum.classList.toggle('is-alone', !showsProtein);
    sum.replaceChildren(...(isEmpty ? [] : parts.map((text) => span('', text))));
    name.setAttribute('aria-label', isEmpty ? name.textContent : `${name.textContent}, ${showsProtein ? formatSum(kcal, protein) : `${formatCalories(kcal)} kcal`}`);
  }

  /* How far in from its left edge a character's first ink is, in em, for the font of an element. A 1 leaves
     more room there than a 7, which shows at the size of the number. Read from a drawing of it, since
     Safari's engine answers 0 when measureText is asked. */
  const inkEdges = new Map();
  function inkEdge(char, el) {
    const { fontWeight, fontFamily } = getComputedStyle(el);
    const key = `${char} ${fontWeight}`;
    if (!inkEdges.has(key)) {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [100, 300];
      const pen = canvas.getContext('2d', { willReadFrequently: true });
      pen.font = `${fontWeight} 300px ${fontFamily}`;
      pen.fillText(char, 0, 270);
      const { data } = pen.getImageData(0, 0, 100, 300);
      let edge = 100;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 127) edge = Math.min(edge, ((i - 3) / 4) % 100);
      inkEdges.set(key, edge === 100 ? 0 : edge / 300);
    }
    return inkEdges.get(key);
  }

  /* How wide a number is, in em: its digits, and the space between them (--number-spacing). Kerning is left out */
  const digitWidths = new Map();
  let widthPen = null;
  function widthInEm(text, el) {
    const style = getComputedStyle(el);
    let width = (text.length - 1) * parseFloat(style.getPropertyValue('--number-spacing'));
    for (const char of text) {
      if (!digitWidths.has(char)) {
        widthPen ??= document.createElement('canvas').getContext('2d');
        widthPen.font = `${style.fontWeight} 100px ${style.fontFamily}`;
        digitWidths.set(char, widthPen.measureText(char).width / 100);
      }
      width += digitWidths.get(char);
    }
    return width;
  }

  /* The one number: what is left of the day's target, which the day's steps move, or how far over it is. A new number comes up into place */
  let numberDay = null;

  // isLive: a finger is still turning the amount, so the number only follows
  function renderNumber(day, eaten, isLive = false) {
    const target = app.dayTarget(day);
    const left = target - (eaten ?? 0);
    const text = formatCalories(Math.abs(left));
    const word = left < 0 ? 'over' : 'left';
    const isNew = numberDay === day && ui.left.textContent !== text;
    numberDay = day;
    if (ui.left.textContent[0] !== text[0]) {
      ui.left.style.setProperty('--ink-edge', inkEdge(text[0], ui.left).toFixed(4));
      ui.left.style.setProperty('--word-edge', (inkEdge('c', ui.leftWords[1]) * 24).toFixed(2));
    }
    if (ui.left.textContent !== text) ui.total.style.setProperty('--ems', widthInEm(text, ui.left).toFixed(3));
    ui.left.textContent = text;
    for (const el of ui.leftWords) el.textContent = el.classList.contains('in-list') ? word : `calories ${word}`;
    ui.total.classList.toggle('is-over', getCalorieStatus(eaten, target) === 'over');
    ui.total.classList.toggle('is-long', text.length > 5);
    // It changes at once, never animated (the owner)
    const walked = app.dayWalking(day);
    ui.stepsKcal.textContent = walked === 0 ? '' : `${walked < 0 ? '−' : '+'}${formatCalories(Math.abs(walked))} from steps`;
    ui.total.setAttribute('aria-label', `${text} calories ${word}${walked === 0 ? '' : `, ${walked < 0 ? 'minus' : 'plus'} ${Math.abs(walked)} from steps`}`);
    if (isNew && !isLive && !app.reduceMotion()) ui.left.animate?.([{ opacity: 0.2, transform: 'translate3d(0, 0.1em, 0)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
  }

  // For where there is no room for a weekday as well as a year
  function shortDay(day) {
    const year = yearIfOld(day, app.todayKey());
    return year ? formatAxisDate(day) + year : formatRelativeDay(day, app.todayKey());
  }

  function renderSum(kcal, protein) {
    daySum.textContent = formatSum(kcal, protein);
  }

  // Opens Add food on one meal
  function mealPlus(m) {
    const plus = buildButton('meal-plus', 'Meal Plus', `Add to ${MEALS[m].toLowerCase()}`);
    plus.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>';
    plus.addEventListener('click', () => open(m));
    return plus;
  }

  /* Under the number: what each meal has so far, with a plus of its own. The name goes to its foods, or where there are
     none yet to Add food, as the plus does */
  const dayMeals = MEALS.map((name, m) => {
    const row = document.createElement('div');
    row.className = 'day-meal';
    const main = buildButton('day-meal-name', 'Day Meal', name);
    const kcal = document.createElement('b');
    main.append(span('', name), kcal);
    main.addEventListener('click', () => (row.classList.contains('is-empty') ? open(m) : showMeal(m)));
    row.append(main, mealPlus(m));
    ui.dayMeals.append(row);
    return { row, main, kcal, name };
  });

  function renderDayMeals(items) {
    dayMeals.forEach(({ row, main, kcal, name }, m) => {
      const own = items.filter((item) => item.m === m);
      const sum = own.length > 0 ? formatCalories(sumItems(own).kcal) : '';
      row.classList.toggle('is-empty', own.length === 0);
      kcal.textContent = sum;
      main.setAttribute('aria-label', sum ? `${name}, ${sum} kcal, show its foods` : `${name}, nothing yet, add food`);
    });
  }

  // The foods, with that meal in sight
  function showMeal(m) {
    const at = ui.list.querySelector(`[data-meal="m${m}"]`)?.offsetTop ?? 0;
    ui.stage.scrollTop = at > ui.stage.clientHeight / 2 ? at : 0;
    app.showPage('list');
  }

  let mealHeads = []; // the names in the list, each with its foods: { head, items }

  // The logbook: the day the screen is about, meal by meal
  function renderCard() {
    const day = app.activeDay();
    const items = itemsOn(day);
    const { protein } = sumItems(items);
    const today = app.todayKey();
    const { calories: eaten, steps } = app.persisted.entries[day] ?? {};
    ui.title.textContent = formatRelativeDay(day, today);
    ui.dayBtn.textContent = shortDay(day);
    ui.dayBtn.setAttribute('aria-label', `${ui.title.textContent}, choose a day`);
    ui.dayLine.hidden = day === today;
    ui.spokenToday.hidden = day !== today;
    renderNumber(day, ticks.size > 0 && day === sheetDay ? (eaten ?? 0) + tickedKcal() : eaten);
    ui.proteinValue.textContent = `${Math.round(protein)} g`;
    // A day with only typed calories has no protein to tell
    ui.protein.hidden = items.length === 0 && Boolean(eaten);
    ui.steps.hidden = steps === undefined;
    ui.stepsValue.textContent = steps === undefined ? '' : steps.toLocaleString('en-US');
    renderSum(eaten ?? 0, protein);
    renderDayMeals(items);
    ui.none.hidden = view === 'meal' || items.length > 0 || typeof eaten === 'number';
    ui.none.textContent = day === today ? 'Tap the plus to add your first food.' : 'No food logged on this day.';
    ui.receipt.textContent = day === today ? 'View today’s receipt' : 'View this day’s receipt';

    // What was typed beside the foods, so the logbook adds up to the day's total
    const rest = typedRest(app.persisted.entries[day]?.calories, items);
    ui.top.classList.toggle('has-food', items.length > 0);
    const names = namesOn(items);
    const rows = (list) => list.flatMap((item) => [buildRow(day, item, names.get(getFood(log, item.f).n)), ...(item.r && unfolded.has(item.i) ? buildKids(day, item) : [])]);
    mealHeads = [];
    const group = (key, name, list) => {
      const head = buildMealHead(key, name, list);
      mealHeads.push({ head, items: list });
      return [head, ...rows(list)];
    };
    const parts = [];
    if (view === 'big') parts.push(...rows(biggestFirst(items)));
    else if (view === 'time') groupByTime(items).forEach((g, n) => parts.push(...group(`t${n}`, g.start === null ? 'Time not known' : formatClock(g.start), g.items)));
    else {
      // All four, also without food, each with a plus of its own (the owner)
      MEALS.forEach((name, m) => {
        const [head, ...own] = group(`m${m}`, name, items.filter((item) => item.m === m));
        head.append(mealPlus(m));
        parts.push(head, ...own);
      });
    }
    if (rest !== 0) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'food-row is-typed';
      row.dataset.part = 'Typed Calories Row';
      row.dataset.typed = '';
      row.dataset.day = day;
      row.append(span('food-name', TYPED_IN), span('food-kcal', formatCalories(rest)));
      parts.push(row);
    }
    if (items.length > 0) parts.push(daySum);
    ui.list.replaceChildren(...parts);
    alignFolds();
    placeOpened();
    if (opened) openAmount.render(); // the totals follow the amount that is being set, not the stored one
    keepPicking();
    if (compared) drawCompare();
  }

  /* Two days side by side, over the foods: the day in view on the right and an earlier one on the left, meal
     beside meal. Each day's name opens the day picker, and a food opens its card as it does in the list. */
  let compared = null; // the earlier day, while two are shown
  const compareSides = [...ui.compare.querySelectorAll('.compare-side')].map((el) => ({
    el,
    name: el.querySelector('.drop-btn'),
    number: el.querySelector('.compare-number'),
    sum: el.querySelector('.compare-sum'),
  }));

  function buildCompared(day, name, kcal, items, names) {
    const cell = document.createElement('div');
    cell.className = 'compare-cell';
    const head = document.createElement('div');
    head.className = 'compare-row compare-meal';
    head.append(span('food-name', name), span('', kcal === null ? '' : formatCalories(kcal)));
    cell.append(head, ...items.map((item) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'compare-row';
      row.dataset.part = 'Compared Food';
      row.dataset.day = day;
      row.dataset.id = item.i;
      row.append(span('food-name', names.get(getFood(log, item.f).n)), span('', formatCalories(item.k)));
      row.setAttribute('aria-label', `${getFood(log, item.f).n}, ${formatAmount(getFood(log, item.f), item.a)}, ${item.k} kcal`);
      return row;
    }));
    return cell;
  }

  function drawCompare() {
    const day = app.activeDay();
    if (compared >= day) compared = addDays(day, -1);
    const days = [compared, day];
    const items = days.map(itemsOn);
    const totals = days.map((key) => app.persisted.entries[key]?.calories);
    compareSides.forEach(({ name, number, sum }, n) => {
      name.textContent = shortDay(days[n]);
      name.setAttribute('aria-label', `${formatRelativeDay(days[n], app.todayKey())}, choose another day`);
      number.textContent = formatCalories(totals[n] ?? 0);
      // Typed calories say nothing about protein
      const protein = items[n].length > 0 ? `, ${Math.round(sumItems(items[n]).protein)} g protein` : '';
      sum.textContent = typeof totals[n] === 'number' ? `kcal${protein}` : 'Nothing logged';
    });
    ui.compareNext.disabled = addDays(compared, 1) >= day;
    // One set of names, so a food reads the same on both days
    const names = namesOn(items.flat());
    const cells = pairMeals(...items).flatMap(({ name, sides }) => sides.map((group, n) => buildCompared(days[n], name, group?.kcal ?? null, group?.items ?? [], names)));
    const rests = days.map((key, n) => typedRest(totals[n], items[n]));
    if (rests.some(Boolean)) cells.push(...rests.map((rest, n) => buildCompared(days[n], 'Typed in', rest || null, [], names)));
    ui.compareBody.replaceChildren(...cells);
  }

  function slideIn(els, x) {
    if (app.reduceMotion()) return;
    for (const el of els) {
      el.animate?.([{ opacity: 0.25, transform: `translate3d(${x}px, 0, 0)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
  }

  const showsCompared = (isOn) => {
    ui.pages.classList.toggle('is-comparing', isOn);
    ui.compare.inert = !isOn;
    ui.top.inert = isOn;
    ui.stage.inert = isOn;
  };

  function compareWith(day) {
    const x = compared !== null && day > compared ? 18 : -18;
    compared = day;
    drawCompare();
    showsCompared(true);
    slideIn([compareSides[0].number, compareSides[0].sum, ...ui.compareBody.querySelectorAll('.compare-cell:nth-child(odd)')], x);
  }

  function stopComparing() {
    if (!compared) return;
    compared = null;
    showsCompared(false);
  }

  ui.comparePrev.addEventListener('click', () => compareWith(addDays(compared, -1)));
  ui.compareNext.addEventListener('click', () => compareWith(addDays(compared, 1)));
  ui.compareDone.addEventListener('click', stopComparing);
  attachDayPicker($('compare-other'), { app, shown: () => compared, last: () => addDays(app.activeDay(), -1), onPick: compareWith });
  attachDayPicker($('compare-day'), {
    app,
    shown: app.activeDay,
    onPick(day) {
      const x = day < app.activeDay() ? -18 : 18;
      app.showDay(day); // draws both, with the earlier one moved back if it has to
      slideIn([compareSides[1].number, compareSides[1].sum, ...ui.compareBody.querySelectorAll('.compare-cell:nth-child(even)')], x);
    },
  });
  ui.compareBody.addEventListener('click', (e) => {
    const { day, id } = e.target.closest('button')?.dataset ?? {};
    if (id) openOnSheet(day, id);
  });

  /* The day as a receipt on a sheet, with a button that hands it to the phone's share sheet as a picture.
     It is always by meal, whatever the card shows */
  let receiptPicture = null; // the receipt on the sheet as a file, begun as it opens so Export needn't wait: { name, blob (a promise) }

  let showReceipt = null; // draws the sheet's receipt again, with protein or without

  try {
    ui.receiptProtein.checked = localStorage.getItem(RECEIPT_PROTEIN_KEY) !== '0';
  } catch { /* no storage, so with protein */ }

  async function openReceipt() {
    const day = app.activeDay();
    const items = itemsOn(day);
    const { kcal, protein } = sumItems(items);
    const rest = typedRest(app.persisted.entries[day]?.calories, items);
    const date = new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const data = {
      date,
      groups: groupByMeal(items).map((group) => ({
        name: group.name,
        kcal: group.kcal,
        protein: group.items.reduce((sum, item) => sum + item.p, 0),
        items: group.items.map((item) => ({ name: getFood(log, item.f).n, amount: formatAmount(getFood(log, item.f), item.a), kcal: item.k, protein: item.p })),
      })),
      rest,
      total: kcal + rest,
      protein,
    };
    try {
      const { drawReceipt, pictureOf, receiptTotals } = await import('./receipt.js');
      if (over) return; // something else opened while this loaded
      showReceipt = () => {
        data.showProtein = ui.receiptProtein.checked;
        const paper = drawReceipt(data);
        paper.className = 'receipt-paper';
        paper.setAttribute('role', 'img');
        const label = [
          date,
          ...data.groups.map((group) => `${group.name} ${formatCalories(group.kcal)}${data.showProtein ? `, ${Math.round(group.protein)} g protein` : ''}`),
          ...receiptTotals(data).map((line) => line.join(' ')),
        ];
        paper.setAttribute('aria-label', label.join(', '));
        ui.receiptRoom.replaceChildren(paper);
        receiptPicture = { name: `Scale receipt ${day}.png`, blob: pictureOf(data) };
      };
      showReceipt();
      ui.receiptRoom.scrollTop = 0;
      openOver(ui.receiptSheet);
    } catch {
      app.showToast('Couldn’t make the receipt. Try again.', { duration: 4000 });
    }
  }

  let isExporting = false;

  async function exportReceipt() {
    if (isExporting || !receiptPicture) return;
    isExporting = true;
    try {
      const { name, blob } = receiptPicture;
      const picture = await blob;
      if (!picture) throw new Error('No picture');
      await app.shareFile(new File([picture], name, { type: 'image/png' }), 'Your receipt is ready');
    } catch {
      app.showToast('Couldn’t export the receipt. Try again.', { duration: 4000 });
    } finally {
      isExporting = false;
    }
  }

  /* How the card shows the day, remembered on this phone */
  const VIEWS = ['meal', 'time', 'big'];
  let view = 'meal';
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    if (VIEWS.includes(saved)) view = saved;
  } catch { /* no storage, so By meal */ }
  const viewOptions = [...ui.more.querySelectorAll('.drop-option')].filter((option) => VIEWS.includes(option.dataset.value));

  function tickView() {
    for (const option of viewOptions) {
      option.classList.toggle('is-current', option.dataset.value === view);
      option.setAttribute('aria-pressed', String(option.dataset.value === view));
    }
  }
  tickView();

  const proteinOption = ui.more.querySelector('[data-value="protein"]');

  function tickProtein() {
    proteinOption.classList.toggle('is-current', showsProtein);
    proteinOption.setAttribute('aria-pressed', String(showsProtein));
  }
  tickProtein();

  function toggleProtein() {
    showsProtein = !showsProtein;
    app.write(MEAL_PROTEIN_KEY, showsProtein ? '1' : '0');
    tickProtein();
    for (const { head, items } of mealHeads) renderMealSum(head, items);
  }

  function showView(next) {
    if (next === view) return;
    view = next;
    app.write(VIEW_KEY, view);
    tickView();
    ui.stage.scrollTop = 0;
    glide(renderCard);
  }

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
    const year = yearIfOld(sheetDay, today);
    // With a year there is no room for the weekday beside the meals
    ui.sheetTitle.textContent = sheetDay === today ? 'Add food' : year ? `${formatAxisDate(sheetDay)}${year}` : formatRelativeDay(sheetDay, today);
    ui.mealName.textContent = MEALS[sheetMeal];
    setMealTabs(ui.meals, sheetMeal);
    renderOptions();
  }

  /* Foods or My meals: what stands in the list while nothing is searched. A search looks through both. */
  let tab = 'foods';

  function showTab(next) {
    tab = next;
    ui.tabs.dataset.active = tab === 'meals' ? '1' : '0';
    for (const button of ui.tabs.querySelectorAll('.seg-btn')) {
      const on = button.dataset.tab === tab;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-selected', String(on));
    }
    mealIds = [];
  }

  ui.tabs.addEventListener('click', (e) => {
    const next = e.target.closest('.seg-btn')?.dataset.tab;
    if (!next || next === tab) return;
    closeSet();
    showTab(next);
    renderOptions();
    ui.options.scrollTop = 0;
    if (!app.reduceMotion()) ui.options.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  });

  /* Several foods at once: the circle beside a food ticks it with the amount its row shows, and "Add 3" logs them all.
     Nothing is logged before that. The amount can still be set: held and slid, which ticks the food too, or opened. */
  const ticks = new Map(); // each ticked food's id and amount, in the order they were ticked
  const tickedKcal = (but) => [...ticks].reduce((sum, [id, a]) => (id === but ? sum : sum + foodKcal(getFood(log, id), a)), 0);
  const canTick = (shown) => shown.part === undefined; // the foods of a typed line are added together as it is

  // a: its amount, or null to take the tick off. What was searched is found by then, so the line is free for the next
  function setTick(id, a) {
    if (a === null) ticks.delete(id);
    else {
      ticks.set(id, a);
      ui.search.value = '';
    }
    app.hideToast();
    renderOptions();
    showEaten(0, false);
  }

  // The ticked foods and these, which come with an amount of their own, and the card closes
  function addTicked(options = []) {
    const kept = [...ticks];
    const all = [...kept.filter(([id]) => !options.some((option) => option.id === id)), ...options.map(({ id, a }) => [id, a])];
    ticks.clear();
    if (logFoods(all.map(([f, a]) => ({ f, a })))) {
      app.closeSheets();
      return;
    }
    for (const [id, a] of kept) ticks.set(id, a);
    renderOptions();
  }

  const countWith = (options) => new Set([...ticks.keys(), ...options.map(({ id }) => id)]).size;

  // The card was closed over ticked foods, perhaps by mistake
  function dropTicks() {
    if (ticks.size === 0) return;
    keepTick();
    const [day, meal, foods] = [sheetDay, sheetMeal, [...ticks].map(([f, a]) => ({ f, a }))];
    ticks.clear();
    renderCard();
    const what = foods.length === 1 ? getFood(log, foods[0].f).n : `${foods.length} foods`;
    setTimeout(() => app.offerUndo(`${what} not added`, () => logFoods(foods, day, meal), 5000, { action: 'Add' }), 0);
  }

  /* The foods to add: the ones you log most, or the results of a search. What each row holds:
     { id, a the amount it would log, part its place in a typed line, q the words that found it there }, { text } for a food of the
     line that wasn't found, { kcal } for a plain number of calories, { make: name } for a new food, or { isNewMeal }. */
  let shownOptions = [];
  let usualIds = []; // the foods logged most, in an order that stays while the screen shows one meal
  let mealIds = []; // and your own meals, in the same way
  let typedParts = []; // the foods of the typed line, as typed
  let typed = []; // and the ones found, ready to be added together
  let typedKcal = 0; // or the calories, when the line is only a number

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
      if (maker.isOpen()) maker.drawMore();
    });
  }

  // Foods logged for the first time join at the end, so nothing moves under a finger
  function refreshUsual() {
    const now = usualFoods(log, sheetMeal);
    const kept = usualIds.filter((id) => now.includes(id));
    usualIds = [...kept, ...now.filter((id) => !kept.includes(id))];
  }

  // One just made comes first
  function refreshMeals() {
    const now = ownMeals(log);
    const kept = mealIds.filter((id) => now.includes(id));
    mealIds = [...now.filter((id) => !kept.includes(id)), ...kept];
  }

  // In a line such as "3 eggs 28 oil 55 rice" each food is found by its own words and takes its own
  // amount; with one amount, every result takes it.
  function readOptions(query, last) {
    const usual = (id) => ({ id, a: ticks.get(id) ?? usualAmount(id, last) });
    typedParts = parseTyped(query);
    typed = [];
    typedKcal = plainCalories(query);
    if (query === '' && tab === 'meals') {
      refreshMeals();
      return [...mealIds.map(usual), { isNewMeal: true }];
    }
    if (query === '') {
      refreshUsual();
      // One found by a search or on My meals stands on top, so that all that will be added can be seen
      return [...[...ticks.keys()].filter((id) => !usualIds.includes(id)), ...usualIds].map(usual);
    }
    if (/^\d{8,14}$/.test(query)) {
      const mine = ownPacket(query);
      if (mine) return [usual(mine)];
      const packet = findPacket(tables, query);
      return packet ? [usual(rememberFood(packet.id, packet.food))] : [{ make: query, code: query.replace(/^0+/, '') }];
    }
    // Only your own foods have a use beside it: in the large tables a number is mostly a packet's size
    if (typedKcal > 0) return [{ kcal: typedKcal }, ...findFoods(log, null, query, MAX_RESULTS - 1).map(usual)];
    if (typedParts.length === 0) return [...findFoods(log, tables, query, MAX_RESULTS - 1).map(usual), { make: query }];
    const withAmount = (id, part) => ({ id, a: typedAmount(getFood(log, id), part), q: part.text });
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

  // Makes a food with the name that was searched. Under a search here and in the form of a meal
  function newFoodButton(name) {
    const el = button('new-btn', 'New Food Button', 'New food');
    el.setAttribute('aria-label', `New food, “${name}”`);
    return el;
  }

  // Tapping the food opens it, wherever the finger lands on it: nothing is logged before its amount was seen
  function buildOption(shown) {
    const row = document.createElement('div');
    row.className = 'food-option';
    if (shown.make) {
      row.classList.add('is-new');
      row.append(newFoodButton(shown.make));
      return row;
    }
    if (shown.kcal) {
      row.classList.add('is-new');
      row.append(button('food-option-main', 'Plain Calories Row', span('food-name', `Add ${formatCalories(shown.kcal)} kcal`), span('food-option-note', 'Only the number')));
      return row;
    }
    if (shown.isNewMeal) {
      row.classList.add('is-new');
      row.append(button('new-btn', 'New Meal Button', 'New meal'));
      return row;
    }
    if (!shown.id) {
      row.classList.add('is-missing');
      row.append(span('food-name', shown.text), span('food-option-note', 'Not found'));
      return row;
    }
    const food = getFood(log, shown.id);
    const amount = formatAmount(food, shown.a);
    const kcal = foodKcal(food, shown.a);
    const isRich = isHighProtein(food.k * shown.a, food.p * shown.a);
    // A meal of your own only says what a portion comes to. How much of it is set once it is open, unless it was typed
    const hasAmount = !isMeal(food) || Boolean(shown.q);
    const main = button('food-option-main', 'Food To Add', nameOf(food, shown.q ?? ui.search.value), buildBadge(isRich), hasAmount ? span('food-amount', amount) : '', span('food-kcal', formatCalories(kcal)));
    main.setAttribute('aria-label', `${food.n}, ${amount}, ${kcal} kcal${isRich ? ', high protein' : ''}`);
    row.append(main);
    if (canTick(shown)) {
      const isTicked = ticks.has(shown.id);
      const tick = button('tick-btn', 'Food Tick');
      row.classList.toggle('is-ticked', isTicked);
      tick.setAttribute('aria-label', `Tick ${food.n}, ${amount}`);
      tick.setAttribute('aria-pressed', String(isTicked));
      row.append(tick);
    }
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
    placeSet();
    renderBar();
  }

  // The letters typed are lit in the name, the rest of it steps back
  function nameOf(food, query) {
    const el = span('food-name', '');
    const parts = query ? litParts(food.n, query) : [[food.n, false]];
    el.append(...parts.map(([text, isLit]) => {
      if (!isLit) return text;
      const mark = document.createElement('b');
      mark.textContent = text;
      return mark;
    }));
    if (query) el.classList.add(parts.length > 1 || parts[0][1] ? 'is-lit' : 'is-other');
    return el;
  }

  // What the day held when the card opened. Yellow says that something is ready to go, so Done is gray until then,
  // and again once Undo takes it back
  let heldAtOpen = '';
  const dayHolds = () => `${itemsOn(sheetDay).length} ${app.persisted.entries[sheetDay]?.calories ?? 0}`;

  // The button beside the search line: what it says is what it does
  function barAction() {
    if (pending && ticks.size > 0 && canTick(pending)) return { name: `Add ${countWith([pending])}`, run: addWithPending };
    if (pending) return { name: 'Add', run: keepPending };
    if (typedKcal > 0) return { name: 'Add', run: addPlain };
    if (ticks.size > 0 && typed.length > 0 && typed.length === typedParts.length) return { name: `Add ${countWith(typed)}`, run: () => addTicked(typed) };
    if (typed.length > 0) return { name: typed.length === 1 ? 'Add' : `Add ${typed.length}`, run: addTyped };
    if (ticks.size > 0 && ui.search.value.trim() === '') return { name: `Add ${ticks.size}`, run: () => addTicked() };
    if (isSearching()) return { name: 'Cancel', run: endSearch, isQuiet: true };
    return { name: 'Done', run: app.closeSheets, isGray: dayHolds() === heldAtOpen };
  }

  function renderBar() {
    const isMoving = isWide() !== ui.sheet.classList.contains('is-searching') && isOpen();
    const from = isMoving ? ui.bar.getBoundingClientRect().top : 0;
    glideSheet(() => {
      ui.sheet.classList.toggle('is-searching', isWide());
      ui.sheet.classList.toggle('has-query', ui.search.value !== '');
      ui.sheet.classList.toggle('is-setting', pending !== null);
      if (!pending) ui.sheet.classList.remove('is-typing');
    });
    const { name, isQuiet = false, isGray = false } = barAction();
    ui.doneBtn.textContent = name;
    ui.doneBtn.classList.toggle('is-quiet', isQuiet);
    ui.doneBtn.classList.toggle('is-grey', isGray);
    placeToast();
    if (isMoving && !app.reduceMotion()) {
      ui.bar.getAnimations?.().forEach((a) => a.cancel());
      moveBar(from - ui.bar.getBoundingClientRect().top);
    }
  }

  // The card has another height while searching, typing an amount, scanning or reading a label. It glides
  // there: `change` sets the new height at once, and the card moves from where it stood.
  let sheetGlide = null;

  function glideSheet(change) {
    const from = ui.sheet.getBoundingClientRect().top;
    change();
    if (app.reduceMotion() || from >= window.innerHeight) return;
    sheetGlide?.cancel();
    const dy = from - ui.sheet.getBoundingClientRect().top;
    if (Math.abs(dy) > 1) sheetGlide = ui.sheet.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE, composite: 'add' });
  }

  // The search line glides between its two places, by the thumb and under the meals, and the foods fade in
  function moveBar(dy) {
    ui.bar.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE });
    if (!pending) for (const el of [ui.tabs, ui.options]) el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  }

  // The undo bar stands over the card's title, clear of the foods to tap and of Foods and My meals, as the next
  // food may be on the other of the two. While searching it is just above the keyboard.
  // Everywhere else it is above the dock, or above Add food, which is at the same height
  function placeToast() {
    const overTitle = () => window.innerHeight - ui.sheet.offsetTop - ui.head.offsetTop - ui.head.offsetHeight + 4 - parseFloat(getComputedStyle($('toast')).bottom);
    const inSheet = () => {
      if (isWide()) return searchLift - 26;
      return ui.tabs.offsetHeight > 0 ? overTitle() : ui.lower.offsetHeight - 86 + searchLift;
    };
    const raise = isOpen() ? inSheet() : 0;
    document.documentElement.style.setProperty('--toast-raise', `${Math.max(0, Math.round(raise))}px`);
  }

  // The meal of the hour, or for a past day its first empty meal
  function chooseMeal() {
    const minutes = sheetDay === app.todayKey() ? nowMinutes() : null;
    sheetMeal = startingMeal(itemsOn(sheetDay), minutes);
    usualIds = [];
  }

  // The screen opens on that meal, or on the one whose plus was tapped, for the day the logbook or the calendar shows
  function open(meal) {
    stopPicking();
    closeSet();
    closeAllSubs();
    sheetDay = app.activeDay();
    isSheetForToday = sheetDay === app.todayKey();
    heldAtOpen = dayHolds();
    chooseMeal();
    if (meal !== undefined) sheetMeal = meal;
    showTab('foods');
    ui.search.value = '';
    renderSheet();
    app.openSheet('food');
    placeToast();
    ui.options.scrollTop = 0;
    ui.card.classList.add('has-room');
    // A second tap meant for Add food must not land on what slides under the finger
    app.swallowClicks(OPEN_MS);
    // After the sheet has slid up
    setTimeout(openTables, 500);
  }

  // A food just logged is brought into view over the card, so it is seen landing in the day
  function showLogged(row) {
    if (!row || !app.isListShown()) return; // on the number page, the number says it
    const box = row.getBoundingClientRect();
    // The room under the foods is as high as the card at rest
    const over = box.bottom - window.innerHeight + parseFloat(getComputedStyle(ui.list).paddingBottom);
    const under = box.top - 40 - ui.stage.getBoundingClientRect().top;
    if (over > 0 || under < 0) ui.stage.scrollBy({ top: over > 0 ? over : under, behavior: app.reduceMotion() ? 'auto' : 'smooth' });
  }

  // The room under the foods, there for that, goes as the card leaves, and the foods glide back
  function closed() {
    dropTicks();
    const before = ui.stage.scrollTop;
    ui.card.classList.remove('has-room');
    const dy = ui.stage.scrollTop - before;
    if (dy !== 0 && !app.reduceMotion()) ui.list.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE });
  }

  // Clear of the hand, which comes from below. On Add food always at the top of the card, over its title and
  // search line, whichever food is held and wherever the page stands: it is placed in the card alone, since with
  // the keyboard up iOS moves the page under a finger, and numbers read from the screen then disagree. The
  // card makes up for that (setLift), so the two can't come apart. On the logbook it is above the food itself.
  // It stays there, whatever the finger does.
  function placeReadout(anchor) {
    const isInSheet = isOpen();
    const host = isInSheet ? ui.sheet : ui.card.closest('.main-stage');
    if (ui.slide.parentElement !== host) host.append(ui.slide);
    const from = host.getBoundingClientRect();
    const box = anchor.getBoundingClientRect();
    const height = ui.slide.offsetHeight;
    const above = (isInSheet ? ui.options.getBoundingClientRect() : box).top - from.top - height - READOUT_GAP;
    let top = Math.max(0, above); // never behind the clock or the Dynamic Island
    // Without room above, under the hand. A food scrolled half under the logbook's heading keeps it above,
    // where it still ends before the middle of the row
    const under = box.bottom - from.top + HAND_PX;
    if (!isInSheet && top + height > box.top - from.top + box.height / 2 && from.top + under + height <= window.innerHeight - 8) top = under;
    Object.assign(ui.slide.style, { top: `${top}px`, left: `${box.left - from.left}px`, width: `${box.width}px` });
    ui.slide.classList.add('is-shown');
  }

  // How far iOS has moved the page up under the screen's top edge. A finger's y counts from the page's
  // top, so a finger that rests while the page moves seems to move too.
  const pageTop = () => window.visualViewport?.offsetTop ?? 0;

  // What an amount comes to: "2 eggs, 143 kcal" for a food counted in pieces of its own, else the kcal alone
  const amountLine = (food, amount, kcal = foodKcal(food, amount)) => [countedAmount(food, amount), `${formatCalories(kcal)} kcal`].filter(Boolean).join(', ');

  /* The number and ruler shown while a finger that is at x0, y0 sets an amount: the ruler goes with
     the finger, so left is more, as in a day's menu. anchor is what the readout stands above. */
  function openSlide(id, from, anchor, x0, y0) {
    const food = getFood(log, id);
    const stops = pastAmounts(log, id);
    const step = stepOf(food);
    const show = (amount, travel) => {
      const [number, ...unit] = formatAmount(food, amount).split(' ');
      ui.slideNumber.textContent = number;
      ui.slideUnit.textContent = unit.join(' ');
      ui.slideLine.textContent = amountLine(food, amount);
      ui.slideTicks.style.transform = `translate3d(${(travel % 50).toFixed(1)}px, 0, 0)`;
      last = travel;
    };
    let last = 0;
    const from0 = y0 - pageTop();
    app.hideToast();
    ui.sheet.classList.add('is-sliding');
    app.syncKeyboard();
    ui.slide.classList.remove('is-out');
    show(from, 0);
    placeReadout(anchor);
    const slide = {
      amount: from,
      isOut: false, // the finger went up or down, where letting go changes nothing
      hasMoved: false, // until then it may be only a slow tap
      // Returns whether the amount changed, which is when the phone ticks
      move(x, y) {
        app.syncKeyboard(); // iOS may have moved the page without saying so
        slide.hasMoved ||= Math.hypot(x - x0, y - pageTop() - from0) >= OPTION_START_PX;
        const isOut = isAway(x - x0, y - pageTop() - from0, slide.isOut);
        if (isOut !== slide.isOut) {
          slide.isOut = isOut;
          showOut(isOut);
          if (!isOut) show(slide.amount, last);
        }
        if (isOut) return false;
        const { amount, travel } = slideAmount(from, x - x0, step, stops);
        const isNew = amount !== slide.amount;
        slide.amount = amount;
        show(amount, travel);
        return isNew;
      },
      close() {
        ui.slide.classList.remove('is-shown');
        ui.sheet.classList.remove('is-sliding');
      },
    };
    return slide;
  }

  // The finger has left what it was setting, or come back to it
  function showOut(isOut) {
    ui.slide.classList.toggle('is-out', isOut);
    if (isOut) ui.slideLine.textContent = 'Let go to cancel.';
  }

  /* The food being added, opened where it stands in the list, as a logged food opens in the day's: its
     name, and under it the same panel that a held food shows, to turn or to type in, while the other foods step back. The yellow button adds it, and Cancel
     or a tap on the name goes back to the foods as they were. */
  let pending = null; // the option it came from
  let isFromSearch = false; // opened from what a search found: the card, the list and the keyboard then stay as they are
  let optionsAt = 0; // how far the foods were scrolled
  const setAmount = mountAmount('set', keepPending, (food, amount) => {
    const inside = isMeal(food) && amount > 0 ? partsOf(food, amount) : null;
    if (inside) drawInside(inside);
    const kcal = inside ? partsTotal(log, inside).k : foodKcal(food, amount);
    showEaten(kcal, true);
    return kcal;
  });

  /* What is in a meal of your own, behind a line that opens it. It follows the portions and can't be tapped: Edit meal
     changes a meal, and the food log what was eaten on one day. */
  function drawInside(inside) {
    ui.setParts.replaceChildren(...inside.map(([f, a]) => {
      const food = getFood(log, f);
      const row = document.createElement('div');
      row.append(span('', food.n), buildBadge(isHighProtein(food.k * 100, food.p * 100)), span('food-amount', formatPart(food, a)));
      return row;
    }));
  }

  function showInside(isShown) {
    ui.setParts.hidden = !isShown;
    ui.setInsideBtn.setAttribute('aria-expanded', String(isShown));
    ui.setInsideBtn.firstChild.textContent = isShown ? 'Hide ingredients' : 'View ingredients';
  }

  ui.setInsideBtn.addEventListener('click', () => {
    const isShown = ui.setParts.hidden;
    glideSheet(() => glideOptions(() => {
      showInside(isShown);
      sizeSet();
      revealSet();
    }));
    if (isShown && !app.reduceMotion()) ui.setParts.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  });

  // The foods of a meal being made or changed
  const partAmount = mountAmount('part', () => partAmount.input.blur(), (food, amount) => {
    if (amount > 0) parts.changed(amount);
  });
  const parts = mountParts({
    panel: ui.partPanel,
    amount: partAmount,
    keep: $('part-keep-btn'),
    // Save is about the whole meal, so it is away while one food is open
    opened: (kind) => { $('food-maker').dataset.open = kind ?? ''; },
    getLog: () => log,
    badgeFor: (food) => buildBadge(isHighProtein(food.k * 100, food.p * 100)),
    span,
    button,
    shake: app.shake,
  });

  // The day's number behind the card follows the amount, and counts the ticked foods
  function showEaten(more, isLive) {
    if (sheetDay === app.activeDay()) renderNumber(sheetDay, more + tickedKcal(pending?.id) + (app.persisted.entries[sheetDay]?.calories ?? 0), isLive);
  }

  // Into the list in place of its row, or at its top; called again when the list is drawn anew under it
  function placeSet() {
    ui.options.classList.toggle('has-open', pending !== null);
    ui.set.hidden = pending === null;
    const rows = [...ui.options.querySelectorAll('.food-option')];
    const row = pending && rows.find((el, n) => shownOptions[n].id === pending.id && shownOptions[n].part === pending.part);
    for (const el of rows) el.hidden = el === row;
    if (!pending) ui.set.remove();
    else if (row) row.after(ui.set);
    else ui.options.prepend(ui.set);
  }

  // The rows glide to where they end up, and the open food comes from its own
  function glideOptions(update) {
    const parts = () => [...ui.options.children].filter((el) => !el.hidden && shownOptions.length > 0).map((el) => [el === ui.set ? pending.id : shownOptions[[...ui.options.querySelectorAll('.food-option')].indexOf(el)]?.id, el]).filter(([id]) => id);
    glideParts(ui.options, parts, update);
  }

  // The list moves only when the open food isn't to be seen whole, and no further than that takes
  function revealSet() {
    const top = ui.set.offsetTop - ui.options.scrollTop;
    const under = top + ui.set.offsetHeight + 14 - ui.options.clientHeight;
    if (top < 0) ui.options.scrollTop += top;
    else if (under > 0) ui.options.scrollTop += Math.min(under, top);
  }

  // The name stands where it stood in the row, so only what is under it comes in
  function showPanel(openedFood) {
    if (app.reduceMotion()) return;
    for (const el of [...openedFood.children].slice(1)) el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }

  // On a small phone the card grows for it
  const sizeSet = () => ui.options.style.setProperty('--set-height', `${ui.set.offsetHeight + 20}px`);

  function openSet(shown) {
    if (!pending) {
      optionsAt = ui.options.scrollTop;
      isFromSearch = isSearching() && !isMeal(getFood(log, shown.id));
    }
    const hadKeyboard = hasKeyboard();
    stopPicking();
    app.hideToast();
    const food = getFood(log, shown.id);
    ui.setName.textContent = food.n;
    ui.setEdit.hidden = !isMeal(food);
    ui.setTick.hidden = !canTick(shown);
    ui.setTick.setAttribute('aria-label', `Tick ${food.n}`);
    ui.setTick.setAttribute('aria-pressed', String(ticks.has(shown.id)));
    ui.set.classList.toggle('is-ticked', ticks.has(shown.id));
    if (isHighProtein(food.k * 100, food.p * 100)) ui.setName.append(' ', buildBadge(true));
    glideOptions(() => {
      pending = shown;
      placeSet();
      ui.setInside.hidden = !isMeal(food);
      showInside(false);
      setAmount.open(shown.id, shown.a);
      sizeSet();
      renderBar();
      revealSet();
    });
    // The keys change from letters to digits and never leave, so nothing on the screen moves
    if (hadKeyboard && !isMeal(food)) setAmount.type();
    else if (hadKeyboard) ui.search.blur();
    showPanel(ui.set);
  }

  // Puts the letters back where the digits were, if they came from a search. The search line has to show first.
  const isTypingFound = () => isFromSearch && isOpen() && document.activeElement === setAmount.input;
  function backToSearch() {
    ui.sheet.classList.remove('is-setting');
    ui.search.focus({ preventScroll: true });
  }

  // A ticked food keeps the amount it was turned to, however it is closed, except by Cancel. Whether that is another one
  function keepTick() {
    if (!pending || !ticks.has(pending.id) || !canTick(pending)) return false;
    const a = setAmount.take();
    if (a === null || a === ticks.get(pending.id)) return false;
    ticks.set(pending.id, a);
    return true;
  }

  // The circle of the open food: ticks it with the amount it is on, or takes the tick off, and goes back to the foods
  function tickPending() {
    const { id } = pending;
    const a = ticks.has(id) ? null : setAmount.take();
    if (a === null && !ticks.has(id)) {
      app.shake(setAmount.input);
      return;
    }
    closeSet({ isCancel: true });
    glideOptions(() => setTick(id, a));
  }

  function addWithPending() {
    const { id } = pending;
    const a = setAmount.take();
    if (a === null) {
      app.shake(setAmount.input);
      return;
    }
    if (ui.set.contains(document.activeElement)) document.activeElement.blur(); // the card closes, so the letters don't come back
    closeSet({ isCancel: true });
    addTicked([{ id, a }]);
  }

  function closeSet({ isCancel = false } = {}) {
    if (!pending) return;
    const isChanged = !isCancel && keepTick();
    const isBack = isTypingFound();
    if (!isBack && ui.set.contains(document.activeElement)) document.activeElement.blur();
    setAmount.close(); // it may still glide after a flick
    glideOptions(() => {
      pending = null;
      if (isChanged) renderOptions();
      else placeSet();
      if (isBack) backToSearch();
      else renderBar();
      ui.options.scrollTop = optionsAt;
    });
    showEaten(0, false);
  }

  function keepPending() {
    const shown = pending;
    const a = setAmount.take();
    if (a === null) {
      app.shake(setAmount.input);
      return;
    }
    const isBack = isTypingFound();
    if (!isBack && ui.set.contains(document.activeElement)) document.activeElement.blur();
    const query = ui.search.value;
    glideOptions(() => {
      pending = null;
      if (isBack) backToSearch();
      if (!addOptions([{ ...shown, a }])) {
        pending = shown;
        placeSet();
        renderBar();
        if (isBack) setAmount.type();
        return;
      }
      if (ui.search.value === query) ui.options.scrollTop = optionsAt;
    });
  }

  // While an amount is typed there is only room for the food itself. The whole tile brings the keys up, by
  // script, so that iOS doesn't move the page to show the field
  for (const [tile, amount] of [[ui.setAmount, setAmount], [ui.partAmount, partAmount]]) {
    tile.addEventListener('click', (e) => {
      if (e.target === amount.input) return;
      e.preventDefault();
      amount.type();
    });
    amount.input.addEventListener('focus', () => {
      if (!pending || isFromSearch) return;
      glideSheet(() => ui.sheet.classList.add('is-typing'));
    });
    // The buttons stay under a finger that is on its way to them: nothing moves back before the keyboard has gone
    amount.input.addEventListener('blur', () => {
      if (!ui.sheet.classList.contains('has-lift')) stopTyping();
    });
  }

  function stopTyping() {
    if (!ui.sheet.classList.contains('is-typing')) return;
    glideSheet(() => ui.sheet.classList.remove('is-typing'));
    if (pending) revealSet();
  }

  ui.setCancel.addEventListener('click', () => closeSet({ isCancel: true }));
  // As a tap on the row opened it, a tap on its name closes it
  ui.setNameBtn.addEventListener('click', () => closeSet());
  ui.setTick.addEventListener('click', tickPending);
  // A food held and let go without sliding is a tap after all. The click that follows would land on what
  // it has just opened and put the keyboard away, so there is none.
  let isSlowTap = false;
  function onSlowTap(open) {
    isSlowTap = true;
    open();
  }
  for (const el of [ui.list, ui.options]) {
    el.addEventListener('touchend', (e) => {
      if (isSlowTap && e.cancelable) e.preventDefault();
      isSlowTap = false;
    }, { passive: false });
  }

  ui.options.addEventListener('click', (e) => {
    const pressed = e.target.closest('button');
    const row = pressed?.closest('.food-option');
    const shown = row && optionAt(row);
    if (!shown) return;
    if (pressed.classList.contains('tick-btn')) setTick(shown.id, ticks.has(shown.id) ? null : shown.a);
    else if (shown.isNewMeal) openMaker();
    else if (shown.kcal) addPlain();
    else if (shown.make) openLabel(shown.code ? '' : shown.make, shown.code);
    else openSet(shown);
  });

  // Hold a food in the list or search results and slide sideways to set its amount, which ticks it. A meal on My
  // meals is pulled left for its Delete button, as a food of the day is
  let optionTouch = null; // { id, row, shown, x, y, now, landed, canPull, state: 'wait' | 'slide' | 'swipe' | 'shut', timer, slide }
  const optionAt = (row) => shownOptions[[...ui.options.querySelectorAll('.food-option')].indexOf(row)];

  const optionSwipe = createRowSwipe(ui.options, {
    name: (row) => getFood(log, optionAt(row).id).n,
    deleted: (row) => deleteMeal(optionAt(row).id),
  }, app, 4);

  function beginOptionSwipe(x) {
    clearTimeout(optionTouch.timer);
    optionTouch.state = 'swipe';
    optionTouch.row.setPointerCapture?.(optionTouch.id);
    app.clearPress();
    optionSwipe.begin(optionTouch.row, x, optionTouch.landed);
  }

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

  function endOptionTouch(cancelled, time) {
    if (!optionTouch) return;
    clearTimeout(optionTouch.timer);
    const t = optionTouch;
    optionTouch = null;
    if (t.state === 'shut') optionSwipe.shut(); // the open row itself was touched
    if (t.state === 'swipe') {
      optionSwipe.end(cancelled, time);
      app.swallowClicks(60);
    }
    if (t.state !== 'slide') return;
    t.slide.close();
    app.swallowClicks(60);
    if (!cancelled && !t.slide.hasMoved) onSlowTap(() => openSet(t.shown));
    else if (!cancelled && !t.slide.isOut && canTick(t.shown)) setTick(t.shown.id, t.slide.amount);
    else if (!cancelled && !t.slide.isOut) addOptions([{ ...t.shown, a: t.slide.amount }]);
    else renderOptions();
  }

  ui.options.addEventListener('pointerdown', (e) => {
    if (optionTouch || !e.isPrimary || e.button !== 0) return;
    const main = e.target.closest('.food-option-main');
    const row = main?.closest('.food-option');
    const shown = row && optionAt(row);
    if (!shown?.id) return;
    const canPull = tab === 'meals' && !pending && ui.search.value.trim() === '';
    const landed = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    optionTouch = { id: e.pointerId, row, shown, x: e.clientX, y: e.clientY, now: landed, landed, canPull, state: 'wait', timer: 0, slide: null };
    if (optionSwipe.isShutting()) optionTouch.state = 'shut';
    else optionTouch.timer = setTimeout(beginOptionSlide, OPTION_HOLD_MS);
  });
  ui.options.addEventListener('touchmove', (e) => {
    if (['slide', 'swipe'].includes(optionTouch?.state) && e.cancelable) e.preventDefault();
  }, { passive: false });
  ui.options.addEventListener('pointermove', (e) => {
    if (!optionTouch || e.pointerId !== optionTouch.id) return;
    optionTouch.now = { x: e.clientX, y: e.clientY };
    if (optionTouch.state === 'wait' || optionTouch.state === 'shut') {
      const [dx, dy] = [e.clientX - optionTouch.x, e.clientY - optionTouch.y];
      if (Math.hypot(dx, dy) < OPTION_START_PX) return;
      if (!optionTouch.canPull || Math.abs(dy) > Math.abs(dx) || (dx > 0 && !optionSwipe.isOpenAt(optionTouch.row))) {
        endOptionTouch(true); // a scroll, or sideways where there is nothing
        return;
      }
      beginOptionSwipe(optionTouch.x + Math.sign(dx) * OPTION_START_PX);
    }
    if (optionTouch.state === 'swipe') optionSwipe.to(e.clientX, e.timeStamp);
    if (optionTouch.state === 'slide' && optionTouch.slide.move(e.clientX, e.clientY)) {
      const food = getFood(log, optionTouch.shown.id);
      const amount = optionTouch.row.querySelector('.food-amount');
      if (amount) amount.textContent = formatAmount(food, optionTouch.slide.amount);
      optionTouch.row.querySelector('.food-kcal').textContent = formatCalories(foodKcal(food, optionTouch.slide.amount));
    }
  });
  ui.options.addEventListener('pointerup', (e) => {
    if (e.pointerId === optionTouch?.id) endOptionTouch(false, e.timeStamp);
  });
  ui.options.addEventListener('pointercancel', (e) => {
    if (e.pointerId === optionTouch?.id) endOptionTouch(true);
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

  // A plain number joins the calories typed for the day, beside its foods
  function addPlain() {
    if (app.guard('Add calories')) return;
    const kcal = typedKcal;
    endSearch();
    change(sheetDay, log, `${formatCalories(kcal)} kcal added`, undefined, kcal);
    showLogged(ui.list.querySelector('.is-typed'));
  }

  function addTyped() {
    // What wasn't found stays in the search line, to be made as a new food or typed another way
    if (addOptions(typed) && ui.search.value === '') endSearch();
  }

  /* Search. Its line stands under the meals with the foods found below it, out of the keyboard's way.
     It lasts while the line has the keyboard or any words in it, so putting the keyboard away leaves
     the results to look through. A tap on them keeps the keyboard up for the next word, and scrolling
     them puts it away. */
  let searchLift = 0;
  const hasKeyboard = () => document.activeElement === ui.search;
  const isSearching = () => !pending && (hasKeyboard() || ui.search.value.trim() !== '');
  // Laid out for a search: also while a food it found is open
  const isWide = () => isSearching() || (pending !== null && isFromSearch);

  function endSearch() {
    ui.search.value = '';
    ui.search.blur();
    renderOptions();
  }

  ui.sheet.addEventListener('mousedown', (e) => {
    const isTyping = hasKeyboard() || document.activeElement === setAmount.input || document.activeElement === partAmount.input;
    if (isTyping && e.target.closest('.food-lower, .seg-btn, .set-name') && !e.target.closest('input:not(.hx)')) e.preventDefault();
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
    if (typedKcal > 0 || typed.length > 0) barAction().run();
    else ui.search.blur();
  });

  // How far the keyboard covers the screen, and how far iOS moved the page up under the screen's top edge
  // to show the line being typed in. The search and a typed amount make room for both.
  function setLift(px, top, isOpen = px > 0 || top > 0, keys = px + top) {
    ui.sheet.style.setProperty('--keys', `${keys}px`);
    ui.sheet.style.setProperty('--view-top', `${top}px`);
    const wasOpen = ui.sheet.classList.contains('has-lift');
    if (px === searchLift && isOpen === wasOpen) return;
    // While an amount is typed the card is smaller: it glides there with the keyboard, not at once
    const parts = pending && !isFromSearch && isOpen !== wasOpen && !app.reduceMotion() ? [ui.set, ui.bar] : [];
    const before = parts.map((el) => el.getBoundingClientRect().top);
    searchLift = px;
    glideSheet(() => {
      ui.sheet.style.setProperty('--search-lift', `${px}px`);
      ui.sheet.classList.toggle('has-lift', isOpen);
    });
    parts.forEach((el, n) => {
      const dy = before[n] - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) el.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 280, easing: EASE });
    });
    if (!isOpen && ui.sheet.classList.contains('is-typing')) stopTyping();
    if (maker.isOpen()) maker.reveal();
    placeToast();
  }

  /* A small sheet over whatever is open: one logged food, or the day's receipt */
  let over = null; // the sheet that is up

  function openOver(sheet) {
    app.hideToast();
    over = sheet;
    sheet.style.transition = '';
    ui.overBackdrop.style.transition = '';
    sheet.setAttribute('aria-hidden', 'false');
    app.reachTopLayer();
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
    app.reachTopLayer();
    ui.overBackdrop.classList.remove('is-open');
    ui.overBackdrop.setAttribute('aria-hidden', 'true');
    app.settle();
  }

  /* Inline subviews inside Add food (Barcode scan, New food and a meal of your own), avoiding nested modals */
  const SUBVIEWS = { scan: ['is-scanning', ui.scanView], label: ['is-labeling', ui.labelView], make: ['is-making', $('food-maker')] };
  let subview = null; // one of these, or null

  function openSub(kind) {
    if (subview === 'scan' && kind !== 'scan') endScan();
    subview = kind;
    stopPicking();
    app.hideToast();
    ui.search.blur();
    showSub();
  }

  function showSub() {
    glideSheet(() => {
      for (const [name, [className]] of Object.entries(SUBVIEWS)) ui.sheet.classList.toggle(className, name === subview);
    });
    for (const [name, [, view]] of Object.entries(SUBVIEWS)) view.hidden = name !== subview;
  }

  // A new food made for a meal goes back to that meal
  function closeSub() {
    if (!subview) return;
    const [, active] = SUBVIEWS[subview];
    if (subview === 'scan') endScan();
    if (active.contains(document.activeElement)) document.activeElement.blur();
    if (subview === 'label' && maker.isOpen()) {
      openSub('make');
      return;
    }
    if (subview === 'make') offerMeal(maker.close());
    subview = null;
    showSub();
    placeToast();
    app.settle();
  }

  function closeAllSubs() {
    closeSub();
    closeSub();
  }

  /* Making a meal of your own, or changing one (own-meals.js) */
  function openMaker(meal, was) {
    closeSet();
    ui.search.value = '';
    openSub('make');
    maker.open(meal, was);
  }

  // Foods that took a while to gather are not gone with one tap or swipe
  function offerMeal(unsaved) {
    if (!unsaved) return;
    setTimeout(() => app.offerUndo('Meal not saved', () => {
      if (!isOpen()) open();
      showTab('meals');
      renderOptions();
      openMaker(unsaved.meal, unsaved.was);
    }, 5000, { action: 'Reopen' }), 0); // after what closes it, which clears the last message
  }

  // Keeps a log in which only foods or meals of your own changed. False if there is no room for it
  function keepFoods(next) {
    const before = log;
    log = next;
    if (save()) return true;
    log = before;
    return false;
  }

  // Days it was logged on keep it. closeForm: what has to go before the list is drawn again
  function deleteMeal(id, closeForm = () => {}) {
    const order = mealIds;
    if (app.guard('Delete meal') || !keepFoods(dropMeal(log, id))) return;
    closeForm();
    ticks.delete(id);
    glideOptions(renderOptions);
    showEaten(0, false);
    app.offerUndo(`${getFood(log, id).n} deleted`, () => {
      const { z, ...meal } = log.foods[id];
      keepFoods({ ...log, foods: { ...log.foods, [id]: meal } });
      if (tab === 'meals') mealIds = order; // back in its own place
      glideOptions(renderOptions);
    }, 3000);
  }

  // A new meal is seen taking its place on the list
  function showLanding(id) {
    const row = ui.options.querySelectorAll('.food-option')[shownOptions.findIndex((shown) => shown.id === id)];
    row?.scrollIntoView({ block: 'nearest' });
    if (!app.reduceMotion()) row?.animate?.([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
  }

  const maker = mountMaker({
    parts,
    reduceMotion: app.reduceMotion,
    getLog: () => log,
    span,
    button,
    newFoodButton,
    on: {
      find: (query, max) => findFoods(log, tables, query, max),
      usual: () => usualFoods(log, sheetMeal),
      amountOf: (id) => usualAmount(id),
      newFood: (name) => openLabel(name),
      cancel: closeSub,
      save(id, meal) {
        if (app.guard('Save meal')) return;
        const own = id ?? `m:${newId()}`;
        const next = putMeal(log, own, meal);
        if (next === log) {
          app.showToast('A portion can have 5,000 kcal at most.', { duration: 4000 });
          return;
        }
        if (!keepFoods(next)) return;
        maker.close();
        closeSub();
        showTab('meals');
        renderCard(); // its name may be another one now
        renderOptions();
        // One that was changed was open before. A new one is only made: it stands on the list, and eating it is a tap of
        // its own (the owner)
        if (id) openSet({ id, a: ticks.get(id) ?? usualAmount(id) });
        else showLanding(own);
      },
      remove(id) {
        deleteMeal(id, () => {
          maker.close();
          closeSub();
        });
      },
    },
  });
  ui.setEdit.addEventListener('click', () => {
    const { id } = pending;
    const { n, r, q } = getFood(log, id);
    openMaker({ id, name: n, parts: r, portions: q });
  });

  // A number typed by hand, or null if it isn't one between min and max
  function readNumber(input, min, max) {
    const text = plainNumbers(plainFractions(input.value.trim()));
    const value = Math.round(Number(text) * 100) / 100;
    return text !== '' && Number.isFinite(value) && value >= min && value <= max ? value : null;
  }

  /* An amount to set: a number to type, what it comes to and the dial under it, in the panel that a held food
     shows too; on the sheet of its own also the food's nutrition details. save is what the keyboard's Done does.
     shown(food, amount) is told of each amount, and may answer with its kcal. */
  function mountAmount(name, save, shown = () => undefined) {
    const [input, unit, line, host, details] = ['input', 'unit', 'line', 'dial', 'details'].map((part) => $(`${name}-${part}`));
    let food = null;
    const read = () => readNumber(input, 0.01, food.most ?? MAX_AMOUNT);
    let isShare = false; // it is a counted food in a meal, which has a third or a half of one
    let isFresh = false; // typing has just begun: the first key takes the place of the number there

    function render() {
      const wide = /[¼⅓½⅔¾]/.test(input.value) ? 0.6 : 0.1;
      input.style.width = `${Math.max(1, input.value.length) + wide}ch`; // the unit stays right beside the number
      const amount = read() ?? 0;
      unit.textContent = (isShare ? formatPart : formatAmount)(food, amount).split(' ').slice(1).join(' ');
      line.textContent = amountLine(food, amount, shown(food, amount));
    }

    function write(amount) {
      input.value = isMeal(food) || isShare ? formatPortions(amount) : String(amount);
      render();
    }

    // What doesn't change with the amount
    function renderDetails() {
      const info = describeFood(food);
      const rows = [
        [info.perLabel, `${formatCalories(info.perKcal)} kcal, ${info.perProtein} g protein`],
        ['Protein per 100 kcal', info.density !== null && `${info.density} g`],
        ['Portion', info.portion],
        ['Barcode', info.barcode],
      ];
      details.replaceChildren(...rows.filter(([, value]) => value).map(([label, value]) => {
        const row = document.createElement('div');
        row.className = 'food-detail-row';
        row.append(span('food-detail-label', label), span('food-detail-value', value));
        return row;
      }));
    }

    const dial = createDial(host, { attachDrag: app.attachDrag, changed: write, text: (amount) => formatAmount(food, amount) });
    // Until then the cursor stands after the number, wherever the tap was
    const cursorToEnd = () => input.setSelectionRange(input.value.length, input.value.length);
    input.addEventListener('focus', () => {
      isFresh = true;
      cursorToEnd();
    });
    input.addEventListener('click', () => {
      if (isFresh) cursorToEnd();
    });
    input.addEventListener('beforeinput', (e) => {
      if (isFresh) app.typeOver(input, e);
      isFresh = false;
    });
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
      render,
      type: () => input.focus({ preventScroll: true }),
      open(id, amount, isPart = false) {
        food = id === null ? TYPED_FOOD : getFood(log, id);
        isShare = isPart && food.u !== 'g' && food.u !== 'ml';
        dial.open(food, amount, id === null ? [] : pastAmounts(log, id));
        write(amount);
        if (details) renderDetails();
      },
      // Null if what was typed is no amount
      take() {
        dial.settle();
        return read();
      },
      close: dial.close,
    };
  }

  /* One logged food, opened by a tap on its amount, where it stands in the list: its row makes way for the food in large, with its
     amount, its meal and a bin. Done keeps what was changed, and a tap anywhere else leaves it as it was. Only
     the rows' transforms move: they glide to where they end up (see glide). */
  let opened = null; // { day, item, meal, n: the place of a food in a meal, else null, id of its row }, or { day, typed: the day's calories typed in }
  let listHome = null; // { from, to }: how far the foods were scrolled before the open one needed room, and after
  const openAmount = mountAmount('open', () => finishOpened(), (food, amount) => {
    const { day, item } = opened;
    if (!item) {
      const { kcal, protein } = sumItems(itemsOn(day));
      renderNumber(day, kcal + Math.round(amount), true);
      renderSum(kcal + Math.round(amount), protein);
      return amount;
    }
    const next = openedItem(amount);
    const { k, p } = next;
    const eaten = (app.persisted.entries[day]?.calories ?? 0) - item.k + k;
    renderNumber(day, eaten, true);
    renderSum(eaten, sumItems(itemsOn(day)).protein - item.p + p);
    const own = mealHeads.find(({ items }) => items.some(({ i }) => i === item.i));
    if (own) renderMealSum(own.head, own.items.map((other) => (other.i === item.i ? { ...other, k, p } : other)));
    if (item.r && amount > 0) showLive(next);
    return opened.n === null ? k : foodKcal(food, next === item ? item.r[opened.n][1] : amount);
  });

  // The food that is open, or the meal it is in, with that amount. One left as it was keeps the values it was logged with
  function openedItem(a) {
    const { item, n } = opened;
    if (n === null) return changedItem(log, item, { a });
    return isSamePart(item, n, a) ? item : withPart(log, item, n, a);
  }

  // Whether that is the amount a food in a meal has, exactly or as it is shown
  function isSamePart(item, n, a) {
    const [f, was] = item.r[n];
    return a === was || a === roundPart(getFood(log, f), was);
  }

  const mealMenu = app.attachDropdown(ui.openMeal, {
    name: 'Meal',
    labelFor: (value) => MEALS[value],
    onPick: (value) => { opened.meal = Number(value); },
    // Upwards where there is no room under it
    onToggle: (isOpen) => {
      if (isOpen) ui.openMeal.classList.toggle('is-up', ui.openMeal.getBoundingClientRect().bottom + ui.openMeal.lastElementChild.offsetHeight + 24 > window.innerHeight);
    },
  });

  // Its row in the list
  const openedRow = ({ id, typed: was }) => [...ui.list.querySelectorAll(was === undefined ? '[data-id]' : '[data-typed]')].find((el) => el.dataset.id === id);

  // Into the list in place of its row; called again when the list is drawn anew under it
  function placeOpened() {
    ui.list.classList.toggle('has-open', opened !== null);
    ui.pages.classList.toggle('has-open-food', opened !== null);
    ui.actions.inert = opened !== null;
    ui.openFood.hidden = opened === null;
    if (!opened) {
      goHome();
      return;
    }
    const row = openedRow(opened);
    if (!row || row.dataset.day !== opened.day) {
      openAmount.close();
      opened = null;
      listHome = null;
      placeOpened();
      return;
    }
    row.after(ui.openFood);
    row.hidden = true;
    if (opened.item) for (const el of blockOf(ui.list.querySelector(`[data-id="${opened.item.i}"]`))) el.classList.add('is-of-open');
  }

  // Makes room for the open food: the foods move by dy, and remember where they were
  function moveList(dy, behavior = 'auto') {
    listHome ??= { from: ui.stage.scrollTop, to: 0 };
    listHome.to = ui.stage.scrollTop + dy;
    ui.stage.scrollBy({ top: dy, behavior });
  }

  // Once it is closed they go back there, unless a finger has scrolled them since
  function goHome() {
    ui.stage.classList.remove('has-room');
    if (!listHome) return;
    const { from, to } = listHome;
    listHome = null;
    const now = ui.stage.scrollTop;
    if (now >= Math.min(from, to) - 1 && now <= Math.max(from, to) + 1) ui.stage.scrollTop = from;
  }

  function openFood(day, itemId) {
    const { item, n } = findLogged(day, itemId);
    const row = ui.list.querySelector(`[data-id="${itemId}"]`);
    if (!item || !row || opened) return;
    const [f, a] = n === null ? [item.f, item.a] : shownPart(item, n);
    openRow(row, { day, item, meal: item.m, n, id: itemId }, f, a);
  }

  // The calories typed in open as a food does, but belong to no meal
  function openTyped(row) {
    const { day } = row.dataset;
    const was = typedRest(app.persisted.entries[day]?.calories, itemsOn(day));
    if (!opened) openRow(row, { day, typed: was }, null, Math.max(0, was));
  }

  // f: the food's id, or null for the calories typed in; a: its amount
  function openRow(row, next, f, a) {
    app.hideToast();
    const hadFocus = row.contains(document.activeElement);
    const { item, n } = next;
    opened = next;
    ui.openName.textContent = row.querySelector('.food-name').textContent;
    ui.openFood.classList.toggle('is-kid', Boolean(item) && n !== null); // it goes to another meal only with the rest of its own
    ui.openFood.classList.toggle('is-plain', !item);
    ui.openDelete.setAttribute('aria-label', item ? 'Delete this food' : 'Delete the calories typed in');
    if (row.querySelector('.protein-badge:not([hidden])')) ui.openName.append(' ', buildBadge(true));
    if (item) mealMenu.show(String(item.m));
    glide(placeOpened);
    openAmount.open(f, a, Boolean(item) && n !== null);
    // A food near the bottom comes up far enough to be seen whole
    const under = ui.openFood.getBoundingClientRect().bottom + 20 - ui.stage.getBoundingClientRect().bottom;
    if (under > 0) moveList(under, app.reduceMotion() ? 'auto' : 'smooth');
    if (hadFocus) ui.openFood.focus({ preventScroll: true });
    showPanel(ui.openFood);
  }

  // Done, the only way to keep a change (the owner, v1.140.0)
  function finishOpened() {
    if (!opened) return;
    const amount = openAmount.take();
    if (amount === null) {
      app.shake(openAmount.input);
      return;
    }
    const { day, item, meal, n, typed: was } = opened;
    if (!item) {
      shutOpened(() => saveTyped(day, was, Math.round(amount)));
      return;
    }
    shutOpened(() => (n === null ? saveItem(day, item, { a: amount, m: meal }) : savePart(day, item, n, amount)));
  }

  function shutOpened(then = () => {}) {
    if (!opened) return;
    const closing = opened;
    const hadFocus = ui.openFood.contains(document.activeElement);
    if (hadFocus) document.activeElement.blur();
    mealMenu.close();
    openAmount.close(); // it may still glide after a flick
    opened = null;
    then(); // a change draws the list again, with the row back in it
    if (!ui.openFood.hidden) glide(redraw);
    if (hadFocus && document.documentElement.dataset.kbd) (openedRow(closing)?.querySelector('.food-amount') ?? openedRow(closing))?.focus({ preventScroll: true });
    app.settle();
  }

  ui.openDone.addEventListener('click', finishOpened);
  // A tap on its name closes it, as it was
  ui.openNameBtn.addEventListener('click', () => shutOpened());
  ui.openDelete.addEventListener('click', () => {
    const { day, item, n, typed: was } = opened;
    if (!item) {
      shutOpened(() => saveTyped(day, was, 0));
      return;
    }
    shutOpened(() => (n === null ? deleteItems(day, [item]) : deletePart(day, item, n)));
  });
  // While typing, the food stands right under the heading, clear of any keyboard. A frame later, as the tap
  // that began it must still end on the field it landed on
  openAmount.input.addEventListener('focus', () => requestAnimationFrame(() => {
    if (!opened) return;
    ui.stage.classList.add('has-room');
    moveList(ui.openFood.getBoundingClientRect().top - ui.stage.getBoundingClientRect().top - 8);
  }));
  // A tap anywhere else closes it and does nothing more, as with an open menu. A press that began on the food
  // and ends elsewhere, since the food moved up or the ruler was turned past it, is no such tap
  let isPressOnOpened = false;
  window.addEventListener('pointerdown', (e) => {
    isPressOnOpened = opened !== null && ui.openFood.contains(e.target);
  }, { capture: true, passive: true });
  window.addEventListener('click', (e) => {
    if (!opened || ui.openFood.contains(e.target) || app.isToast(e.target)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!isPressOnOpened || e.detail === 0) shutOpened();
  }, { capture: true });

  /* One logged food, on a sheet with its meal: from two days side by side, whose columns are too narrow for it */
  let editing = null; // { day, item, meal }
  const amountSheet = mountAmount('amount', saveAmount);

  function openOnSheet(day, itemId) {
    const item = itemsOn(day).find((entry) => entry.i === itemId);
    if (!item) return;
    editing = { day, item, meal: item.m };
    ui.amountTitle.textContent = getFood(log, item.f).n;
    if (isHighProtein(item.k, item.p)) ui.amountTitle.append(' ', buildBadge(true));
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

  // Pulled down or tapped away: a changed amount or meal can still be kept. Cancel throws it away.
  function dismissAmount() {
    const { day, item, meal } = editing;
    const amount = amountSheet.take();
    closeOver();
    if (amount === null || (amount === item.a && meal === item.m)) return;
    app.offerSave(`${getFood(log, item.f).n} not changed`, () => saveItem(day, item, { a: amount, m: meal }));
  }

  function saveItem(day, item, patch, dropped) {
    const { a, m } = { ...item, ...patch };
    if (a === item.a && m === item.m) return;
    if (app.guard('Change food')) return;
    const food = getFood(log, item.f);
    const message = a === item.a
      ? `${food.n} moved to ${MEALS[m].toLowerCase()}`
      : `${food.n} changed to ${formatAmount(food, a)}`;
    change(day, changeItem(log, day, item.i, { a, m }), message, dropped);
  }

  // The calories typed in: was and now, 0 to take them out. The foods of the day stay as they are
  function saveTyped(day, was, now) {
    if (now === was || app.guard('Change calories')) return;
    change(day, log, now === 0 ? `${TYPED_IN} deleted` : `${TYPED_IN} changed to ${formatCalories(now)}`, undefined, now - was);
  }

  function savePart(day, item, n, a) {
    const [f] = item.r[n];
    if (isSamePart(item, n, a) || app.guard('Change food')) return;
    const food = getFood(log, f);
    change(day, changePart(log, day, item.i, n, a), `${food.n} changed to ${formatPart(food, a)}`);
  }

  // Without its last food nothing is left of the meal
  function deletePart(day, item, n) {
    if (item.r.length === 1) {
      deleteItems(day, [item]);
      return;
    }
    if (app.guard('Delete food')) return;
    change(day, changePart(log, day, item.i, n, null), `${getFood(log, item.r[n][0]).n} deleted`);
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
      openSet({ id: found, a: usualAmount(found) });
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
    ui.labelAmountName.textContent = maker.isOpen() ? 'In the meal' : 'You had';
    ui.labelSave.textContent = maker.isOpen() ? 'Add to meal' : 'Add';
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
    if (maker.isOpen()) {
      if (app.guard('Save food') || !keepFoods(putFood(log, id, food))) return;
      closeSub();
      maker.add(id, amount);
      return;
    }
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
    change(day, next, `${items.length === 1 ? getFood(log, items[0].f).n : `${items.length} foods`} deleted`);
  }

  // next: the log with them moved
  function moveItems(day, items, meal, next, dropped) {
    if (next === log || app.guard('Change food')) return false;
    stopPicking();
    const what = items.length === 1 ? getFood(log, items[0].f).n : `${items.length} foods`;
    // Only another meal is worth a message: a new place within one meal is seen, and as easily dragged back
    const isElsewhere = items.some((item) => item.m !== meal);
    change(day, next, isElsewhere ? `${what} moved to ${MEALS[meal].toLowerCase()}` : null, dropped);
    return true;
  }

  /* Picking several logged foods. Select, in the three-dot menu, puts a circle beside each
     food, and a bar in place of what stands under them. It ends with Cancel, which stands in place of the
     dots meanwhile, with a tap beside the foods, once the foods are deleted or moved, and when the logbook shows another day. */
  let picking = null; // { day it began on, ids: Set of the picked items' }

  const pickedItems = () => itemsOn(picking.day).filter((item) => picking.ids.has(item.i));

  function startPicking() {
    picking = { day: app.activeDay(), ids: new Set() };
    ui.more.hidden = true;
    ui.cancel.hidden = false;
    ui.list.classList.add('is-picking');
    ui.actions.classList.add('has-pick-bar');
    ui.pickBar.classList.remove('is-moving');
    ui.pickBar.classList.add('is-shown');
    drawPicks();
  }

  app.attachDropdown(ui.more, {
    name: 'More',
    onPick(what) {
      if (VIEWS.includes(what)) {
        showView(what);
        return;
      }
      if (what === 'protein') {
        toggleProtein();
        return;
      }
      if (what === 'receipt') {
        openReceipt();
        return;
      }
      if (what === 'compare') {
        ui.compareBody.scrollTop = 0;
        compareWith(addDays(app.activeDay(), -1));
        return;
      }
      startPicking();
      if (what === 'all') pick(new Set([...ui.list.querySelectorAll('.food-row[data-id]')].map((row) => row.dataset.id)));
    },
  });
  ui.cancel.addEventListener('click', stopPicking);
  // A tap on anything that isn't a food, its bar or a menu is a tap beside them, and lets go of them
  ui.pages.addEventListener('click', (e) => {
    if (picking && !e.target.closest('.food-row[data-id], .food-kid, .pick-bar, .drop')) stopPicking();
  });

  function stopPicking() {
    if (!picking) return;
    picking = null;
    ui.more.hidden = false;
    ui.cancel.hidden = true;
    ui.list.classList.remove('is-picking');
    ui.actions.classList.remove('has-pick-bar');
    ui.pickBar.classList.remove('is-shown');
    drawCircles(new Set());
  }

  // A list drawn again keeps what was picked, as long as it is the same day
  function keepPicking() {
    if (!picking) return;
    const here = new Set(itemsOn(picking.day).map((item) => item.i));
    picking.ids = new Set([...picking.ids].filter((id) => here.has(id)));
    if (app.activeDay() !== picking.day || here.size === 0) stopPicking();
    else drawPicks();
  }

  function pick(ids) {
    if (ids.size === picking.ids.size && [...ids].every((id) => picking.ids.has(id))) return;
    picking.ids = ids;
    drawPicks();
  }

  function drawCircles(ids) {
    for (const row of ui.list.querySelectorAll('.food-row[data-id]')) {
      row.classList.toggle('is-picked', ids.has(row.dataset.id));
      const circle = row.querySelector('.food-pick');
      circle.disabled = picking === null;
      circle.setAttribute('aria-pressed', String(ids.has(row.dataset.id)));
    }
  }

  function drawPicks() {
    drawCircles(picking.ids);
    const items = pickedItems();
    const n = items.length;
    ui.pickMove.disabled = n === 0;
    ui.pickDelete.disabled = n === 0;
    ui.pickText.textContent = n === 0 ? '' : `${n} ${n === 1 ? 'food' : 'foods'}, ${formatCalories(sumItems(items).kcal)} kcal`;
    for (const button of ui.pickMeals.querySelectorAll('[data-meal]')) button.disabled = items.every((item) => item.m === Number(button.dataset.meal));
  }

  ui.pickBar.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || !picking) return;
    const { day } = picking;
    const items = pickedItems();
    if (button.id === 'pick-move-btn' || button.id === 'pick-back-btn') ui.pickBar.classList.toggle('is-moving');
    if (button.id === 'pick-delete-btn') {
      stopPicking();
      deleteItems(day, items);
    }
    if (button.dataset.meal) {
      stopPicking();
      const m = Number(button.dataset.meal);
      moveItems(day, items, m, items.every((item) => item.m === m) ? log : items.reduce((sum, item) => changeItem(sum, day, item.i, { m }), log));
    }
  });

  function onRowClick(e) {
    const row = e.target.closest('.food-row, .food-kid');
    if (!row) return;
    if (picking) {
      const ids = new Set(picking.ids);
      const id = row.dataset.id?.split('/')[0];
      if (!ids.delete(id)) ids.add(id);
      if (id) pick(ids);
    } else if (row.dataset.typed !== undefined) {
      openTyped(row);
    } else if (e.target.closest('.food-fold')) {
      toggleFold(row);
    } else if (e.target.closest('.food-amount')) {
      openFood(row.dataset.day, row.dataset.id);
    }
  }

  /* The same row by finger: hold its amount or kcal and slide, pull it left for its Delete
     button, or hold the rest of it and drop it into another meal (food-rows.js). */
  const itemOf = (row) => findLogged(row.dataset.day, row.dataset.id).item;

  /* While foods are carried, the list is by meal whatever the view, and every meal has its name, with an
     empty spot under it if it has no food. The others make room where the carried row is, as in an iPhone
     list, and it lands there. Near the top or bottom the list scrolls. */
  const SCROLL_ZONE = 56; // px from the end of the list where it starts
  const SCROLL_SPEED = 0.6; // px a ms at the very end
  const NAME_PX = 8; // a row whose top is this close over a meal's name, or lower, is in that meal
  const STILL_PX = 4; // a finger that trembles between two places changes nothing

  const block = (className, part, height) => {
    const el = document.createElement('div');
    el.className = className;
    el.dataset.part = part;
    el.style.height = `${height}px`;
    return el;
  };

  function carryFoods(away, held) {
    const items = itemsOn(held.dataset.day);
    const ids = new Set(away.map((row) => row.dataset.id));
    const carried = items.filter((item) => ids.has(item.i));
    const rows = new Map([...ui.list.querySelectorAll('.food-row[data-id]')].map((row) => [row.dataset.id, row]));
    const typed = ui.list.querySelector('.is-typed');
    const heightOf = (row) => blockOf(row).reduce((sum, el) => sum + el.offsetHeight, 0);
    const lastOf = (item) => blockOf(rows.get(item.i)).at(-1);
    const rowHeight = heightOf(held);
    const place = block('food-place', 'Food Place', away.reduce((sum, row) => sum + heightOf(row), 0));
    const meals = MEALS.map((name, m) => {
      const others = items.filter((item) => item.m === m && !ids.has(item.i));
      return {
        head: ui.list.querySelector(`[data-meal="m${m}"]`) ?? buildMealHead(`m${m}`, name, []),
        others,
        spot: others.length === 0 ? block('food-spot', 'Empty Meal Spot', held.offsetHeight) : null,
      };
    });
    // Where they came from: in the held food's meal, after the foods logged before it
    const at = items.findIndex((item) => item.i === held.dataset.id);
    const home = { m: items[at].m, n: items.slice(0, at).filter((item) => item.m === items[at].m && !ids.has(item.i)).length };
    let now = home;
    let isOut = false; // over the heading, where letting go changes nothing
    let y = null; // the middle of the carried row
    let changedAt = null;
    let frame = 0;
    let scrolledAt = 0;

    // From where each part is seen now, which may be half way through the last move
    function settle(update) {
      const parts = () => [...ui.list.children].filter((el) => !el.matches('.is-away, .food-place, .food-spot'));
      const before = new Map(parts().map((el) => [el, el.getBoundingClientRect().top]));
      update();
      if (app.reduceMotion()) return;
      for (const el of parts()) {
        el.getAnimations?.().forEach((a) => a instanceof CSSTransition || a.cancel());
        const dy = before.has(el) ? before.get(el) - el.getBoundingClientRect().top : 0;
        if (!before.has(el)) el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
        else if (Math.abs(dy) > 1) el.animate?.([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: 'none' }], { duration: 220, easing: EASE });
      }
    }

    function putPlace({ m, n }) {
      const { head, others } = meals[m];
      (n === 0 ? head : lastOf(others[n - 1])).after(place);
      meals.forEach((meal, i) => {
        meal.head.classList.toggle('is-over', i === m);
        renderMealSum(meal.head, i === m ? [...meal.others, ...carried] : meal.others);
        if (meal.spot) meal.spot.hidden = i === m;
      });
    }

    /* Where a row may land in the closed list, the one without the empty place, so that opening it never
       moves what is looked at. Read once: nothing else changes the list while it is carried. */
    let landings = [];
    function measure() {
      place.remove();
      landings = meals.map(({ head, others }) => ({
        from: head.offsetTop + parseFloat(getComputedStyle(head).paddingTop) - NAME_PX + rowHeight / 2,
        middles: [head, ...others.map(lastOf)].map((el) => el.offsetTop + el.offsetHeight + rowHeight / 2),
      }));
    }

    function landingAt(middle) {
      const m = Math.max(0, landings.findLastIndex(({ from }) => from <= middle));
      const far = landings[m].middles.map((value) => Math.abs(value - middle));
      return { m, n: far.indexOf(Math.min(...far)) };
    }

    function look() {
      const { top } = ui.stage.getBoundingClientRect();
      isOut = y < top - 12;
      const middle = y - ui.list.getBoundingClientRect().top;
      if (!isOut && changedAt !== null && Math.abs(middle - changedAt) < STILL_PX) return;
      const next = isOut ? home : landingAt(middle);
      if (next.m === now.m && next.n === now.n) return;
      now = next;
      changedAt = middle;
      settle(() => putPlace(now));
    }

    function scroll(time) {
      const { top, bottom } = ui.stage.getBoundingClientRect();
      const end = Math.min(bottom, ui.addBtn.getBoundingClientRect().top);
      const pull = y > end - SCROLL_ZONE ? Math.min(1, (y - end + SCROLL_ZONE) / SCROLL_ZONE) : Math.max(-1, Math.min(0, (y - top - SCROLL_ZONE) / SCROLL_ZONE));
      const step = Math.min(32, time - scrolledAt) * SCROLL_SPEED * pull;
      scrolledAt = time;
      if (!isOut && Math.abs(step) > 0) {
        ui.stage.scrollTop += Math.sign(step) * Math.max(1, Math.round(Math.abs(step)));
        look();
      }
      frame = requestAnimationFrame(scroll);
    }

    const seenAt = held.offsetTop - ui.stage.scrollTop;
    const isScrolled = ui.stage.scrollTop > 0;
    settle(() => {
      away.flatMap(blockOf).forEach((row) => row.classList.add('is-away'));
      const heads = meals.map(({ head }) => head);
      // The carried rows stay where they are in the document: a touch ends when its row is taken out of it
      for (const el of [...ui.list.children]) if (el.matches('.food-meal') && !heads.includes(el)) el.remove();
      ui.list.append(
        ...meals.flatMap(({ head, others, spot }) => [head, ...others.flatMap((item) => blockOf(rows.get(item.i))), ...(spot ? [spot] : [])]),
        ...(typed ? [typed] : []),
        daySum,
      );
      ui.list.classList.add('is-carrying');
      measure();
      putPlace(home);
      // Further down a long day the foods stay under the finger, though meals came in above them
      if (isScrolled) ui.stage.scrollTop = place.offsetTop - seenAt;
    });

    return {
      to(middle) {
        y = middle;
        if (!frame) {
          scrolledAt = performance.now();
          frame = requestAnimationFrame(scroll);
        }
        look();
      },
      // Where they land: the meal, and the food in it that they come right after, if any
      end() {
        cancelAnimationFrame(frame);
        ui.list.classList.remove('is-carrying');
        if (isOut || (now.m === home.m && now.n === home.n && away.every((row) => itemOf(row).m === home.m))) return null;
        return { m: now.m, after: meals[now.m].others[now.n - 1]?.i ?? null };
      },
    };
  }

  const rowTouch = attachRowTouch(ui.list, {
    canMove: (row) => Boolean(row.dataset.id) && !opened,
    mealOf: (row) => ui.list.querySelector(`.food-row[data-id="${row.dataset.id.split('/')[0]}"]`),
    block: blockOf,
    claimed: app.clearPress,
    amount(row) {
      const { item, n } = findLogged(row.dataset.day, row.dataset.id);
      const [f, a] = n === null ? [item.f, item.a] : shownPart(item, n);
      let slide;
      let isOnAmount; // and not on the kcal beside it, which slides as well but opens nothing
      return {
        start(x, y) {
          isOnAmount = x <= row.querySelector('.food-amount').getBoundingClientRect().right;
          slide = openSlide(f, a, row, x, y);
        },
        move(x, y) {
          if (slide.move(x, y)) showLive(n === null ? changedItem(log, item, { a: slide.amount }) : isSamePart(item, n, slide.amount) ? item : withPart(log, item, n, slide.amount));
        },
        end(isKept) {
          slide.close();
          if (isKept && !slide.hasMoved && isOnAmount) onSlowTap(() => openFood(row.dataset.day, row.dataset.id));
          else if (isKept && slide.hasMoved && !slide.isOut && itemOf(row)) {
            if (n === null) saveItem(row.dataset.day, item, { a: slide.amount });
            else savePart(row.dataset.day, item, n, slide.amount);
          }
          else redraw();
        },
      };
    },
    carry: carryFoods,
    moved(rows, spot, top) {
      const items = rows.map(itemOf).filter(Boolean); // another open copy of Scale may have deleted one meanwhile
      const dropped = { ids: new Set(rows.map((row) => row.dataset.id)), top };
      // By time and Biggest first have an order of their own, so there only another meal is a change
      const isMove = spot && items.length > 0 && (view === 'meal' || items.some((item) => item.m !== spot.m));
      const { day } = rows[0].dataset;
      const next = isMove ? placeItems(log, day, items.map((item) => item.i), spot.m, spot.after) : log;
      if (!moveItems(day, items, spot?.m, next, dropped)) glide(redraw, dropped);
    },
    picked: () => picking?.ids ?? null,
    pick,
    name(row) {
      const { item, n } = findLogged(row.dataset.day, row.dataset.id);
      return getFood(log, n === null ? item.f : item.r[n][0]).n;
    },
    deleted(row) {
      const { item, n } = findLogged(row.dataset.day, row.dataset.id);
      if (!item) return;
      if (n === null) deleteItems(row.dataset.day, [item]);
      else deletePart(row.dataset.day, item, n);
    },
    // After a swipe or a run down the circles the next tap can come at once, and only a mouse still clicks
    ended(isTapNext) {
      app.swallowClicks(isTapNext ? 60 : undefined);
      if (isStale) redraw();
    },
  }, app);

  ui.list.addEventListener('click', onRowClick);
  ui.amountMeals.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab || !editing) return;
    editing.meal = Number(tab.dataset.meal);
    setMealTabs(ui.amountMeals, editing.meal);
  });
  ui.amountSave.addEventListener('click', saveAmount);
  ui.amountCancel.addEventListener('click', closeOver);
  ui.amountDelete.addEventListener('click', () => {
    const { day, item } = editing;
    closeOver();
    deleteItems(day, [item]);
  });
  ui.overBackdrop.addEventListener('click', () => (over === ui.amountSheet ? dismissAmount() : closeOver()));
  app.attachSheetDrag(ui.amountSheet, ui.overBackdrop, dismissAmount);
  app.attachSheetDrag(ui.receiptSheet, ui.overBackdrop, closeOver);
  ui.receiptProtein.addEventListener('change', () => {
    app.write(RECEIPT_PROTEIN_KEY, ui.receiptProtein.checked ? '1' : '0');
    showReceipt?.();
  });
  ui.receiptExport.addEventListener('click', exportReceipt);

  ui.addBtn.addEventListener('click', () => open());
  ui.meals.addEventListener('click', (e) => {
    const tab = e.target.closest('.seg-btn');
    if (!tab) return;
    sheetMeal = Number(tab.dataset.meal);
    usualIds = [];
    ui.options.scrollTop = 0;
    renderSheet();
  });

  /* To another day, which comes in from the side it lies on */
  function goToDay(day) {
    const x = day < app.activeDay() ? -18 : 18;
    app.showDay(day);
    ui.stage.scrollTop = 0;
    slideIn([ui.left, ui.list, ui.none], x);
  }
  ui.toToday.addEventListener('click', () => goToDay(app.todayKey()));
  attachDayPicker(ui.day, { app, shown: app.activeDay, onPick: goToDay });
  ui.total.addEventListener('click', app.tapNumber);

  let isStale = false; // something changed while a finger held a row, so the rows wait for it to lift

  function render() {
    isStale = rowTouch.isActive();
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
      closeSet({ isCancel: true });
      closeAllSubs();
    }
  });

  return {
    open,
    goToDay,
    toTop: () => ui.stage.scrollTo({ top: 0, behavior: app.reduceMotion() ? 'auto' : 'smooth' }),
    render,
    renderCard: () => (rowTouch.isActive() ? undefined : renderCard()),
    closeOver,
    dismissOver: () => (over === ui.amountSheet ? dismissAmount() : closeOver()),
    closeSet: () => closeSet({ isCancel: true }),
    closeSub,
    closed,
    stopScan: endScan,
    setLift,
    placeToast,
    overSheet: () => over,
    hasSub: () => subview !== null,
    isPicking: () => picking !== null,
    stopPicking,
    isComparing: () => compared !== null,
    stopComparing,
    hasOpen: () => opened !== null,
    // The day of the logged food that is open, or of Add food
    openDay: () => opened?.day ?? (isOpen() ? sheetDay : null),
    cancelOpened: () => shutOpened(),
    // A finger is setting an amount or holding a food, or may still turn out to
    holdsFinger: () => amountSheet.isHeld() || openAmount.isHeld() || setAmount.isHeld() || partAmount.isHeld() || ['slide', 'swipe'].includes(optionTouch?.state) || rowTouch.holdsFinger(),
    sheet: ui.sheet,
    getLog: () => log,
    // Already stored, by a restored backup or another open copy of Scale
    setLog(next) {
      log = next;
      isUnsaved = false;
    },
    isUnsaved: () => isUnsaved,
    save,
    itemsOn,
    // Midnight has passed: Add food stays on the day and meal it was on, which now goes by another name
    syncToday() {
      if (isOpen()) renderSheet();
    },
    // Scale was away until the morning, so Add food left open on what was today moves on to the new day
    startDay() {
      if (!isOpen() || !isSheetForToday || sheetDay === app.todayKey()) return;
      sheetDay = app.todayKey();
      heldAtOpen = dayHolds();
      chooseMeal();
      app.showDay(sheetDay);
      renderSheet();
    },
    // Scale was away for a while with Add food open, so today's meal may be another one by now
    syncMeal() {
      if (!isOpen() || sheetDay !== app.todayKey()) return;
      chooseMeal();
      renderSheet();
    },
  };
}
