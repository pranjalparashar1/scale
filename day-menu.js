// The menu of a day on the calendar, which is also its form: a row each for the weight and the
// sleep, set by sliding it sideways or, after a tap, in its own place under it, one for the steps, typed
// or counted with a minus and a plus, and one with the day's two photos. The day's calories are logged as food. What is
// set stays in the menu until the button in the corner is pressed; closed any other way, nothing of it is
// stored. app.js opens the menu, stores, and passes in what the two share, so the two files never import each other.
import { sayInRow } from './goal-words.js';
import { createNightStrip } from './night-strip.js';
import { SAVE_ROOM, mountSaveButton } from './save-button.js';
import { DIAL_GLIDE_MS, MINUTES_PER_DAY, STEPS_MAX, clockMarkup, detentRaw, detentValue, dialGain, formatCalories, formatClock, formatRelativeDay, formatSleep, formatWeight, getSleepStatus, getSleepTimes, getStartingValue, groupWhileTyping, minutesAsleep, parseLogInput, upsertEntry } from './scale-core.js';

const LINE_PX = 8; // between two lines of the ruler
export const HOLD = 22 / LINE_PX; // lines of finger travel to leave the value the menu opened with
const SLIDE_PX = 8; // sideways before a touch on a row becomes a slide
const GAP = 10; // px between the day and its menu
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
export const KEYBOARD_BAR = 60; // px iOS draws over the page on top of the keyboard, whose height it doesn't report
// What the minus and plus of the steps go by. A tap is one step, and a day has thousands: held, they speed up
// further than the others, to about 1,000 after 3.5 seconds and 10,000 after 5.5
export const STEPS_BY = {
  sizes: [1, 10, 100, 500],
  tiers: [{ fromMs: 0, everyMs: 100 }, { fromMs: 1500, everyMs: 100 }, { fromMs: 2500, everyMs: 100 }, { fromMs: 4000, everyMs: 100 }],
  min: 0,
  max: STEPS_MAX,
};
const SAID_MS = 4000; // how long the top says why a typed number wasn't kept
// As the save button is pressed, the rows are ticked off one after another
const TICK_WAIT_MS = 120;
const TICK_STEP_MS = 150;
const TICKED_MS = 690; // from the last row's tick until the menu closes

/* The rules, with no DOM. A place on a ruler is counted in lines, and one line is a step of the reading. */

const wrapClock = (minutes) => ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
const time = { kind: 'sleep', tall: 12, middle: 6, min: -Infinity, max: Infinity, value: (at) => wrapClock(Math.round(at * 5)), place: (minutes) => minutes / 5, label: (minutes) => formatClock(minutes).replace(':00', '') };
export const RULERS = {
  weight: { kind: 'weight', tall: 10, middle: 5, min: 2000, max: 40000, value: (at) => Math.round(at) / 100, place: (kg) => Math.round(kg * 100), label: (kg) => kg.toFixed(1) },
  bed: time,
  wake: time,
};

// The line a place stands for. The value it opened with need not be on a line: a bedtime of 23:07 stays 23:07
export function lineAt(at, anchor, min, max) {
  if (at === anchor) return anchor;
  return Math.max(min, Math.min(max, Math.round(at)));
}

