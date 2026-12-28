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
   there is one panel, so one food is open at a time. panel: its element, amount: what mountAmount made of it, keep: the
   button under the ruler, which closes it.
   show(box, parts, on) puts the foods [[food id, amount], ...] into box. on: { changed(n, amount), removed(n),
   added(id, amount) }, which keep them. offer(row, id, amount) opens the same panel under the row of a food that isn't
   in the meal; the button then says "Add to meal", and nothing else puts it in. opened(kind) is told what is open:
   'part', 'new' or null. */
export function mountParts({ panel, amount, keep, getLog, span, button, badgeFor, shake, opened }) {
  let shown = null; // { box, parts, on, open: which is open, or null }
  let offered = null; // { row, id, a }: the food that isn't in the meal yet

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
    setKind();
  }

  function setKind() {
    const kind = offered ? 'new' : shown?.open != null ? 'part' : null;
    keep.textContent = offered ? 'Add to meal' : 'Done';
    keep.classList.toggle('is-grey', !offered);
    opened(kind);
  }

  // False if what was typed is no amount
  function settle() {
    if (!shown || (shown.open === null && !offered)) return true;
    if (amount.take() !== null) return true;
    shake(amount.input);
    return false;
  }

  function close() {
    if (!shown || (shown.open === null && !offered)) return;
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    amount.close();
    shown.open = null;
    offered?.row.classList.remove('is-open');
    offered = null;
  }

  // Away with a food that was offered, which is then not in the meal
  function dropOffer() {
    if (!offered) return;
    close();
    panel.hidden = true;
    setKind();
  }

  function toggle(n) {
    if (!settle()) return;
    const isOpen = shown.open === n;
    close();
    if (!isOpen) shown.open = n;
    draw();
    if (!isOpen) panel.scrollIntoView({ block: 'nearest' });
  }

  keep.addEventListener('click', () => {
    if (!offered) {
      toggle(shown.open);
      return;
    }
    if (!settle()) return;
    const { id, a } = offered;
    dropOffer();
    shown.on.added(id, a);
  });

  return {
    offer(row, id, a) {
      close();
      draw();
      offered = { row, id, a };
      row.classList.add('is-open');
      row.after(panel);
      panel.hidden = false;
      amount.open(id, a);
      setKind();
    },
    dropOffer,
    isOffered: (row) => offered !== null && (!row || offered.row === row),
    show(box, parts, on, open = null) {
      close();
      shown = { box, parts, on, open };
      draw();
    },
    // Told by the panel as its number changes
    changed(a) {
      if (offered) offered.a = a;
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
      setKind();
    },
  };
}

/* The form: a name, the foods, found by searching or picked from the ones you log most, and how many portions they
   make. on: { find(query, max), usual() the foods logged most, amountOf(id), newFood(name), save(id, meal),
   remove(id), cancel() } */
export function mountMaker({ parts, getLog, span, button, newFoodButton, reduceMotion, on }) {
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
    ui.count.textContent = `Makes ${portions} ${portions === 1 ? 'portion' : 'portions'}`;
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
      added: add,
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
      const row = document.createElement('div');
      row.className = 'maker-more';
      if (make) {
        row.classList.add('is-new');
        row.append(newFoodButton(make));
        return row;
      }
      const food = getFood(getLog(), id);
      // Only the plus adds it, so a thumb can scroll and rest on the names
      const plus = button('maker-plus', 'Food For Meal', span('plus-circle', ''));
      plus.setAttribute('aria-label', `Set how much ${food.n} to add`);
      row.append(span('food-name', food.n), span('food-amount', isFinding ? formatAmount(food, a) : ''), plus);
      return row;
    }));
  }

  function clearSearch() {
    ui.search.value = '';
    drawMore();
  }

  // The plus of a food only opens its ruler, right under it; "Add to meal" puts it in. The plus is a cross meanwhile,
  // and that or the food's name closes it. One found that is in the meal already opens there
  function offer(n) {
    const { id, a } = shownMore[n];
    const row = ui.more.querySelectorAll('.maker-more')[n];
    if (parts.isOffered(row)) {
      parts.dropOffer();
      return;
    }
    if (!parts.settle()) return;
    ui.search.blur();
    const at = draft.parts.findIndex(([f]) => f === id);
    if (at < 0) {
      parts.offer(row, id, a);
      row.querySelector('.maker-plus').setAttribute('aria-label', 'Close without adding');
    } else {
      clearSearch();
      drawParts(at);
    }
    reveal();
  }

  // The open food whole, with the button under its ruler; if there is no room for both, the button and the ruler.
  // With none open but the keyboard up for the search, that goes to the top once a long meal has pushed it down
  function reveal() {
    const row = ui.list.querySelector('.is-open');
    if (!row) {
      const down = ui.search.getBoundingClientRect().top - ui.list.getBoundingClientRect().top;
      if (document.activeElement === ui.search && down > ui.list.clientHeight / 2) ui.list.scrollTop += down - 8;
      return;
    }
    row.scrollIntoView({ block: 'nearest' });
    row.nextElementSibling.scrollIntoView({ block: 'nearest' });
  }

  // Seen landing among the meal's foods. One that is there already takes the new amount
  function add(id, a) {
    const at = draft.parts.findIndex(([f]) => f === id);
    draft.parts = at < 0 ? [...draft.parts, [id, a]] : draft.parts.map((part, n) => (n === at ? [id, a] : part));
    clearSearch();
    drawParts();
    const row = ui.parts.children[at < 0 ? draft.parts.length - 1 : at];
    row.scrollIntoView({ block: 'nearest' });
    if (!reduceMotion()) row.animate?.([{ opacity: 0, transform: 'translate3d(0, 14px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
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
    const row = e.target.closest('.maker-more');
    if (!row || !(e.target.closest('button') || parts.isOffered(row))) return;
    const n = [...ui.more.querySelectorAll('.maker-more')].indexOf(row);
    if (!shownMore[n].make) offer(n);
    else if (parts.settle()) on.newFood(shownMore[n].make);
  });
  ui.search.addEventListener('focus', parts.dropOffer);
  ui.search.addEventListener('input', drawMore);
  ui.search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    // The first food found for "100 rice", as on the Add food screen; any other word is only looked up
    const [first] = shownMore;
    if (first?.id && parseTyped(ui.search.value.trim()).length === 1) offer(0);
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
    drawMore: () => draft && !parts.isOffered() && drawMore(),
    reveal,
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
