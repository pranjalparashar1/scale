// The menu of a day on the calendar, which is also its form: a row each for the weight, the sleep and the
// calories, set by sliding it sideways or, after a tap, in its own place under it, and a row with the
// day's two photos. app.js opens and closes it,
// saves, and passes in what the two share, so the two files never import each other.
import { createNightStrip } from './night-strip.js';
import { DIAL_GLIDE_MS, MINUTES_PER_DAY, clockMarkup, detentRaw, detentValue, dialGain, formatCalories, formatClock, formatRelativeDay, formatSleep, formatWeight, getSleepTimes, getStartingValue, minutesAsleep } from './scale-core.js';

const LINE_PX = 8; // between two lines of the ruler
export const HOLD = 22 / LINE_PX; // lines of finger travel to leave the value the menu opened with
const SLIDE_PX = 8; // sideways before a touch on a row becomes a slide
const GAP = 10; // px between the day and its menu
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const SAID_MS = 4000; // how long the top says what was saved, with Undo beside it

/* The rules, with no DOM. A place on a ruler is counted in lines, and one line is a step of the reading. */

const wrapClock = (minutes) => ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
const time = { kind: 'sleep', tall: 12, middle: 6, min: -Infinity, max: Infinity, value: (at) => wrapClock(Math.round(at * 5)), place: (minutes) => minutes / 5, label: (minutes) => formatClock(minutes).replace(':00', '') };
export const RULERS = {
  weight: { kind: 'weight', tall: 10, middle: 5, min: 2000, max: 40000, value: (at) => Math.round(at) / 100, place: (kg) => Math.round(kg * 100), label: (kg) => kg.toFixed(1) },
  calories: { kind: 'calories', tall: 10, middle: 5, min: 0, max: 2500, value: (at) => Math.round(at * 10), place: (kcal) => kcal / 10, label: formatCalories },
  bed: time,
  wake: time,
};

// The line a place stands for. The value it opened with need not be on a line: 2,045 kcal stays 2,045
export function lineAt(at, anchor, min, max) {
  if (at === anchor) return anchor;
  if (at <= min) return min; // the foods logged, which need not add up to a line either
  return Math.max(min, Math.min(max, Math.round(at)));
}

const FIELDS = { weight: 'weightKg', sleep: 'sleepHours', calories: 'calories' };
export const isLogged = (entry, kind) => typeof entry?.[FIELDS[kind]] === 'number';

// What the rows show: the day's own reading, or else the last one, and which of them were ever logged
export function readDay(entries, dateKey, { sleepTarget, calorieTarget }) {
  const last = (kind) => getStartingValue(entries, FIELDS[kind], dateKey);
  return {
    values: { weight: last('weight') ?? 74, calories: last('calories') ?? calorieTarget, ...getSleepTimes(entries, dateKey, sleepTarget) },
    isKnown: { weight: last('weight') !== null, calories: last('calories') !== null, sleep: last('sleep') !== null },
  };
}

// What to store for a row, or null for a night with no sleep in it
export function patchFor(kind, { weight, calories, bed, wake }) {
  if (kind === 'weight') return { weightKg: weight };
  if (kind === 'calories') return { calories };
  const asleep = minutesAsleep(bed, wake);
  return asleep === 0 ? null : { sleepHours: Math.round((asleep / 60) * 100) / 100, sleepBed: bed, sleepWake: wake };
}

/* The ruler, drawn on a canvas under a yellow needle. on.changed(value) is called as another line comes
   under the needle, on.rested() once a finger has let go and the ruler stands still. */
