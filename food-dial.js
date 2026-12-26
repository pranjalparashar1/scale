// The ruler that sets a food's amount, dragged sideways like the weight dial: left is more, a flick
// glides on, and it always comes to rest on an amount. It holds for a moment at the amount it opened
// with and at amounts logged before, which the dots under it mark.
import { MAX_AMOUNT, nextAmount } from './food-core.js';
import { readPull } from './scale-core.js';

export const HOLD_PX = 22; // extra finger travel to leave an amount logged before
const GLIDE_MS = 325; // how far a flick carries on: the finger's speed times this, as on the weight dial
const TICKS = 160; // drawn at a time, around the one under the needle
const LINE_AT = 4; // a tick's line stands this far into its place, as in styles.css

/* The rules, with no DOM. Places on the ruler are in px from zero. */

// A tick is one step of the food. Steps in g and ml are close together, with a number at every round
// amount; eggs and slices are few, so each has room and a number of its own.
export function rulerOf(food) {
  if (food.u !== 'g' && food.u !== 'ml') return { step: food.s, tick: 48, every: Math.max(1, Math.round(1 / food.s)) };
  const every = [10, 4, 5].find((n) => [10, 20, 50, 100, 200].includes(food.s * n)) ?? 5;
  return { step: food.s, tick: 10, every };
}

const pxOf = ({ step, tick }, amount) => (amount / step) * tick;
const lowest = (step, stops) => Math.min(step, ...stops);

// The amount nearest to a place: a step of the food, or one of the stops between them
export function amountAt(ruler, px, stops) {
  const even = Math.max(1, Math.min(Math.floor(MAX_AMOUNT / ruler.step), Math.round(px / ruler.tick))) * ruler.step;
  const off = (amount) => Math.abs(pxOf(ruler, amount) - px);
  return [...stops, Math.round(even * 100) / 100].reduce((best, amount) => (off(amount) < off(best) ? amount : best));
}

// The place on the ruler for a finger that has travelled raw px, which stands still at each stop for
// HOLD_PX of it, and the other way round: how far the finger has travelled to be at a place
export function placeOf(raw, holds) {
  let held = 0;
  for (const px of holds) {
    if (raw < px + held) break;
    if (raw <= px + held + HOLD_PX) return px;
    held += HOLD_PX;
  }
  return raw - held;
}

export function rawOf(place, holds) {
  const held = holds.filter((px) => px < place - 0.01).length * HOLD_PX;
  return place + held + (holds.some((px) => Math.abs(px - place) <= 0.01) ? HOLD_PX / 2 : 0);
}

/* host: the .dial element, with its .dial-scroller (the slider), .dial-ruler and haptic switch.
   on.changed(amount) is called as a finger, a glide or an arrow key brings another amount under the needle. */