const FIELDS = { weight: 'weightKg', sleep: 'sleepHours', steps: 'steps' };
// As a time field holds it: 23:05
const fieldTime = (minutes) => [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');
const REFUSED = { weight: 'Enter 20 to 400 kg.', steps: `Enter 0 to ${formatCalories(STEPS_MAX)} steps.` }; // said to a typed number that can't be stored
export const isLogged = (entry, kind) => typeof entry?.[FIELDS[kind]] === 'number';

// What the rows show: the day's own reading, or else the last one, and which of them were ever logged.
// Another day's steps say nothing about this one's, so only its own count
export function readDay(entries, dateKey, { sleepTarget }) {
  const last = (kind) => getStartingValue(entries, FIELDS[kind], dateKey);
  const steps = entries?.[dateKey]?.steps ?? null;
  return {
    values: { weight: last('weight') ?? 74, ...getSleepTimes(entries, dateKey, sleepTarget), steps },
    isKnown: { weight: last('weight') !== null, sleep: last('sleep') !== null, steps: steps !== null },
  };
}

// What to store for a row, or null for a night with no sleep in it
export function patchFor(kind, { weight, bed, wake, steps }) {
  if (kind === 'weight') return { weightKg: weight };
  if (kind === 'steps') return { steps };
  const asleep = minutesAsleep(bed, wake);
  return asleep === 0 ? null : { sleepHours: Math.round((asleep / 60) * 100) / 100, sleepBed: bed, sleepWake: wake };
}

// The rows that differ from how the menu found the day, set already or still under a finger or the keys
export function changedKinds(entry, entryAtOpen, values, opened) {
  const fields = { ...FIELDS, bed: 'sleepBed', wake: 'sleepWake' };
  const isChanged = (name) => (entry?.[fields[name]] ?? null) !== (entryAtOpen?.[fields[name]] ?? null) || values[name] !== opened[name];
  return Object.keys(FIELDS).filter((kind) => (kind === 'sleep' ? ['sleep', 'bed', 'wake'] : [kind]).some(isChanged));
}

// What to store for a day to become as the menu has it, with null for what was cleared. The time of a
// weigh-in is given as it is stored
export function patchBetween(entryAtOpen, entry) {
  const fields = ['weightKg', 'sleepHours', 'sleepBed', 'sleepWake', 'steps'];
  return Object.fromEntries(fields.filter((field) => entry?.[field] !== entryAtOpen?.[field]).map((field) => [field, entry?.[field] ?? null]));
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
    show(name, value, opened) {
      settle();
      ruler = RULERS[name];
      ({ min, max } = ruler);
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

/* menu: the #day-menu element; page: the calendar page it stands on; corner: the plus in its corner, which
   saves while the menu is open.
   app: what app.js shares, see where it is mounted. */
export function mountDayMenu(menu, page, corner, app) {
  const saveBtn = mountSaveButton(corner, app);
  const title = menu.querySelector('.day-menu-title');
  const undoBtn = menu.querySelector('.day-menu-undo');
  const big = menu.querySelector('.day-menu-reading b');
  const rows = [...menu.querySelectorAll('.day-row[data-kind]:not(.is-photos)')];
  const photoBtns = [...menu.querySelectorAll('.day-photo')];
  const ground = menu.querySelector('.day-menu-ground');
  const reading = menu.querySelector('.day-menu-reading');
  const panels = Object.fromEntries([...menu.querySelectorAll('.day-panel')].map((el) => [el.dataset.panel, el]));
  const stepNumber = panels.steps.querySelector('.step-number');
  const rowOf = (kind) => rows.find((row) => row.dataset.kind === kind);
  const partOf = (name) => menu.querySelector(`[data-at="${name}"]`);

  let day = null; // the day it is open for
  let cell = null; // and its tile
  let values = null; // { weight, bed, wake, steps } as the rows show them
  let opened = null; // the same when the menu opened
  let entryAtOpen; // and what was stored for the day then
  let entries = null; // all days, with this one as the menu has set it so far; none of that is stored yet
  let isKnown = null;
  let isIn = new Set(); // the rows that count as logged: found so, or put in with their plus. A value only set is not
  let touch = null; // the finger on a row: { x, y, name of the ruler it slides, isOff }
  let live = null; // the ruler in view: 'weight', 'bed' or 'wake'
  let hasMoved = false; // whether the slide brought another value
  let openKind = null; // the row that is open
  let isRaised = false; // the menu stands higher than its place, for the keyboard
  let spot = null; // where the day is on the page: { x, y, reach, isAbove, top }
  let isSetting = false; // the ruler of an open row is under a finger, or glides after one
  let isSet = false; // and has brought another value
  let typing = null; // what the iPhone's keyboard or time wheel is on: { kind, name, input, before, isChanged, isRefused }
  let hasKeyboard = false; // whether that is the keyboard, which covers the lower part of the screen
  let undo = null; // takes the last change in the menu back
  let said = ''; // what the top says in place of the day
  let saidTimer = 0;
  let saved = null; // once the button was pressed: { message, undo } from app.js
  let savingTimer = 0; // runs while the rows are ticked off, and then closes the menu
  let ticksTimer = 0; // takes the ticks off once the menu has faded
  let endGoalRow = null; // takes "Goal achieved" off the sleep row, while it is there

  const say = {
    weight: () => formatWeight(values.weight),
    sleep: () => formatSleep(minutesAsleep(values.bed, values.wake) / 60),
    steps: () => formatCalories(values.steps),
  };

  const ruler = createRuler(menu.querySelector('canvas'), {
    changed(value) {
      hasMoved = true;
      values[live] = value;
      renderReading();
      renderRow(RULERS[live].kind);
      renderSave();
    },
    rested() {
      const { kind } = RULERS[live];
      live = null;
      renderLive();
      if (hasMoved) keep(kind);
      else render();
      if (isRaised) rearrange(() => {}); // the slide put the keyboard away; the row stayed under the finger
    },
  });

  const strip = createNightStrip(menu.querySelector('.night-strip'), { ...app, sleepTarget: () => app.targets().sleepTarget }, {
    moved(bed, wake, part) {
      Object.assign(values, { bed, wake });
      for (const name of ['bed', 'wake']) partOf(name).classList.toggle('is-live', part === name || part === 'both');
      renderRow('sleep');
      renderSave();
    },
    rested(isMoved) {
      for (const name of ['bed', 'wake']) partOf(name).classList.remove('is-live');
      if (isMoved) keep('sleep');
    },
  });

  // The same ruler as for a slide, in the place of a row that is open
  const openRulers = Object.fromEntries(['weight'].map((kind) => {
    const host = panels[kind].querySelector('.day-ruler');
    const own = createRuler(host.querySelector('canvas'), {
      changed(value) {
        isSet = true;
        values[kind] = value;
        renderRow(kind);
        renderLine();
        renderSave();
      },
      rested: () => endSetting(kind),
    });
    app.attachDrag(host, host.querySelector('.hx'), {
      start(x) {
        if (touch) return false;
        own.settle();
        isSetting = true;
        partOf(kind).classList.add('is-live');
        own.begin(x);
        return true;
      },
      move(x, y, haptics) {
        if (isSetting) own.move(x, haptics);
      },
      end(isCancelled) {
        if (isSetting) own.end(isCancelled);
      },
    });
    return [kind, own];
  }));

  function endSetting(kind) {
    if (!isSetting) return;
    isSetting = false;
    partOf(kind).classList.remove('is-live');
    if (!isSet) return;
    isSet = false;
    keep(kind);
  }

  /* Typing, with the iPhone's own keyboard for a weight or steps and its own wheel for a time. The value
     follows every key; the menu keeps it once the keyboard or the wheel is put away. */
  function begin(kind, name, input) {
    ruler.settle();
    openRulers[kind]?.settle();
    typing = { kind, name, input, before: { ...values }, isChanged: false, isRefused: false };
  }

  // A value from the keys or the wheel, or null for none, which is what it was before
  function take(value, isRefused = false) {
    const { kind, name, before } = typing;
    values[name] = value ?? before[name];
    typing.isRefused = isRefused;
    typing.isChanged = value !== null && value !== before[name];
    renderRow(kind);
    renderPanel();
    renderTitle();
    renderSave();
  }

  // A number that can't be stored is put back, and the menu says why
  function keepTyped() {
    if (!typing) return;
    const { kind, isChanged, isRefused } = typing;
    Object.assign(typing, { isChanged: false, isRefused: false });
    if (isRefused) {
      undo = null;
      sayAtTop(REFUSED[kind]);
      render();
    } else if (isChanged) {
      keep(kind);
    }
    typing.before = { ...values };
  }

  function endTyping() {
    if (!typing) return;
    keepTyped();
    const { input } = typing;
    typing = null;
    hasKeyboard = false;
    input.blur();
  }

  const fields = Object.fromEntries(['weight', 'steps'].map((kind) => {
    const input = (kind === 'steps' ? panels.steps : rowOf(kind)).querySelector('.day-typed input');
    if (kind === 'steps') groupWhileTyping(input);
    input.addEventListener('input', () => {
      if (!typing) return;
      const read = parseLogInput(kind, input.value);
      take(read.status === 'ok' ? Object.values(read.patch)[0] : null, read.status === 'invalid');
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
    });
    input.addEventListener('blur', () => {
      if (typing?.input !== input) return;
      rearrange(() => {
        endTyping();
        showField(kind, false);
        render();
      });
    });
    return [kind, input];
  }));

  function showField(kind, isOn) {
    const [row, button] = [rowOf(kind), panels[kind].querySelector('.day-panel-type')];
    row.classList.toggle('is-typing', isOn);
    fields[kind].parentElement.hidden = !isOn;
    if (kind === 'steps') stepNumber.hidden = isOn;
    if (!button) return;
    button.classList.toggle('is-done', isOn);
    button.textContent = isOn ? 'Done' : 'Type it';
  }

  function type(kind) {
    const input = fields[kind];
    rearrange(() => {
      if (openKind !== kind) {
        setOpen(kind);
        render(); // what the row before it still had to keep
      }
      begin(kind, kind, input);
      hasKeyboard = true;
      input.value = '';
      input.placeholder = kind === 'weight' ? values.weight.toFixed(2) : formatCalories(values[kind] ?? 0);
      showField(kind, true);
      render();
    });
    input.focus({ preventScroll: true }); // within the tap, or the iPhone brings up no keyboard
  }

  stepNumber.addEventListener('click', () => type('steps'));

  // While the keyboard is up they change the number in it, which is kept with the typing
  function showSteps(steps) {
    if (typing) {
      typing.input.value = formatCalories(steps);
      take(steps);
      return;
    }
    isSet = true;
    values.steps = steps;
    renderRow('steps');
    renderSave();
  }

  app.attachSteps([...panels.steps.querySelectorAll('.step-pair button:not(.step-number)')], STEPS_BY, {
    read: () => values.steps,
    show: showSteps,
    set(steps) {
      showSteps(steps);
      isSet = false;
      if (!typing) keep('steps');
    },
  });

  // Two for each time: over the time itself in the open row, and over "Set bedtime" and "Set wake-up"
  const timeFields = [...menu.querySelectorAll('[data-time]')];
  const rowWheels = timeFields.filter((input) => input.matches('.day-row-wheel'));
  const isOnWheel = (x, y) => document.elementsFromPoint(x, y).some((el) => rowWheels.includes(el));

  // The two in the row lie edge to edge over its times, which move as the plus comes and goes
  function placeWheels() {
    const [bed, wake] = ['bed', 'wake'].map((name) => partOf(name).parentElement);
    const middle = wake.offsetLeft - 5;
    for (const input of rowWheels) {
      input.hidden = openKind !== 'sleep';
      const [from, to] = input.dataset.time === 'bed' ? [bed.offsetLeft - 6, middle] : [middle, wake.offsetLeft + wake.offsetWidth];
      Object.assign(input.style, { left: `${from}px`, width: `${to - from}px` });
    }
  }

  for (const input of timeFields) {
    const name = input.dataset.time;
    input.addEventListener('focus', () => {
      strip.letGo();
      begin('sleep', name, input);
      renderRow('sleep');
    });
    input.addEventListener('input', () => {
      if (typing?.input !== input) return;
      const [hour, minute] = input.value.split(':').map(Number);
      take(input.value === '' ? null : hour * 60 + minute);
      if (input.value === '') input.value = fieldTime(values[name]); // the wheel's own Reset
    });
    input.addEventListener('blur', () => {
      if (typing?.input !== input) return;
      endTyping();
      render();
    });
    // With a mouse, a tap on the field opens nothing by itself
    input.addEventListener('click', () => {
      if (matchMedia('(pointer: fine)').matches) input.showPicker?.();
    });
  }

  // Whatever was being set in the open row is kept, wherever a glide or the typing has got to
  function finishPanel() {
    strip.letGo();
    app.endSteps();
    for (const kind of Object.keys(openRulers)) {
      openRulers[kind].settle();
      endSetting(kind);
    }
    if (hasKeyboard) showField(typing.kind, false);
    endTyping();
  }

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
    const row = rowOf(kind);
    const isValueSet = isLogged(entries[day], kind);
    const logged = isValueSet && isIn.has(kind);
    // The last value logged is only grey until the row is taken up; then it is white, with the plus that puts it in
    const isTakenUp = isValueSet || (openKind === kind && values[kind] !== null) || (live !== null && RULERS[live].kind === kind);
    const hasPlus = isTakenUp && !logged && (isValueSet || isKnown[kind]);
    row.classList.toggle('is-new', !isTakenUp);
    row.classList.toggle('has-plus', hasPlus);
    if (kind === 'sleep') {
      partOf('bed').innerHTML = clockMarkup(values.bed);
      partOf('wake').innerHTML = clockMarkup(values.wake);
    } else {
      partOf(kind).textContent = isValueSet || isKnown[kind] || live === kind || isSet || typing?.isChanged ? say[kind]() : 'Not logged';
    }
    if (kind === 'steps') {
      stepNumber.textContent = formatCalories(values.steps ?? 0);
      stepNumber.classList.toggle('is-new', values.steps === null);
      stepNumber.setAttribute('aria-label', `${stepNumber.textContent} steps. Type`);
    }
    const name = row.querySelector('.day-row-name').textContent;
    const text = kind === 'sleep' ? `${formatClock(values.bed)} to ${formatClock(values.wake)}, ${say.sleep()}` : partOf(kind).textContent;
    const opener = row.querySelector('.day-row-open');
    opener.setAttribute('aria-label', `${name}, ${logged ? text : 'not logged'}. Edit`);
    const add = row.querySelector('.day-row-log');
    if (add) {
      add.hidden = !hasPlus;
      add.setAttribute('aria-label', `Log ${name.toLowerCase()} as ${text}`);
    }
    if (kind === 'sleep') for (const each of ['bed', 'wake']) partOf(each).classList.toggle('is-typing', typing?.name === each);
    // What the wheel opens on
    if (kind === 'sleep') for (const input of timeFields) if (typing?.input !== input) input.value = fieldTime(values[input.dataset.time]);
    if (kind === 'sleep') placeWheels();
  }

  function renderTitle() {
    title.textContent = (!typing?.isChanged && said) || formatRelativeDay(day, app.todayKey());
    undoBtn.hidden = !undo && !typing?.isChanged;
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
    ({ values, isKnown } = readDay(entries, day, app.targets()));
    for (const row of rows) renderRow(row.dataset.kind);
    renderPanel();
    renderTitle();
    renderPhotos();
    renderSave();
  }

  const changed = () => changedKinds(entries[day], entryAtOpen, values, opened);

  function renderSave() {
    if (day && opened) saveBtn.render(changed().length > 0);
  }

  // Sets the day in the menu, and only there, with a step back
  function change(patch) {
    const before = [entries, new Set(isIn)];
    entries = upsertEntry(entries, day, patch);
    undo = () => { [entries, isIn] = before; };
    forgetSaid();
  }

  function keep(kind) {
    hasMoved = false;
    const patch = patchFor(kind, values);
    const before = entries[day];
    if (!patch || Object.entries(patch).every(([field, value]) => before?.[field] === value)) {
      render(); // a night with no sleep in it goes back to what it was
      return;
    }
    change(patch);
    if (kind === 'steps') isIn.add(kind); // nothing is there to begin with, so the row has no plus
    render();
    if (!isSleepMet(before) && isSleepMet(entries[day])) sayGoal();
  }

  const isSleepMet = (entry) => getSleepStatus(entry?.sleepHours, app.targets().sleepTarget) === 'met';

  // A night that meets the target says so once the finger has let go
  function sayGoal() {
    hushGoal();
    if (openKind === 'sleep') {
      strip.sayGoal();
      return;
    }
    const row = rowOf('sleep');
    endGoalRow = sayInRow(row, [...row.querySelectorAll('.day-row-time')], app.reduceMotion());
  }

  function hushGoal() {
    strip.hushGoal();
    endGoalRow?.();
    endGoalRow = null;
  }

  function forgetSaid() {
    clearTimeout(saidTimer);
    said = '';
  }

  function sayAtTop(message) {
    forgetSaid();
    said = message;
    saidTimer = setTimeout(() => {
      forgetSaid();
      renderTitle();
    }, SAID_MS);
  }

  undoBtn.addEventListener('click', () => {
    ruler.settle();
    if (typing?.isChanged) { // what is being typed comes first
      typing.input.value = '';
      take(null);
      return;
    }
    undo?.();
    undo = null;
    hushGoal();
    forgetSaid();
    render();
    if (typing) typing.before = { ...values };
  });

  // As a tap beside the menu: nothing that was set is stored. The photos stay
  menu.querySelector('.day-menu-cross').addEventListener('click', close);

  /* The button in the corner, the one thing that stores. It takes what is still being typed or slid too,
     ticks off each row that changed and closes the menu. With nothing changed it only closes. Returns
     whether it saved. */
  function saveAll() {
    if (!day || savingTimer) return false;
    const isRefused = typing?.isRefused;
    ruler.settle();
    rearrange(() => {
      setOpen(null);
      render();
    });
    const kinds = changed();
    if (!isRefused && !kinds.length) {
      close();
      return false;
    }
    // The menu says what can be typed, or the page that the phone is full; a tick must never be wrong
    if (!isRefused) saved = app.save(day, patchBetween(entryAtOpen, entries[day]));
    if (!saved) {
      saveBtn.refuse();
      return false;
    }
    undo = null;
    sayAtTop('Saved');
    renderTitle();
    menu.classList.add('is-saving');
    kinds.forEach((kind, n) => tickOff(rowOf(kind), TICK_WAIT_MS + n * TICK_STEP_MS));
    saveBtn.saved();
    savingTimer = setTimeout(close, TICK_WAIT_MS + (kinds.length - 1) * TICK_STEP_MS + TICKED_MS);
    return true;
  }

  function tickOff(row, delay) {
    const tick = document.createElement('span');
    tick.className = 'day-row-tick';
    tick.setAttribute('aria-hidden', 'true');
    tick.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 12.2l4.8 4.8 9.6-10" /></svg>';
    row.append(tick);
    row.classList.add('is-ticked');
    if (app.reduceMotion()) return;
    tick.animate([
      { transform: 'scale(0.3)', opacity: 0 },
      { transform: 'scale(1.18)', opacity: 1, offset: 0.55 },
      { transform: 'none', opacity: 1 },
    ], { duration: 300, delay, easing: 'ease-out', fill: 'backwards' });
  }

  function clearTicks() {
    clearTimeout(ticksTimer);
    menu.classList.remove('is-saving');
    for (const row of rows) {
      row.classList.remove('is-ticked');
      row.querySelector('.day-row-tick')?.remove();
    }
  }

  /* A row opens in its place, as a tapped food does: what sets it stands under it, and the rows after it
     make room. Tapped again, or as another opens, it closes. */
  function renderPanel() {
    if (!openKind || openKind === 'photos') return;
    const clear = panels[openKind].querySelector('.day-panel-clear');
    clear.disabled = !isLogged(entries[day], openKind) || !isIn.has(openKind);
    clear.hidden = clear.disabled && openKind !== 'steps'; // there it is all of its line, which must not come and go
    renderLine();
    if (openKind === 'sleep') strip.show(values.bed, values.wake, typing?.kind === 'sleep' && typing.isChanged ? typing.name : null);
    else if (!isSetting) openRulers[openKind]?.show(openKind, values[openKind], opened[openKind]);
  }

  // What the open row says over its ruler or keys
  function renderLine() {
    const line = panels[openKind]?.querySelector('.day-panel-line');
    if (!line) return;
    line.textContent = app.weighInLine(day);
    line.hidden = line.textContent === '';
  }

  // The tap that opened the row can end on what has just moved under the finger, and would open the wheel
  function settleUnderFinger(...parts) {
    for (const el of parts) if (el) el.inert = true;
    setTimeout(() => { for (const el of parts) if (el) el.inert = false; }, 350);
  }

  function setOpen(kind) {
    finishPanel();
    openKind = kind;
    menu.classList.toggle('has-open', kind !== null);
    for (const [name, panel] of Object.entries(panels)) {
      const row = menu.querySelector(`.day-row[data-kind="${name}"]`);
      panel.hidden = name !== kind;
      if (name === kind) settleUnderFinger(panel.querySelector('.day-panel-foot'), ...(kind === 'sleep' ? rowWheels : []));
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
    if (kind === 'sleep') hushGoal();
    if (kind === 'steps' && openKind !== kind) {
      type(kind); // the keyboard at once: typing must not be a step of its own
      return;
    }
    rearrange(() => {
      setOpen(openKind === kind ? null : kind);
      render();
    });
  }

  for (const [kind, panel] of Object.entries(panels)) {
    panel.querySelector('.day-panel-clear')?.addEventListener('click', () => {
      if (openKind !== kind) return;
      strip.letGo();
      openRulers[kind]?.settle();
      if (typing) typing.isChanged = typing.isRefused = false; // cleared too, so not saved
      rearrange(() => {
        finishPanel();
        hushGoal();
        change({ [FIELDS[kind]]: null });
        isIn.delete(kind);
        render();
      });
    });
    panel.querySelector('.day-panel-type')?.addEventListener('click', () => {
      if (openKind !== kind) return;
      if (typing) fields[kind].blur();
      else type(kind);
    });
  }
  // A button pressed while typing must not put the keyboard away before it hears of the tap
  menu.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  // What closes as it is tapped must not count as a tap beside the menu
  menu.addEventListener('click', (e) => e.stopPropagation());

  // The row's plus: puts in the value the row shows. The button in the corner stores it with the rest
  function log(kind) {
    ruler.settle();
    rearrange(() => {
      finishPanel();
      keep(kind);
      if (isLogged(entries[day], kind)) isIn.add(kind);
      render();
    });
  }

  function startSlide(row, x) {
    const { kind } = row.dataset;
    // On the night, the time the finger landed nearest to
    const isWake = kind === 'sleep' && touch.x > partOf('wake').parentElement.getBoundingClientRect().left;
    ruler.settle(); // the row before this one may still be gliding
    finishPanel();
    live = kind === 'sleep' ? (isWake ? 'wake' : 'bed') : kind;
    touch.name = live;
    hasMoved = false;
    row.classList.remove('is-pressed');
    if (kind === 'sleep') hushGoal();
    renderLive();
    renderRow(kind);
    renderReading();
    ruler.show(live, values[live], opened[live]);
    ruler.begin(x);
  }

  // A finger lands on an iPhone switch over the row (see attachDrag in app.js), so taps are read here too
  for (const row of rows) {
    const { kind } = row.dataset;
    // From a keyboard or VoiceOver, and for the steps from a finger too: their row doesn't slide
    row.querySelector('.day-row-open').addEventListener('click', () => toggle(kind));
    if (kind === 'steps') continue;
    row.querySelector('.day-row-log').addEventListener('click', () => log(kind));
    app.attachDrag(row, row.querySelector('.hx'), {
      start(x, y) {
        if (touch || isOnWheel(x, y)) return false;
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
          if (add.offsetWidth && ended.x > add.getBoundingClientRect().left - 8) log(kind);
          else toggle(kind);
        }
      },
    });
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
    // Under its day it ends over the save button, unless it stands beside it
    const under = menu.offsetLeft + menu.offsetWidth > corner.offsetLeft ? corner.offsetTop - h - GAP : lowest;
    const top = Math.round(spot.isAbove ? Math.max(least, free) : Math.max(0, Math.min(under, spot.y + spot.reach)));
    spot.top ??= top;
    const raised = hasKeyboard ? topOverKeyboard() : Infinity;
    isRaised = raised < top;
    menu.style.top = `${Math.min(top, raised)}px`;
    saveBtn.standOver(hasKeyboard ? keyboardTop() : Infinity);
  }

  // Where on the page the bar over the keyboard starts, or Infinity without a keyboard on the screen.
  // Before the keyboard is up it is guessed at, so that iOS has no reason to move the page itself
  function keyboardTop() {
    const { height, offsetTop } = window.visualViewport;
    const full = page.clientHeight;
    const isUp = full - height > 80;
    if (!isUp && !matchMedia('(pointer: coarse)').matches) return Infinity;
    return offsetTop - page.getBoundingClientRect().top + (isUp ? height - KEYBOARD_BAR : full * 0.52);
  }

  // The lowest the menu may stand while typing: all of the open row over the save button, which stands over
  // the keyboard, or at least the number
  function topOverKeyboard() {
    const lowest = keyboardTop() - SAVE_ROOM;
    if (lowest === Infinity) return Infinity;
    const pageTop = page.getBoundingClientRect().top;
    const { offsetTop } = window.visualViewport;
    const [row, panel] = [rowOf(typing.kind), panels[typing.kind]];
    const highest = offsetTop - pageTop + 60 - row.offsetTop; // the number just under the top of the screen
    return Math.round(Math.max(highest, lowest - GAP - panel.offsetTop - panel.offsetHeight));
  }

  // The keyboard came up, changed its height or moved the page
  function makeRoom() {
    if (hasKeyboard) rearrange(() => {});
  }

  // patch: what was set before the menu closed without the button, to go on from
  function open(tile, patch = null) {
    close();
    clearTicks();
    cell = tile;
    day = tile.dataset.date;
    opened = null; // until the rows are filled
    saved = null;
    undo = null;
    entries = app.entries();
    entryAtOpen = entries[day];
    if (!patch) isIn = new Set(Object.keys(FIELDS).filter((kind) => isLogged(entryAtOpen, kind)));
    for (const btn of photoBtns) delete btn.dataset.state;
    render();
    opened = { ...values };
    if (patch) {
      entries = upsertEntry(entries, day, patch);
      render();
    }
    // Measured from the layout, not the tile's box, which the press has made smaller. Above the day, where
    // the hand doesn't cover it, unless there is no room; and never past the edge of the graph and calendar
    const [pageBox, box] = [page.getBoundingClientRect(), tile.getBoundingClientRect()];
    const x = (box.left + box.right) / 2 - pageBox.left;
    const y = (box.top + box.bottom) / 2 - pageBox.top;
    const w = menu.offsetWidth;
    // Its sides stand where the days' do, 2 px inside the page's own edge
    const { paddingLeft, paddingRight } = getComputedStyle(page);
    const first = parseFloat(paddingLeft) + 2;
    const beside = pageBox.width > pageBox.height ? corner.offsetLeft - GAP - w : 0; // clear of the save button on its side
    const left = Math.max(first, Math.min(beside >= first ? beside : pageBox.width - parseFloat(paddingRight) - 2 - w, x - w / 2));
    const reach = tile.offsetHeight / 2 + GAP;
    spot = { y, reach, isAbove: y - reach - menu.offsetHeight >= 0, top: null };
    menu.style.left = `${Math.round(left)}px`;
    place();
    menu.style.transformOrigin = `${Math.round(x - left)}px ${spot.isAbove ? '100%' : '0'}`;
    menu.setAttribute('aria-label', `Log for ${formatRelativeDay(day, app.todayKey())}`);
    menu.inert = false;
    menu.classList.add('is-open');
    saveBtn.open();
    renderSave();
    app.setMenuOpen(menu, close);
    tile.classList.add('is-lifted');
  }

  function close() {
    if (!day) return;
    clearTimeout(savingTimer);
    savingTimer = 0;
    ticksTimer = setTimeout(clearTicks, 200);
    ruler.settle(); // keeps what a glide was going to rest on
    if (touch?.name && hasMoved) keep(RULERS[touch.name].kind);
    setOpen(null); // and what is under a finger on an open row
    hushGoal();
    const [dateKey, message, isFromCorner] = [day, said, corner.contains(cell)];
    const patch = patchBetween(entryAtOpen, entries[day]);
    const metOn = saved && !isSleepMet(entryAtOpen) && isSleepMet(entries[day]) ? day : null;
    forgetSaid();
    undo = null;
    touch = null;
    live = null;
    renderLive();
    day = null;
    menu.classList.remove('is-open');
    menu.inert = true;
    app.setMenuOpen(menu, null);
    cell.classList.remove('is-lifted');
    cell = null;
    app.closed({ dateKey, saved: saved && patch, metOn });
    saveBtn.close(); // after the page knows whether today still needs its plus
    if (saved) app.offerUndo('Saved', saved.undo);
    else if (Object.keys(patch).length) app.offerBack(dateKey, patch, isFromCorner); // it may have been tapped by mistake
    else if (message) app.say(message); // why a typed number wasn't kept
  }

  return { open, close, saveAll, renderPhotos, makeRoom, isOpen: () => day !== null, isTyping: () => typing !== null };
}
