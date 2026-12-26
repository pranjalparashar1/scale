// The small calendar that opens from a day's name: one month in the colours of the calendar page, and a tap on a
// day chooses it. It is a menu like the others (.drop in styles.css), so attachDropdown opens and closes it.
import { buildCalendarMonth, formatCalories, formatShortDate } from './scale-core.js';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SLIDE = { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };
const SLIDE_GAP = 24; // px between the month that leaves and the one that comes

/* root: a .drop with its button and an empty .drop-list. app: what mountFood was given.
   shown(): the day the name stands for. onPick(day): another day was tapped. last(): the latest day there is to choose */
export function attachDayPicker(root, { app, shown, onPick, last = app.todayKey }) {
  const list = root.querySelector('.drop-list');
  let year = 0;
  let month = 0;

  const make = (tag, className, text = '') => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };

  const title = make('div', 'day-picker-title');
  title.setAttribute('aria-live', 'polite');
  const arrow = (dir, label, points) => {
    const button = make('button', 'day-picker-arrow');
    button.type = 'button';
    button.dataset.part = 'Day Picker Arrow';
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${points}" /></svg>`;
    button.addEventListener('click', () => {
      const first = new Date(year, month + dir, 1);
      year = first.getFullYear();
      month = first.getMonth();
      slide(dir, draw);
    });
    return button;
  };
  const before = arrow(-1, 'Previous month', '15 18 9 12 15 6');
  const after = arrow(1, 'Next month', '9 18 15 12 9 6');
  const head = make('div', 'day-picker-head');
  head.append(title, before, after);
  const weekdays = make('div', 'day-picker-weekdays');
  weekdays.setAttribute('aria-hidden', 'true');
  weekdays.append(...WEEKDAYS.map((day) => make('span', '', day)));
  const grid = make('div', 'day-picker-grid');
  const body = make('div', 'day-picker-body');
  body.append(weekdays, grid);
  list.append(head, body);

  /* The dates leave to one side as the next ones follow from the other, once change() has put them in.
     Another tap on the way carries on from where they are */
  function slide(dir, change) {
    const from = new DOMMatrix(getComputedStyle(grid).transform).m41;
    const old = grid.cloneNode(true);
    endSlide();
    change();
    if (app.reduceMotion() || !grid.animate) return;
    old.classList.add('is-leaving');
    old.setAttribute('aria-hidden', 'true');
    old.inert = true;
    grid.after(old);
    const way = dir * (body.clientWidth + SLIDE_GAP);
    const move = (el, start, end) => el.animate([{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }], SLIDE);
    move(old, from, -way).onfinish = () => old.remove();
    move(grid, from + way, 0);
    title.animate([{ opacity: 0.35, transform: `translateX(${dir * 9}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }

  function endSlide() {
    grid.getAnimations?.().forEach((a) => a.cancel());
    body.querySelector('.is-leaving')?.remove();
  }

  function buildDay(cell) {
    const button = make('button', 'day-picker-day', String(cell.dayNumber));
    button.type = 'button';
    button.dataset.part = 'Day Picker Day';
    button.dataset.day = cell.dateKey;
    button.disabled = cell.dateKey > last();
    if (!button.disabled) {
      button.style.backgroundColor = cell.calorieColour ?? '';
      button.classList.toggle('is-on', cell.status === 'on');
      button.classList.toggle('is-off', cell.status === 'under' || cell.status === 'over');
    }
    button.classList.toggle('is-today', cell.isToday);
    if (cell.dateKey === shown()) button.setAttribute('aria-current', 'date');
    button.setAttribute('aria-label', `${formatShortDate(cell.dateKey)}, ${cell.calories === null ? 'not logged' : `${formatCalories(cell.calories)} kcal, ${cell.status} target`}`);
    return button;
  }

  function draw() {
    const today = app.todayKey();
    const { cells, title: name } = buildCalendarMonth(app.persisted.entries, year, month, today, app.persisted.settings.calorieTarget);
    const days = cells.filter((cell) => cell.inMonth);
    title.textContent = name.replace(` ${today.slice(0, 4)}`, '');
    after.disabled = days.at(-1).dateKey >= last();
    grid.replaceChildren(...days.map(buildDay));
    grid.firstElementChild.style.gridColumnStart = cells.indexOf(days[0]) + 1;
  }

  const menu = app.attachDropdown(root, {
    onToggle(isOpen) {
      if (!isOpen) return;
      year = Number(shown().slice(0, 4));
      month = Number(shown().slice(5, 7)) - 1;
      endSlide();
      draw();
    },
  });

  grid.addEventListener('click', (e) => {
    const { day } = e.target.closest('button')?.dataset ?? {};
    if (!day) return;
    menu.close();
    if (day !== shown()) onPick(day);
  });
}