export function createDial(host, { attachDrag, changed, text }) {
  const slider = host.querySelector('.dial-scroller');
  const track = host.querySelector('.dial-ruler');
  let ruler = null;
  let stops = []; // amounts, smallest first
  let holds = []; // and their places
  let place = 0; // under the needle now
  let shown = 0; // the amount there
  let first = null; // the first tick drawn
  let frame = 0; // the glide's animation frame
  let rest = 0; // where it will come to rest
  let drag = null; // { x, raw, samples: [{ t, place }], from: { x, y, amount } until it is sure to be a turn }

  const clamp = (px) => Math.max(pxOf(ruler, lowest(ruler.step, stops)), Math.min(pxOf(ruler, MAX_AMOUNT), px));

  // The ticks are the track's background; only the numbers and the dots are elements
  function drawTicks() {
    const mark = (px, className) => {
      const el = document.createElement('span');
      el.className = className;
      el.style.left = `${px - first * ruler.tick}px`;
      return el;
    };
    const marks = holds.map((px) => mark(px, 'dial-stop is-anchor'));
    for (let n = first; n < first + TICKS; n += ruler.every) {
      const el = mark(n * ruler.tick, 'dial-stop');
      el.dataset.label = String(Math.round(n * ruler.step * 100) / 100);
      marks.push(el);
    }
    track.replaceChildren(...marks);
    track.style.width = `${TICKS * ruler.tick}px`;
    track.style.setProperty('--tick', `${ruler.tick}px`);
    track.style.setProperty('--every', String(ruler.every));
  }

  function draw() {
    const n = place / ruler.tick;
    if (first === null || (n < first + TICKS / 4 && first > 0) || n > first + (TICKS * 3) / 4) {
      first = Math.max(0, Math.round((n - TICKS / 2) / ruler.every) * ruler.every);
      drawTicks();
    }
    track.style.transform = `translate3d(${(first * ruler.tick - place - LINE_AT).toFixed(2)}px, 0, 0)`;
  }

  function say(amount) {
    shown = amount;
    slider.setAttribute('aria-valuenow', String(amount));
    slider.setAttribute('aria-valuetext', text(amount));
  }

  // Returns whether another amount is under the needle now, which is when the phone ticks
  function moveTo(px) {
    place = clamp(px);
    draw();
    const amount = amountAt(ruler, place, stops);
    if (amount === shown) return false;
    say(amount);
    changed(amount);
    return true;
  }

  function stopGlide() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function show(amount) {
    stopGlide();
    place = pxOf(ruler, amount);
    draw();
    say(amount);
  }

  // Let go: carries on at the finger's speed (px a ms) and slows to rest exactly on an amount
  function glide(speed) {
    stopGlide();
    const from = place;
    rest = pxOf(ruler, amountAt(ruler, clamp(from + speed * GLIDE_MS), stops));
    if (rest === from) return;
    // An ease-out cubic starts at 3 x its average speed: timed so it starts at the finger's speed
    const ms = Math.max(140, Math.min(1000, Math.abs(speed) > 0.001 ? (3 * Math.abs(rest - from)) / Math.abs(speed) : 140));
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      moveTo(from + (rest - from) * (1 - (1 - t) ** 3));
      frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  }

  attachDrag(host, host.querySelector('.hx'), {
    start(x, y) {
      if (!ruler) return false;
      stopGlide();
      drag = { x, raw: rawOf(place, holds), samples: [{ t: performance.now(), place }], from: { x, y, amount: shown } };
      return true;
    },
    move(x, y, haptics) {
      if (!drag) return;
      const { from } = drag;
      if (from && readPull(x - from.x, y - from.y) !== 'wait') {
        // The finger went down, not sideways: it pulls the sheet, so the amount is what it was
        if (y - from.y > 2 * Math.abs(x - from.x)) {
          drag = null;
          if (shown !== from.amount) changed(from.amount);
          show(from.amount);
          return;
        }
        drag.from = null;
      }
      const [low, high] = [lowest(ruler.step, stops), MAX_AMOUNT].map((amount) => rawOf(pxOf(ruler, amount), holds));
      drag.raw = Math.max(low, Math.min(high, drag.raw - (x - drag.x)));
      drag.x = x;
      if (moveTo(placeOf(drag.raw, holds))) haptics.tick();
      const now = performance.now();
      drag.samples = [...drag.samples.filter((s) => now - s.t <= 80), { t: now, place }];
    },
    end(cancelled) {
      if (!drag) return;
      const [a, b] = [drag.samples[0], drag.samples.at(-1)];
      drag = null;
      // A finger held still before letting go has no speed left
      const isMoving = !cancelled && b.t > a.t && performance.now() - b.t < 60;
      glide(isMoving ? (b.place - a.place) / (b.t - a.t) : 0);
    },
  });

  slider.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const next = nextAmount(shown, dir, ruler.step, stops);
    if (next < lowest(ruler.step, stops) || next > MAX_AMOUNT) return;
    show(next);
    changed(next);
  });

  return {
    // Another food: the amount to begin with, and the ones to hold at
    open(food, amount, past) {
      drag = null;
      ruler = rulerOf(food);
      stops = [...new Set([amount, ...past])].sort((a, b) => a - b);
      holds = stops.map((a) => pxOf(ruler, a));
      first = null;
      show(amount);
    },
    // An amount typed by hand
    set(amount) {
      if (amount !== shown) show(Math.min(MAX_AMOUNT, amount));
    },
    // Ends a glide where it was going to rest, for a button tapped before it got there
    settle() {
      if (!frame) return;
      stopGlide();
      moveTo(rest);
    },
    // From the moment a finger lands until it turns out to pull the sheet
    isHeld: () => drag !== null,
  };
}
