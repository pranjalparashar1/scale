// Meals of your own on the Add food screen: the foods of a meal as a list whose amounts can be changed, and the
// form that makes a meal or changes it. The rules are in food-core.js; food.js hands over what they share and
// does the logging.
import { MAX_PORTIONS, foodKcal, formatAmount, getFood, isMeal, partsTotal } from './food-core.js';
import { formatCalories } from './scale-core.js';
import { parseTyped, typedAmount } from './food-typed.js';

const MAX_RESULTS = 12;

export function mealName(log, parts) {
  // Until it has one of its own, a meal is called by its two foods with the most calories
  const names = [...parts].sort(([f, a], [g, b]) => getFood(log, g).k * b - getFood(log, f).k * a).slice(0, 2).map(([f]) => getFood(log, f).n.split(',')[0]);
  return names.length > 1 ? `${names[0]} and ${names[1].toLowerCase()}` : names[0] ?? '';
}

/* The foods in a meal. A tap on one opens the panel for its amount right under it, with Remove beside its name;
   there is one panel, so one food is open at a time. panel: its element, amount: what mountAmount made of it.
   show(box, parts, on) puts the foods [[food id, amount], ...] into box. on: { changed(n, amount), removed(n) },
   which keep them. */
export function mountParts({ panel, amount, getLog, span, button, badgeFor, shake }) {
  let shown = null; // { box, parts, on, open: which is open, or null }

  const setTexts = (row, [f, a]) => {
    const food = getFood(getLog(), f);
    row.querySelector('.food-amount').textContent = formatAmount(food, a);
    row.querySelector('.food-kcal').textContent = formatCalories(foodKcal(food, a));
  };

  function buildPart(part, n) {
    const row = span('meal-part', '');
    const food = getFood(getLog(), part[0]);
    const name = food.n;
    const main = button('meal-part-main', 'Meal Food', span('food-name', name), badgeFor(food), span('food-amount', ''), span('food-kcal', ''));
    row.append(main);
    setTexts(row, part);
    const isOpen = n === shown.open;
    main.setAttribute('aria-expanded', String(isOpen));
    main.addEventListener('click', () => toggle(n));
    if (!isOpen) return [row];
    row.classList.add('is-open');
    const remove = button('meal-part-remove', 'Remove Meal Food Button', 'Remove');
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.addEventListener('click', () => {
      close();
      shown.on.removed(n);
    });
    row.append(remove);
    return [row, panel];
  }

  function draw() {
    shown.box.replaceChildren(...shown.parts.flatMap(buildPart));
    panel.hidden = shown.open === null;
    if (shown.open !== null) amount.open(...shown.parts[shown.open]);
  }

  // False if what was typed is no amount
  function settle() {
    if (!shown || shown.open === null) return true;
    if (amount.take() !== null) return true;
    shake(amount.input);
    return false;
  }

  function close() {
    if (!shown || shown.open === null) return;
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    amount.close();
    shown.open = null;
  }

  function toggle(n) {
    if (!settle()) return;
    const isOpen = shown.open === n;
    close();
    if (!isOpen) shown.open = n;
    draw();
    if (!isOpen) panel.scrollIntoView({ block: 'nearest' });
  }

  return {
    show(box, parts, on, open = null) {
      close();
      shown = { box, parts, on, open };
      draw();
    },
    // Told by the panel as its number changes
    changed(a) {
      if (!shown || shown.open === null || shown.parts[shown.open][1] === a) return;
      const n = shown.open;
      shown.parts = shown.parts.map((part, i) => (i === n ? [part[0], a] : part));
      setTexts(shown.box.querySelectorAll('.meal-part')[n], shown.parts[n]);
      shown.on.changed(n, a);
    },
    settle,
    hide() {
      if (!shown) return;
      close();
      shown.box.replaceChildren();
      shown = null;
      panel.hidden = true;
    },
  };
}

/* The form: a name, the foods, found by searching or picked from the ones you log most, and how many portions they
   make. on: { find(query, max), usual() the foods logged most, amountOf(id), newFood(name), save(id, meal),
   remove(id), cancel() } */
