// What a day held on the calendar brings up first: one button over the day, "Edit 24 Dec", or "Log 22 Dec" for a
// day with nothing in it. A tap on it, or the finger that held the day let go on it, opens the day's menu
// (day-menu.js), which grows out of it. app.js opens it and says what a tap does.
import { formatAxisDate, yearIfOld } from './scale-core.js';

const GAP = 12; // px between the day and its button
const TAKEN_MS = 140; // as .day-pop.is-taken in styles.css
const SIGNS = { log: 'M12 4.5v15M4.5 12h15', edit: 'M5.5 14.8L12 8.8L18.5 14.8' };

// Whether the button logs a day or changes it, and what it says. Food has its own page, so it doesn't count
export function readPop(entry, dateKey, todayKey) {
  const isLogged = ['weightKg', 'sleepHours', 'steps'].some((field) => typeof entry?.[field] === 'number');
  const day = dateKey === todayKey ? 'today' : `${formatAxisDate(dateKey)}${yearIfOld(dateKey, todayKey)}`;
  return isLogged ? { sign: 'edit', words: `Edit ${day}` } : { sign: 'log', words: `Log ${day}` };
}

// Where it stands: over the middle of its day, and never past the page's margins
export function placePop(middle, width, pageWidth, margin) {
  return Math.max(margin, Math.min(pageWidth - margin - width, middle - width / 2));
}

/* pop: the #day-pop button; page: the calendar page it stands on */
export function mountDayPop(pop, page) {
  const words = pop.querySelector('span');
  const path = pop.querySelector('path');
  let cell = null; // the day it is open for
  let takenTimer = 0;

  function endTaken() {
    clearTimeout(takenTimer);
    pop.classList.remove('is-taken');
  }

  function close() {
    if (!cell) return;
    cell.classList.remove('is-lifted');
    cell = null;
    pop.classList.remove('is-open');
    pop.inert = true;
  }

  return {
    close,
    isOpen: () => cell !== null,
    open(tile, { sign, words: text }) {
      close();
      endTaken();
      cell = tile;
      words.textContent = text;
      path.setAttribute('d', SIGNS[sign]);
      const [pageBox, box] = [page.getBoundingClientRect(), tile.getBoundingClientRect()];
      const x = (box.left + box.right) / 2 - pageBox.left;
      const left = Math.round(placePop(x, pop.offsetWidth, pageBox.width, 16));
      // From the middle of the day: the press has made its tile smaller
      const top = Math.round((box.top + box.bottom) / 2 - pageBox.top - tile.offsetHeight / 2 - GAP - pop.offsetHeight);
      Object.assign(pop.style, { left: `${left}px`, top: `${Math.max(0, top)}px`, transformOrigin: `${Math.round(x - left)}px calc(100% + ${GAP}px)` });
      pop.inert = false;
      pop.classList.add('is-open');
      tile.classList.add('is-lifted');
    },
    // It was tapped: it fades where it is, as the menu grows from there. Returns its day's tile and its box
    take() {
      const taken = { cell, box: pop.getBoundingClientRect() };
      pop.classList.add('is-taken');
      takenTimer = setTimeout(endTaken, TAKEN_MS + 60);
      close();
      return taken;
    },
  };
}
