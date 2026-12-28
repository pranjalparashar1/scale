// The whole year as twelve small months, each day a square in the calendar's colours, and the zoom between it and
// a month. The calendar page and the small calendar (day-picker.js) both use it, so that they act alike.
import { buildCalendarMonth } from './scale-core.js';

const SHORT_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR_ZOOM = { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };

// The earliest year to go back to: the first with anything logged, or the one the month in view is in
export function firstYear(entries, viewed) {
  return Object.keys(entries).reduce((first, day) => Math.min(first, Number(day.slice(0, 4))), viewed);
}

const countText = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function createMonth(name, m) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'year-month';
  btn.dataset.month = String(m);
  btn.dataset.part = 'Year Month';
  const label = document.createElement('span');
  label.className = 'year-month-name';
  label.textContent = name;
  const days = document.createElement('span');
  days.className = 'year-days';
  days.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 42; i += 1) days.appendChild(document.createElement('span'));
  btn.append(label, days);
  return btn;
}

/* Draws the year into grid and gives back its cells. viewed: the month the zoom came from, or null in another year.
   last: the latest day there is to choose; the months after it can't be tapped */
export function fillYear(grid, { entries, year, viewed, today, last = today, calorieTarget, sleepTargetHours, stepsTarget, view = 'calories' }) {
  if (grid.childElementCount !== 12) grid.replaceChildren(...SHORT_MONTH_NAMES.map(createMonth));
  const isSleep = view === 'sleep';
  const isSteps = view === 'steps';
  const yearCells = [];
  for (let m = 0; m < 12; m += 1) {
    const btn = grid.children[m];
    const cal = buildCalendarMonth(entries, year, m, today, calorieTarget, sleepTargetHours, stepsTarget);
    yearCells.push(...cal.cells);
    const found = { met: 0, missed: 0, under: 0, on: 0, over: 0, none: 0, reached: 0, short: 0 };
    cal.cells.forEach((cell, i) => {
      const isLater = cell.dateKey > last;
      const status = !cell.inMonth || isLater || isSteps ? 'none' : isSleep ? cell.sleepStatus : cell.status;
      const colour = isLater ? null : isSteps ? cell.stepsColour : isSleep ? cell.sleepColour : cell.calorieColour;
      if (isSteps && cell.inMonth && !isLater && cell.steps !== null) found[cell.steps >= stepsTarget ? 'reached' : 'short'] += 1;
      found[status] += 1;
      const day = btn.lastElementChild.children[i];
      day.style.backgroundColor = colour ?? '';
      day.className = [
        !cell.inMonth && 'is-out',
        isLater && 'is-future',
        status === 'met' && 'is-met',
        status === 'missed' && !colour && 'is-over',
        cell.isToday && 'is-today',
      ].filter(Boolean).join(' ');
    });
    const isFuture = cal.cells.find((cell) => cell.inMonth).dateKey > last;
    btn.disabled = isFuture;
    btn.classList.toggle('is-viewed', m === viewed);
    const counts = isSteps ? `${countText(found.reached, 'day')} reached the target, ${found.short} short` : isSleep
      ? `${countText(found.met, 'night')} reached the target, ${found.missed} short`
      : `${countText(found.on, 'day')} on target, ${found.under} under, ${found.over} over`;
    btn.setAttribute('aria-label', isFuture ? cal.title : `${cal.title}, ${counts}`);
  }
  return yearCells;
}

/* month: the element that holds a month, with its grid of days in it. year: the grid fillYear draws into, beside month
   in the same box. isYear(): whether the year is what stays when the zoom is over */
export function createYearZoom({ month, days, year, isYear, reduceMotion }) {
  const box = month.parentElement;
  let playing = []; // the zoom's animations

  function stop() {
    playing.forEach((a) => a.cancel());
    playing = [];
    box.classList.remove('is-zooming');
    box.querySelector('.year-old')?.remove();
  }

  function settle() {
    box.classList.remove('is-zooming');
    month.style.visibility = '';
    year.hidden = !isYear();
  }

  // Moves and scales the month so its grid lies over the small month in the year, or the year so
  // that small month lies over the grid; the zoom runs from one to the other
  function frames(m) {
    const grid = days.getBoundingClientRect();
    const monthBox = month.getBoundingClientRect();
    const yearBox = year.getBoundingClientRect();
    const small = year.children[m].lastElementChild.getBoundingClientRect();
    const k = small.width / grid.width;
    return {
      monthOrigin: `${grid.left - monthBox.left}px ${grid.top - monthBox.top}px`,
      yearOrigin: `${small.left - yearBox.left}px ${small.top - yearBox.top}px`,
      monthAway: `translate(${small.left - grid.left}px, ${small.top - grid.top}px) scale(${k})`,
      yearAway: `translate(${grid.left - small.left}px, ${grid.top - small.top}px) scale(${1 / k})`,
    };
  }

  return {
    play(m, opening) {
      stop();
      if (reduceMotion() || !year.animate) {
        settle();
        return;
      }
      year.hidden = false;
      const f = frames(m);
      const monthFrames = [{ transform: f.monthAway, opacity: 0 }, { transform: 'none', opacity: 1 }];
      const yearFrames = [{ transform: 'none', opacity: 1 }, { transform: f.yearAway, opacity: 0 }];
      if (opening) {
        monthFrames.reverse();
        yearFrames.reverse();
      }
      // Both stay seen while they cross, whichever is going away
      box.classList.add('is-zooming');
      month.style.visibility = 'visible';
      month.style.transformOrigin = f.monthOrigin;
      year.style.transformOrigin = f.yearOrigin;
      const zoom = [month.animate(monthFrames, YEAR_ZOOM), year.animate(yearFrames, YEAR_ZOOM)];
      playing = zoom;
      zoom[0].onfinish = () => {
        if (playing !== zoom) return;
        playing = [];
        settle();
      };
    },
    // At once, with no zoom
    end() {
      stop();
      settle();
    },
  };
}