export function mountMaker({ parts, getLog, span, button, on }) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    view: $('food-maker'),
    title: $('maker-title'),
    cancel: $('maker-cancel-btn'),
    remove: $('maker-delete-btn'),
    name: $('maker-name'),
    search: $('maker-search'),
    clear: $('maker-clear-btn'),
    list: $('maker-list'),
    whose: $('maker-for'),
    parts: $('maker-parts'),
    more: $('maker-more'),
    fewer: $('maker-fewer-btn'),
    count: $('maker-count'),
    further: $('maker-further-btn'),
    each: $('maker-each'),
    save: $('maker-save-btn'),
  };
  let draft = null; // { id of the meal being changed or null, name, parts, portions }
  let before = ''; // as it was opened, to tell whether anything was made or changed
  let shownMore = []; // the foods to add under the list: { id, a } or { make }

  const asText = () => JSON.stringify([ui.name.value.trim(), draft.parts, draft.portions]);

  function drawTotals() {
    const { portions, parts: foods } = draft;
    ui.count.textContent = `${portions} ${portions === 1 ? 'portion' : 'portions'}`;
    // The amounts are of all that was made, where an open meal shows those of the portions eaten
    ui.whose.textContent = `For ${portions} portions`;
    ui.whose.hidden = portions <= 1 || foods.length === 0;
    ui.fewer.disabled = portions <= 1;
    ui.further.disabled = portions >= MAX_PORTIONS;
    const kcal = formatCalories(Math.round(partsTotal(getLog(), foods).k / portions));
    ui.each.textContent = foods.length === 0 ? '' : `${kcal} kcal${portions > 1 ? ' each' : ''}`;
    ui.save.disabled = foods.length === 0;
    ui.name.placeholder = mealName(getLog(), foods) || 'Name';
  }

  function drawParts(open = null) {
    parts.show(ui.parts, draft.parts, {
      changed(n, a) {
        draft.parts = draft.parts.map((part, i) => (i === n ? [part[0], a] : part));
        drawTotals();
      },
      removed(n) {
        draft.parts = draft.parts.filter((_, i) => i !== n);
        drawParts();
        drawMore();
      },
    }, open);
    drawTotals();
  }

  // "100 rice" finds rice and takes its amount
  function readMore() {
    const query = ui.search.value.trim();
    if (query === '') return on.usual().filter((id) => !draft.parts.some(([f]) => f === id)).map((id) => ({ id, a: on.amountOf(id) }));
    const typed = parseTyped(query);
    const [part] = typed.length === 1 ? typed : [];
    const text = part?.text ?? query;
    const found = on.find(text, MAX_RESULTS).filter((id) => !isMeal(getFood(getLog(), id)));
    return [...found.map((id) => ({ id, a: part ? typedAmount(getFood(getLog(), id), part) : on.amountOf(id) })), { make: text }];
  }

  function drawMore() {
    const isFinding = ui.search.value.trim() !== '';
    ui.view.classList.toggle('is-finding', isFinding);
    shownMore = readMore();
    ui.more.replaceChildren(...shownMore.map(({ id, a, make }) => {
      if (make) return button('maker-more is-new', 'New Food Row', span('food-name', 'New food'), span('food-option-note', `“${make}”`));
      const food = getFood(getLog(), id);
      // Only the plus adds it, so a thumb can scroll and rest on the names
      const row = document.createElement('div');
      row.className = 'maker-more';
      const plus = button('maker-plus', 'Food For Meal', span('plus-circle', ''));
      plus.setAttribute('aria-label', `Add ${food.n}`);
      row.append(span('food-name', food.n), span('food-amount', isFinding ? formatAmount(food, a) : ''), plus);
      return row;
    }));
  }

  function clearSearch() {
    ui.search.value = '';
    drawMore();
  }

  function add(id, a) {
    if (!parts.settle()) return;
    const at = draft.parts.findIndex(([f]) => f === id);
    if (at < 0) draft.parts = [...draft.parts, [id, a]];
    ui.search.blur();
    clearSearch();
    drawParts(at < 0 ? draft.parts.length - 1 : at);
    drawMore();
    ui.parts.querySelector('.is-open')?.nextElementSibling.scrollIntoView({ block: 'nearest' });
  }

  function step(by) {
    draft.portions = Math.max(1, Math.min(MAX_PORTIONS, draft.portions + by));
    drawTotals();
  }

  function draw() {
    ui.title.textContent = draft.id ? 'Edit meal' : 'New meal';
    ui.remove.hidden = !draft.id;
    ui.name.value = draft.name;
    ui.search.value = '';
    ui.list.scrollTop = 0;
    drawParts();
    drawMore();
  }

  ui.more.addEventListener('click', (e) => {
    if (!e.target.closest('button')) return;
    const { id, a, make } = shownMore[[...ui.more.children].indexOf(e.target.closest('.maker-more'))];
    if (make) {
      if (parts.settle()) on.newFood(make);
    } else if (id) add(id, a);
  });
  ui.search.addEventListener('input', drawMore);
  ui.search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    // The first food found for "100 rice", as on the Add food screen; any other word is only looked up
    const [first] = shownMore;
    if (first?.id && parseTyped(ui.search.value.trim()).length === 1) add(first.id, first.a);
    else ui.search.blur();
  });
  ui.clear.addEventListener('click', () => {
    clearSearch();
    ui.search.focus({ preventScroll: true });
  });
  ui.name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') ui.name.blur();
  });
  ui.fewer.addEventListener('click', () => step(-1));
  ui.further.addEventListener('click', () => step(1));
  ui.cancel.addEventListener('click', () => on.cancel());
  ui.remove.addEventListener('click', () => on.remove(draft.id));
  ui.save.addEventListener('click', () => {
    if (draft.parts.length === 0 || !parts.settle()) return;
    on.save(draft.id, { name: ui.name.value.trim() || mealName(getLog(), draft.parts), parts: draft.parts, portions: draft.portions });
  });

  return {
    view: ui.view,
    // meal: { id, name, parts, portions }, or nothing for a new one. was: how it was before the changes in it
    open(meal = { id: null, name: '', parts: [], portions: 1 }, was = null) {
      draft = { ...meal };
      draw();
      before = was ?? asText();
    },
    isOpen: () => draft !== null,
    add,
    drawMore: () => draft && drawMore(),
    // Puts the form away. What was in it if anything was made or changed, else null
    close() {
      if (!draft) return null;
      const meal = { ...draft, name: ui.name.value.trim() };
      const isChanged = asText() !== before && draft.parts.length > 0;
      parts.hide();
      draft = null;
      return isChanged ? { meal, was: before } : null;
    },
  };
}