function createRuler(canvas, on) {
  let ruler = RULERS.weight;
  let [min, max] = [0, 0];
  let anchor = 0;
  let place = 0;
  let shown = 0; // the line under the needle
  let frame = 0; // the glide's animation frame
  let rest = 0; // where it will end
  let drag = null; // { x, t, speed, raw, samples: [{ t, place }] }

  function draw() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w) return;
    const scale = Math.min(3, window.devicePixelRatio || 1);
    const [pxW, pxH] = [Math.round(w * scale), Math.round(h * scale)];
    if (canvas.width !== pxW || canvas.height !== pxH) Object.assign(canvas, { width: pxW, height: pxH });
    const c = canvas.getContext('2d');
    const { color, fontFamily } = getComputedStyle(canvas);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, w, h);
    c.textAlign = 'center';
    c.font = `600 11px ${fontFamily}`;
    const reach = w / 2 / LINE_PX + ruler.tall;
    for (let n = Math.ceil(Math.max(min, place - reach)); n <= Math.min(max, place + reach); n += 1) {
      const x = w / 2 + (n - place) * LINE_PX;
      const fade = Math.max(0, Math.min(1, Math.min(x, w - x) / 44)); // into the menu at both ends
      const [tall, light] = n % ruler.tall === 0 ? [24, 0.85] : n % ruler.middle === 0 ? [17, 0.5] : [11, 0.28];
      c.fillStyle = `rgba(255, 255, 255, ${light * fade})`;
      c.fillRect(x - 0.75, 0, 1.5, tall);
      if (tall < 24) continue;
      c.fillStyle = `rgba(255, 255, 255, ${0.5 * fade})`;
      c.fillText(ruler.label(ruler.value(n)), x, 42);
    }
    const dot = w / 2 + (anchor - place) * LINE_PX;
    if (dot > 8 && dot < w - 8) {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(dot, 30, 2.5, 0, 2 * Math.PI);
      c.fill();
    }
    c.fillStyle = color;
    c.fillRect(w / 2 - 1.5, 0, 3, 26);
  }

  // Returns whether another line is under the needle now, which is when the phone ticks
  function moveTo(to) {
    place = to === anchor ? to : Math.max(min, Math.min(max, to));
    draw();
    const line = lineAt(place, anchor, min, max);
    if (line === shown) return false;
    shown = line;
    on.changed(ruler.value(line));
    return true;
  }

  // Ends a glide where it was going to rest
  function settle() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    moveTo(rest);
    on.rested();
  }

  return {
    settle,
    // name: which ruler; opened: the value the menu opened with, where it holds and has its dot
    show(name, value, opened, least) {
      settle();
      ruler = RULERS[name];
      [min, max] = [least === undefined ? ruler.min : ruler.place(least), ruler.max];
      anchor = ruler.place(opened);
      place = ruler.place(value);
      shown = place;
      draw();
    },
    begin(x) {
      const now = performance.now();
      drag = { x, t: now, speed: 0, raw: detentRaw(place, anchor, HOLD), samples: [{ t: now, place }] };
    },
    move(x, haptics) {
      const now = performance.now();
      const dx = x - drag.x;
      drag.speed += (Math.abs(dx) / Math.max(1, now - drag.t) - drag.speed) * 0.5;
      drag.raw = Math.max(min - HOLD, Math.min(max + HOLD, drag.raw - (dx / LINE_PX) * dialGain(drag.speed)));
      Object.assign(drag, { x, t: now });
      if (moveTo(detentValue(drag.raw, anchor, HOLD))) haptics.tick();
      drag.samples = [...drag.samples.filter((s) => now - s.t <= 80), { t: now, place }];
    },
    // Let go: carries on at the finger's speed and slows to rest exactly on a line
    end(isCancelled) {
      const [a, b] = [drag.samples[0], drag.samples.at(-1)];
      drag = null;
      const isMoving = !isCancelled && b.t > a.t && performance.now() - b.t < 60;
      const speed = isMoving ? (b.place - a.place) / (b.t - a.t) : 0;
      const from = place;
      rest = lineAt(from + speed * DIAL_GLIDE_MS, anchor, min, max);
      // An ease-out cubic starts at 3 x its average speed: timed so it starts at the finger's speed
      const ms = Math.max(140, Math.min(1000, speed ? (3 * Math.abs(rest - from)) / Math.abs(speed) : 140));
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.max(0, Math.min(1, (now - t0) / ms));
        if (t === 1) {
          settle();
          return;
        }
        moveTo(from + (rest - from) * (1 - (1 - t) ** 3));
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    },
  };
}

/* menu: the #day-menu element; page: the calendar page it stands on.
   app: what app.js shares, see where it is mounted. */
