// The small calendar that opens from a day's name: one month in the colours of the calendar page, and a tap on a
// day chooses it. A tap on the month's name shows the year, as on the calendar page. It is a menu like the others (.drop in styles.css), so attachDropdown opens and closes it.
import { buildCalendarMonth, formatCalories, formatShortDate } from './scale-core.js';
import { createYearZoom, fillYear, firstYear } from './year-grid.js';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SLIDE = { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };
const SLIDE_GAP = 24; // px between the month that leaves and the one that comes

/* root: a .drop with its button and an empty .drop-list. app: what mountFood was given.
   shown(): the day the name stands for. onPick(day): another day was tapped. last(): the latest day there is to choose */
export function attachDayPicker(root, { app, shown, onPick, last = app.todayKey }) {
  const list = root.querySelector('.drop-list');
  let year = 0;
  let month = 0;
  let yearShown = null; // the year in view, or null while a month is

  const make = (tag, className, text = '') => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };

  const title = make('button', 'day-picker-title');
  title.type = 'button';
  title.dataset.part = 'Day Picker Title';
  title.setAttribute('aria-live', 'polite');
  const arrow = (dir, points) => {
    const button = make('button', 'day-picker-arrow');
    button.type = 'button';
    button.dataset.part = 'Day Picker Arrow';
    button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${points}" /></svg>`;
    button.addEventListener('click', () => {
      if (yearShown !== null) {
        zoom.end();
        slide(yearGrid, dir, () => {
          yearShown += dir;
          draw();
        });
        return;
      }
      const first = new Date(year, month + dir, 1);
      year = first.getFullYear();
      month = first.getMonth();
      zoom.end();
      slide(grid, dir, draw);
    });
    return button;
  };
  const before = arrow(-1, '15 18 9 12 15 6');
  const after = arrow(1, '9 18 15 12 9 6');
  const head = make('div', 'day-picker-head');
  head.append(title, before, after);
  const weekdays = make('div', 'day-picker-weekdays');
  weekdays.setAttribute('aria-hidden', 'true');
  weekdays.append(...WEEKDAYS.map((day) => make('span', '', day)));
  const grid = make('div', 'day-picker-grid');
  const monthBox = make('div', 'day-picker-month');
  monthBox.append(weekdays, grid);
  const yearGrid = make('div', 'year-grid');
  yearGrid.dataset.part = 'Year Grid';
  yearGrid.hidden = true;
  const body = make('div', 'day-picker-body');
  body.append(monthBox, yearGrid);
  list.append(head, body);
  const zoom = createYearZoom({
    month: monthBox,
    days: grid,
    year: yearGrid,
    isYear: () => yearShown !== null,
    reduceMotion: app.reduceMotion,
  });

  function setYear(shownYear) {
    yearShown = shownYear;
    list.classList.toggle('is-year', yearShown !== null);
    monthBox.inert = yearShown !== null;
    yearGrid.inert = yearShown === null; // it still shows while it zooms away
  }

  function openYear() {
    endSlide();
    setYear(year);
    yearGrid.hidden = false;
    draw();
    zoom.play(month, true);
  }

  function closeYear(toYear, toMonth) {
    const from = yearShown;
    endSlide();
    setYear(null);
    year = toYear;
    month = toMonth;
    draw();
    if (from === year) {
      zoom.play(month, false);
      return;
    }
    // Another year is in view, so the month fades in where the year was
    zoom.end();
    if (!app.reduceMotion()) monthBox.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }

  /* The dates, or the months of a year, leave to one side as the next ones follow from the other, once change() has put them in.
     Another tap on the way carries on from where they are */
  function slide(el, dir, change) {
    const from = new DOMMatrix(getComputedStyle(el).transform).m41;
    const old = el.cloneNode(true);
    endSlide();
    change();
    if (app.reduceMotion() || !el.animate) return;
    old.classList.add('is-leaving');
    old.setAttribute('aria-hidden', 'true');
    old.inert = true;
    el.after(old);
    const way = dir * (body.clientWidth + SLIDE_GAP);
    const move = (part, start, end) => part.animate([{ transform: `translateX(${start}px)` }, { transform: `translateX(${end}px)` }], SLIDE);
    move(old, from, -way).onfinish = () => old.remove();
    move(el, from + way, 0);
    title.animate([{ opacity: 0.35, transform: `translateX(${dir * 9}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }

  function endSlide() {
    for (const el of [grid, yearGrid]) el.getAnimations?.().forEach((a) => a.cancel());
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

  function drawYear(today) {
    fillYear(yearGrid, {
      entries: app.persisted.entries,
      year: yearShown,
      viewed: yearShown === year ? month : null,
      today,
      last: last(),
      calorieTarget: app.dayTarget,
    });
    title.textContent = String(yearShown);
    title.setAttribute('aria-label', `${yearShown}, back to ${buildCalendarMonth({}, year, month, today).title}`);
    before.setAttribute('aria-label', 'Previous year');
    after.setAttribute('aria-label', 'Next year');
    before.disabled = yearShown <= firstYear(app.persisted.entries, year);
    after.disabled = yearShown >= Number(last().slice(0, 4));
  }

  function draw() {
    const today = app.todayKey();
    if (yearShown !== null) {
      drawYear(today);
      return;
    }
    const { cells, title: name } = buildCalendarMonth(app.persisted.entries, year, month, today, app.dayTarget);
    const days = cells.filter((cell) => cell.inMonth);
    title.textContent = name.replace(` ${today.slice(0, 4)}`, '');
    title.setAttribute('aria-label', `${name}, show the whole year`);
    before.setAttribute('aria-label', 'Previous month');
    after.setAttribute('aria-label', 'Next month');
    before.disabled = false;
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
      setYear(null);
      zoom.end();
      draw();
    },
  });

  title.addEventListener('click', () => {
    if (yearShown !== null) closeYear(year, month);
    else openYear();
  });

  yearGrid.addEventListener('click', (e) => {
    const picked = e.target.closest('.year-month');
    if (picked && !picked.disabled && yearShown !== null) closeYear(yearShown, Number(picked.dataset.month));
  });

  grid.addEventListener('click', (e) => {
    const { day } = e.target.closest('button')?.dataset ?? {};
    if (!day) return;
    menu.close();
    if (day !== shown()) onPick(day);
  });
}