export function mountDayMenu(menu, page, app) {
  const title = menu.querySelector('.day-menu-title');
  const undoBtn = menu.querySelector('.day-menu-undo');
  const big = menu.querySelector('.day-menu-reading b');
  const rows = [...menu.querySelectorAll('.day-row[data-kind]:not(.is-photos)')];
  const photoBtns = [...menu.querySelectorAll('.day-photo')];
  const ground = menu.querySelector('.day-menu-ground');
  const reading = menu.querySelector('.day-menu-reading');
  const panels = Object.fromEntries([...menu.querySelectorAll('.day-panel')].map((el) => [el.dataset.panel, el]));
  const partOf = (name) => menu.querySelector(`[data-at="${name}"]`);

  let day = null; // the day it is open for
  let cell = null; // and its tile
  let values = null; // { weight, calories, bed, wake } as the rows show them
  let opened = null; // the same when the menu opened
  let isKnown = null;
  let touch = null; // the finger on a row: { x, y, name of the ruler it slides, isOff }
  let live = null; // the ruler in view: 'weight', 'calories', 'bed' or 'wake'
  let hasMoved = false; // whether the slide brought another value
  let openKind = null; // the row that is open
  let spot = null; // where the day is on the page: { x, y, reach, isAbove, top }
  let undo = null; // takes the last save back, while the top offers it
  let said = ''; // what the top says was saved
  let saidTimer = 0;

  const say = {
    weight: () => formatWeight(values.weight),
    calories: () => `${formatCalories(values.calories)} kcal`,
    sleep: () => formatSleep(minutesAsleep(values.bed, values.wake) / 60),
  };

  const ruler = createRuler(menu.querySelector('canvas'), {
    changed(value) {
      hasMoved = true;
      values[live] = value;
      renderReading();
      renderRow(RULERS[live].kind);
    },
    rested() {
      const { kind } = RULERS[live];
      live = null;
      renderLive();
      if (hasMoved) save(kind);
      else render();
    },
  });

  const strip = createNightStrip(menu.querySelector('.night-strip'), { ...app, sleepTarget: () => app.targets().sleepTarget }, {
    moved(bed, wake, part) {
      Object.assign(values, { bed, wake });
      for (const name of ['bed', 'wake']) partOf(name).classList.toggle('is-live', part === name || part === 'both');
      renderRow('sleep');
    },
    rested(isMoved) {
      for (const name of ['bed', 'wake']) partOf(name).classList.remove('is-live');
      if (isMoved) save('sleep');
    },
  });

  function renderReading() {
    const { kind } = RULERS[live];
    if (kind === 'sleep') big.innerHTML = `${clockMarkup(values[live])}, ${say.sleep()}`;
    else big.textContent = say[kind]();
  }

  // The number and ruler over the row being slid; the other rows step back
  function renderLive() {
    menu.classList.toggle('is-live', live !== null);
    for (const row of rows) row.classList.toggle('is-live', live !== null && row.dataset.kind === RULERS[live].kind);
    for (const name of Object.keys(RULERS)) partOf(name).classList.toggle('is-live', name === live);
  }

  function renderRow(kind) {
    const row = rows.find((r) => r.dataset.kind === kind);
    const logged = isLogged(app.entries()[day], kind);
    row.classList.toggle('is-new', !logged);
    if (kind === 'sleep') {
      partOf('bed').innerHTML = clockMarkup(values.bed);
      partOf('wake').innerHTML = clockMarkup(values.wake);
    } else {
      partOf(kind).textContent = logged || isKnown[kind] || live === kind ? say[kind]() : 'Not logged';
    }
    const name = row.querySelector('.day-row-name').textContent;
    const text = kind === 'sleep' ? `${formatClock(values.bed)} to ${formatClock(values.wake)}, ${say.sleep()}` : partOf(kind).textContent;
    row.querySelector('.day-row-open').setAttribute('aria-label', `${name}, ${logged ? text : 'not logged'}. Edit`);
    const add = row.querySelector('.day-row-log');
    add.hidden = logged || !isKnown[kind];
    add.setAttribute('aria-label', `Log ${name.toLowerCase()} as ${text}`);
  }

  function renderTitle() {
    title.textContent = said || formatRelativeDay(day, app.todayKey());
    undoBtn.hidden = !undo;
  }

  function renderPhotos() {
    if (!day) return;
    for (const btn of photoBtns) {
      const state = app.photoState(btn.dataset.kind, day);
      const isFresh = btn.dataset.state === 'saving' || btn.dataset.state === 'empty';
      if (btn.dataset.state === state) continue;
      btn.dataset.state = state;
      const name = btn.querySelector('span').textContent;
      btn.setAttribute('aria-label', `${name} photo. ${{ done: 'Taken. Tap to view.', saving: 'Saving.', empty: 'Not taken. Tap to take.' }[state]}`);
      if (state === 'done' && isFresh && !app.reduceMotion()) {
        btn.querySelector('i').animate([{ transform: 'scale(0.7)' }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
      }
    }
  }

  function render() {
    ({ values, isKnown } = readDay(app.entries(), day, app.targets()));
    for (const row of rows) renderRow(row.dataset.kind);
    renderPanel();
    renderTitle();
    renderPhotos();
  }

  function forgetUndo() {
    clearTimeout(saidTimer);
    undo = null;
    said = '';
  }

  function save(kind) {
    hasMoved = false;
    const patch = patchFor(kind, values);
    const stored = app.entries()[day];
    if (!patch || Object.entries(patch).every(([field, value]) => stored?.[field] === value)) {
      render(); // a night with no sleep in it goes back to what it was
      return;
    }
    const saved = app.save(day, patch);
    if (!saved) {
      render();
      return;
    }
    offer(saved);
    render();
  }

  // Says at the top what was saved or cleared, with Undo beside it
  function offer(done) {
    clearTimeout(saidTimer);
    ({ undo, message: said } = done);
    saidTimer = setTimeout(() => {
      forgetUndo();
      renderTitle();
    }, SAID_MS);
  }

  undoBtn.addEventListener('click', () => {
    ruler.settle();
    undo?.();
    forgetUndo();
    render();
  });

  /* A row opens in its place, as a tapped food does: what sets it stands under it, and the rows after it
     make room. Tapped again, or as another opens, it closes. */
  function renderPanel() {
    if (!openKind || openKind === 'photos') return;
    panels[openKind].querySelector('.day-panel-clear').hidden = !app.canClear(day, openKind);
    if (openKind === 'sleep') strip.show(values.bed, values.wake);
  }

  function setOpen(kind) {
    if (openKind) strip.letGo();
    openKind = kind;
    menu.classList.toggle('has-open', kind !== null);
    for (const [name, panel] of Object.entries(panels)) {
      const row = menu.querySelector(`.day-row[data-kind="${name}"]`);
      panel.hidden = name !== kind;
      row.classList.toggle('is-open', name === kind);
      row.querySelector('.day-row-open').setAttribute('aria-expanded', String(name === kind));
    }
  }

  // Changes what is in the menu, and has what stays glide from its old place, with transforms only
  function rearrange(change) {
    const parts = () => [...menu.children].filter((el) => el !== ground && el !== reading && el.offsetHeight > 0);
    const topOf = (el) => el.getBoundingClientRect().top;
    const before = new Map(parts().map((el) => [el, topOf(el)]));
    const was = ground.getBoundingClientRect();
    for (const el of [ground, ...menu.children]) for (const a of el.getAnimations()) if (a.id === 'rearrange') a.cancel();
    change();
    place();
    if (app.reduceMotion()) return;
    const glide = { duration: 300, easing: EASE, id: 'rearrange' };
    const now = ground.getBoundingClientRect();
    ground.animate([{ transform: `translateY(${was.top - now.top}px) scaleY(${was.height / now.height})` }, { transform: 'none' }], glide);
    for (const el of parts()) {
      if (before.has(el)) el.animate([{ transform: `translateY(${before.get(el) - topOf(el)}px)` }, { transform: 'none' }], glide);
      else el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 80, fill: 'backwards', id: 'rearrange' });
    }
  }

  function toggle(kind) {
    ruler.settle();
    rearrange(() => {
      setOpen(openKind === kind ? null : kind);
      render();
    });
  }

  for (const [kind, panel] of Object.entries(panels)) {
    panel.querySelector('.day-panel-clear')?.addEventListener('click', () => {
      if (openKind !== kind) return;
      strip.letGo();
      const cleared = app.clear(day, kind);
      if (cleared) offer(cleared);
      render();
    });
  }
  // What closes as it is tapped must not count as a tap beside the menu
  menu.addEventListener('click', (e) => e.stopPropagation());

  function edit(kind) {
    if (panels[kind]) {
      toggle(kind);
      return;
    }
    const dateKey = day;
    ruler.settle();
    forgetUndo(); // a message would lie over the sheet
    close();
    app.openSheet(kind, dateKey);
  }

  function log(kind) {
    ruler.settle();
    save(kind);
  }

  function startSlide(row, x) {
    const { kind } = row.dataset;
    // On the night, the time the finger landed nearest to
    const isWake = kind === 'sleep' && touch.x > partOf('wake').parentElement.getBoundingClientRect().left;
    ruler.settle(); // the row before this one may still be gliding
    live = kind === 'sleep' ? (isWake ? 'wake' : 'bed') : kind;
    touch.name = live;
    hasMoved = false;
    row.classList.remove('is-pressed');
    renderLive();
    renderReading();
    ruler.show(live, values[live], opened[live], kind === 'calories' ? app.foodCalories(day) ?? 0 : undefined);
    ruler.begin(x);
  }

  // A finger lands on an iPhone switch over the row (see attachDrag in app.js), so taps are read here too
  for (const row of rows) {
    const { kind } = row.dataset;
    app.attachDrag(row, row.querySelector('.hx'), {
      start(x, y) {
        if (touch) return false;
        strip.letGo();
        touch = { x, y, name: null, isOff: false };
        row.classList.add('is-pressed');
        return true;
      },
      move(x, y, haptics) {
        if (!touch || touch.isOff) return;
        if (!touch.name) {
          const [dx, dy] = [Math.abs(x - touch.x), Math.abs(y - touch.y)];
          if (Math.max(dx, dy) < SLIDE_PX) return;
          if (dy > dx || row.classList.contains('is-open')) { // an open row is set in its own place
            touch.isOff = true;
            row.classList.remove('is-pressed');
            return;
          }
          startSlide(row, x);
        }
        ruler.move(x, haptics);
      },
      end(isCancelled) {
        const ended = touch;
        touch = null;
        row.classList.remove('is-pressed');
        if (!ended || !day) return;
        app.swallowClicks(); // the one the browser may still send for this touch
        if (ended.name) {
          ruler.end(isCancelled);
        } else if (!isCancelled && !ended.isOff) {
          const add = row.querySelector('.day-row-log');
          if (!add.hidden && ended.x > add.getBoundingClientRect().left - 8) log(kind);
          else edit(kind);
        }
      },
    });
    // From a keyboard or VoiceOver
    row.querySelector('.day-row-open').addEventListener('click', () => edit(kind));
    row.querySelector('.day-row-log').addEventListener('click', () => log(kind));
  }

  menu.querySelector('.is-photos .day-row-open').addEventListener('click', () => toggle('photos'));
  panels.photos.querySelector('.lapse-btn').addEventListener('click', app.openLapse);

  for (const btn of photoBtns) {
    btn.addEventListener('click', () => {
      ruler.settle();
      app.tapPhoto(btn.dataset.kind, day, btn);
    });
  }

  // Stays on the side of the day it opened on. With a row open there may be no room for that, and the
  // menu lies over the day; it keeps the place over it for the number of a row being slid, if it had that
  function place() {
    const h = menu.offsetHeight;
    const lowest = page.clientHeight - h - GAP;
    const free = spot.y - spot.reach - h;
    const least = spot.top === null ? 0 : Math.max(0, Math.min(-reading.offsetTop, spot.top, lowest));
    const top = Math.round(spot.isAbove ? Math.max(least, free) : Math.max(0, Math.min(lowest, spot.y + spot.reach)));
    spot.top ??= top;
    menu.style.top = `${top}px`;
  }

  function open(tile) {
    close();
    cell = tile;
    day = tile.dataset.date;
    for (const btn of photoBtns) delete btn.dataset.state;
    render();
    opened = { ...values };
    // Measured from the layout, not the tile's box, which the press has made smaller. Above the day, where
    // the hand doesn't cover it, unless there is no room; and never past the edge of the graph and calendar
    const [pageBox, box] = [page.getBoundingClientRect(), tile.getBoundingClientRect()];
    const x = (box.left + box.right) / 2 - pageBox.left;
    const y = (box.top + box.bottom) / 2 - pageBox.top;
    const w = menu.offsetWidth;
    // Its sides stand where the days' do, 2 px inside the page's own edge
    const { paddingLeft, paddingRight } = getComputedStyle(page);
    const left = Math.max(parseFloat(paddingLeft) + 2, Math.min(pageBox.width - parseFloat(paddingRight) - 2 - w, x - w / 2));
    const reach = tile.offsetHeight / 2 + GAP;
    spot = { y, reach, isAbove: y - reach - menu.offsetHeight >= 0, top: null };
    menu.style.left = `${Math.round(left)}px`;
    place();
    menu.style.transformOrigin = `${Math.round(x - left)}px ${spot.isAbove ? '100%' : '0'}`;
    menu.setAttribute('aria-label', `Log for ${formatRelativeDay(day, app.todayKey())}`);
    menu.inert = false;
    menu.classList.add('is-open');
    app.setMenuOpen(menu, close);
    tile.classList.add('is-lifted');
  }

  function close() {
    if (!day) return;
    ruler.settle(); // saves what a glide was going to rest on
    if (touch?.name && hasMoved) save(RULERS[touch.name].kind);
    setOpen(null); // and what is under a finger on an open row
    const [takeBack, message] = [undo, said];
    forgetUndo();
    touch = null;
    live = null;
    renderLive();
    day = null;
    menu.classList.remove('is-open');
    menu.inert = true;
    app.setMenuOpen(menu, null);
    cell.classList.remove('is-lifted');
    cell = null;
    app.closed();
    if (takeBack) app.offerUndo(message, takeBack); // there is still a moment to take it back
  }

  return { open, close, renderPhotos, isOpen: () => day !== null };
}
