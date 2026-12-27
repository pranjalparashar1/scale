// The night as a strip with a moon and a sun to drag, in the menu of a day (day-menu.js). At rest all of it
// is in view; a finger that holds still stretches it round itself until 5 minutes are wide enough to land on.
import { TURNED_MS, coinAt, drawWords, isOver, outBack } from './goal-words.js';
import { MINUTES_PER_DAY, formatClock, formatSleep, getSleepStatus, minutesAsleep, sleepBarColour } from './scale-core.js';

const STEP = 5; // minutes
const SHORTEST = 15;
const FINE = 1.5; // px a minute once stretched, so 7.5 px a step
const STILL_MS = 260; // a finger this long in one place stretches the strip
const STILL_PX = 4;
const STRETCH_MS = 240;
const BACK_MS = 340;
const EDGE_PX = 26; // so close to an end the strip runs on by itself
const RUN = 0.2; // px a ms at most
const BAR = 40; // px high, the hours under it
const GRIP = 14;
const REST_PX = 12; // of finger for which an end rests on the sleep target
const REST_MS = 350; // and for which the strip doesn't run on by itself there
const DIP_MS = 460;
const WHEEL_MS = 320; // an end going to the time the iPhone's wheel was turned to
const WHEEL_EDGE = 6; // px left beside it when the strip has to show more to have it in view

/* The rules, with no DOM. A night is { bed, wake } in minutes after the midnight before waking, so bed is
   mostly below 0 and nothing jumps at midnight. */

export const wrapClock = (minutes) => ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

export const nightOf = (bed, wake) => ({ bed: wake - minutesAsleep(bed, wake), wake });

// The night after its bed, its wake or both of them went to a minute, which rests on a step
export function moveNight({ bed, wake }, part, minute) {
  const to = Math.round(minute / STEP) * STEP;
  if (part === 'bed') return { bed: Math.max(wake - MINUTES_PER_DAY + SHORTEST, Math.min(wake - SHORTEST, to)), wake };
  if (part === 'wake') return { bed, wake: Math.max(bed + SHORTEST, Math.min(bed + MINUTES_PER_DAY - SHORTEST, to)) };
  return { bed: to, wake: wake + to - bed };
}

// Where a dragged end goes that comes from too short a night: it rests on the target for `room` minutes of
// finger. A target between two steps counts from the first step that meets it
export function restOnTarget({ bed, wake }, part, minute, target, room) {
  if (part === 'both') return minute;
  const isWake = part === 'wake';
  const goal = isWake ? Math.ceil((bed + target) / STEP) * STEP : Math.floor((wake - target) / STEP) * STEP;
  const past = isWake ? minute - goal : goal - minute;
  if (past <= 0) return minute;
  const kept = Math.max(0, past - room);
  return isWake ? goal + kept : goal - kept;
}

// How far the night is pushed in as it meets the target, 0 to 1, ms after it did
export function dipAt(ms) {
  if (ms <= 0 || ms >= DIP_MS) return 0;
  return ms < 220 ? 1 - (1 - Math.min(1, ms / 180)) ** 3 : Math.max(0, 1 - outBack((ms - 220) / (DIP_MS - 220)));
}

// What a strip of this width shows at rest: the night with an hour and a half on both sides.
// from: the minute at its left edge; scale: px a minute
export function restView({ bed, wake }, width) {
  return { from: bed - 95, scale: width / (wake - bed + 190) };
}

// The view while one end follows the iPhone's time wheel: the one the wheel opened on, so that the bar itself is
// seen to grow or shrink. An end that would leave it has more shown on its side; the other end never moves
export function wheelView(view, { bed, wake }, part, width) {
  const placeOf = (minute) => (minute - view.from) * view.scale;
  if (placeOf(bed) >= WHEEL_EDGE && placeOf(wake) <= width - WHEEL_EDGE) return view;
  const still = part === 'bed' ? wake : bed;
  const x = placeOf(still);
  const scale = (part === 'bed' ? x - WHEEL_EDGE : width - WHEEL_EDGE - x) / (wake - bed);
  return { from: still - x / scale, scale };
}

// The same night, on the day that leaves the end which is not being set where it was
export function besideNight(next, night, part) {
  const still = part === 'bed' ? 'wake' : 'bed';
  const days = Math.round((night[still] - next[still]) / MINUTES_PER_DAY) * MINUTES_PER_DAY;
  return { bed: next.bed + days, wake: next.wake + days };
}

// The view stretched part of the way, 0 to 1, with a minute kept at its place on the screen
export function stretchView(scaleAtRest, share, minute, px) {
  const eased = 1 - (1 - share) ** 3;
  const scale = scaleAtRest * (FINE / scaleAtRest) ** eased;
  return { from: minute - px / scale, scale };
}

// What a finger at x takes hold of, or null beside the night
export function partAt(x, bedX, wakeX) {
  if (x < bedX - 34 || x > wakeX + 34) return null;
  const reach = Math.min(48, Math.max(20, (wakeX - bedX) / 3));
  if (x < bedX + reach) return 'bed';
  return x > wakeX - reach ? 'wake' : 'both';
}

// The marks under the night: minutes between two of them, and between two with a name
export function marksFor(scale) {
  if (scale > 0.9) return { step: 5, named: scale > 1.2 ? 30 : 60 };
  const hour = scale * 60;
  return { step: scale > 0.55 ? 15 : 60, named: hour > 62 ? 60 : hour > 31 ? 120 : hour > 21 ? 180 : 360 };
}

const nameOf = (minute) => {
  const [digits, half] = formatClock(wrapClock(minute)).split('\u00a0');
  return digits.endsWith(':00') ? `${digits.slice(0, -3)} ${half}` : digits;
};

/* host: the strip's element, with its canvas, two unseen sliders for VoiceOver and the haptic switch.
   app: { attachDrag, reduceMotion, sleepTarget() }
   on.moved(bed, wake, part) with every step, part being what is dragged; on.rested(hasMoved) on letting go. */
export function createNightStrip(host, app, on) {
  const canvas = host.querySelector('canvas');
  const sliders = [...host.querySelectorAll('[data-end]')];
  const [moon, sun] = [...host.querySelectorAll('path')].map((path) => new Path2D(path.getAttribute('d')));
  let night = { bed: 0, wake: 0 };
  let seen = night; // the night as it is drawn, on its way to that one while a time wheel is turned
  let view = null;
  let wheel = null; // the view the wheel opened on, while it is open
  let frame = 0;
  let drag = null; // the finger: { part, x, x0, off, scale, share, isStretching, stillX, stillAt, then, hasMoved, wasMet, restUntil, haptics }
  let metAt = -Infinity; // when the night last met the target under a finger
  let words = null; // "Goal achieved" in the place of the hours: { at, end }
  let wordsFrame = 0;

  const place = (minute) => (minute - view.from) * view.scale;
  const minuteAt = (x) => view.from + x / view.scale;
  const isMet = () => getSleepStatus((night.wake - night.bed) / 60, app.sleepTarget()) === 'met';

  function draw() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const [pxW, pxH] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== pxW || canvas.height !== pxH) Object.assign(canvas, { width: pxW, height: pxH });
    const c = canvas.getContext('2d');
    const style = getComputedStyle(canvas);
    const [blue, yellow] = [style.getPropertyValue('--sleep').trim(), style.getPropertyValue('--sun').trim()];
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const target = app.sleepTarget();
    const hours = (seen.wake - seen.bed) / 60;
    const [bedX, wakeX] = [place(seen.bed), place(seen.wake)];
    const bar = (from, to, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(from, 0, to - from, BAR, Math.min(12, (to - from) / 2));
      c.fill();
    };
    const now = performance.now();
    const said = words && { t: now - words.at, end: words.end, isStill: app.reduceMotion() };
    const dip = app.reduceMotion() ? 0 : dipAt(now - metAt);
    c.save();
    if (dip) {
      const middle = (Math.max(bedX, 0) + Math.min(wakeX, w)) / 2;
      c.translate(middle, BAR / 2 + dip * 0.6);
      c.scale(1 - 0.014 * dip, 1 - 0.052 * dip);
      c.translate(-middle, -BAR / 2);
    }
    // Where the night would end with the target met, then the night, in the colour of its bar on the graph
    bar(bedX, place(seen.bed + target * 60), 'rgba(255, 255, 255, 0.09)');
    const short = sleepBarColour(hours, target);
    bar(bedX, wakeX, short ?? blue);
    if (wakeX - bedX > 170) {
      c.fillStyle = short ? '#ffffff' : '#000000';
      c.font = `700 17px ${style.fontFamily}`;
      const x = Math.max(50, Math.min(w - 50, (Math.max(bedX, 0) + Math.min(wakeX, w)) / 2));
      if (said) drawWords(c, formatSleep(hours), x, BAR / 2 + 1, { ...said, high: BAR, room: Math.min(wakeX, w) - Math.max(bedX, 0) - 74 });
      else c.fillText(formatSleep(hours), x, BAR / 2 + 1);
    }
    const inset = Math.min(GRIP + 6, (wakeX - bedX) / 2);
    for (const [part, x, color] of [['bed', bedX + inset, blue], ['wake', wakeX - inset, yellow]]) {
      const isHeld = drag?.part === part;
      c.save();
      c.translate(x, BAR / 2);
      c.fillStyle = isHeld ? style.color : '#000000';
      c.beginPath();
      c.arc(0, 0, GRIP, 0, 2 * Math.PI);
      c.fill();
      c.scale(GRIP / 19.2, GRIP / 19.2);
      c.translate(-12, -12);
      c.fillStyle = isHeld ? '#000000' : color;
      c.strokeStyle = c.fillStyle;
      if (part === 'bed') {
        c.fill(moon);
      } else {
        const coin = said ? coinAt(said.t, said) : { width: 1, isTick: false };
        c.translate(12, 12);
        c.scale(coin.width, 1);
        c.translate(-12, -12);
        c.lineCap = 'round';
        c.beginPath();
        if (coin.isTick) {
          c.lineWidth = 3.4;
          c.lineJoin = 'round';
          c.moveTo(4.6, 12.8);
          c.lineTo(9.8, 18);
          c.lineTo(19.6, 7);
          c.stroke();
          c.restore();
          continue;
        }
        c.arc(12, 12, 4.4, 0, 2 * Math.PI);
        c.fill();
        c.lineWidth = 2.4;
        c.stroke(sun);
      }
      c.restore();
    }
    c.restore();
    c.font = `600 12px ${style.fontFamily}`;
    const { step, named } = marksFor(view.scale);
    for (let at = Math.ceil(view.from / step) * step; place(at) <= w; at += step) {
      const x = place(at);
      const [tall, light] = at % 60 === 0 ? [9, 0.6] : at % 30 === 0 ? [7, 0.4] : [5, 0.22];
      c.fillStyle = `rgba(255, 255, 255, ${light})`;
      c.fillRect(x - 0.75, BAR + 6, 1.5, tall);
      if (at % named !== 0 || x < 22 || x > w - 22) continue;
      c.fillStyle = 'rgba(255, 255, 255, 0.64)';
      c.fillText(nameOf(at), x, BAR + 25);
    }
  }

  function name() {
    for (const slider of sliders) {
      const minutes = wrapClock(night[slider.dataset.end]);
      slider.setAttribute('aria-valuenow', String(minutes));
      slider.setAttribute('aria-valuetext', `${formatClock(minutes)}, ${formatSleep((night.wake - night.bed) / 60)}`);
    }
  }

  // Returns whether it went to another step
  function move(part, minute) {
    const next = moveNight(night, part, minute);
    if (next.bed === night.bed && next.wake === night.wake) return false;
    night = seen = next;
    name();
    on.moved(wrapClock(night.bed), wrapClock(night.wake), part);
    return true;
  }

  function follow() {
    let minute = minuteAt(drag.x - drag.off);
    if (!drag.wasMet) minute = restOnTarget(night, drag.part, minute, app.sleepTarget() * 60, REST_PX / view.scale);
    const wasMet = isMet();
    if (!move(drag.part, minute)) return;
    drag.hasMoved = true;
    if (!wasMet && isMet()) {
      metAt = performance.now();
      if (!drag.wasMet) drag.restUntil = metAt + REST_MS;
    }
    drag.haptics.tick();
  }

  // Each frame while a finger is down: the wait for it to be still, the stretch, and running on at an end
  function step() {
    const now = performance.now();
    const ms = Math.min(40, now - drag.then);
    drag.then = now;
    if (!drag.isStretching && view.scale < FINE && now - drag.stillAt > STILL_MS) {
      drag.isStretching = true;
      drag.haptics.tick(true);
    }
    if (drag.isStretching && drag.share < 1) {
      drag.share = Math.min(1, drag.share + ms / STRETCH_MS);
      const x = drag.x - drag.off;
      view = stretchView(drag.scale, drag.share, minuteAt(x), x);
    }
    const right = canvas.clientWidth - EDGE_PX;
    const over = drag.x > right && drag.x > drag.x0 + 6 ? drag.x - right : drag.x < EDGE_PX && drag.x < drag.x0 - 6 ? drag.x - EDGE_PX : 0;
    if (over && now > drag.restUntil) {
      view.from += (Math.max(-1, Math.min(1, over / 40)) * RUN * ms) / view.scale;
      follow();
    }
    draw();
    frame = requestAnimationFrame(step);
  }

  // The strip goes to its night, and to a view: by itself the whole night, from edge to edge
  function glide(to = restView(night, canvas.clientWidth), ms = BACK_MS) {
    cancelAnimationFrame(frame);
    const w = canvas.clientWidth;
    const [left, right] = [view.from, minuteAt(w)];
    const [leftTo, rightTo] = [to.from, to.from + w / to.scale];
    const [was, next] = [seen, night];
    const began = performance.now();
    const go = (now) => {
      const t = app.reduceMotion() ? 1 : Math.max(0, Math.min(1, (now - began) / ms));
      const eased = 1 - (1 - t) ** 3;
      const from = left + (leftTo - left) * eased;
      view = { from, scale: w / (right + (rightTo - right) * eased - from) };
      seen = t < 1 ? { bed: was.bed + (next.bed - was.bed) * eased, wake: was.wake + (next.wake - was.wake) * eased } : next;
      draw();
      frame = t < 1 ? requestAnimationFrame(go) : 0;
    };
    frame = requestAnimationFrame(go);
  }

  // "Goal achieved" in the place of the hours for a moment, and a tick on the sun
  function sayGoal() {
    words = { at: performance.now() };
    cancelAnimationFrame(wordsFrame);
    const next = () => {
      if (!frame && view) draw();
      if (words && isOver(performance.now() - words.at, words.end)) words = null;
      wordsFrame = words ? requestAnimationFrame(next) : 0;
    };
    next();
  }

  // The hours come back, as a finger needs them
  function endWords() {
    if (words) words.end ??= Math.max(TURNED_MS, performance.now() - words.at);
  }

  function letGo() {
    if (!drag) return;
    const { hasMoved } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    frame = 0;
    if (canvas.clientWidth) glide();
    on.rested(hasMoved);
  }

  app.attachDrag(host, host.querySelector('.hx'), {
    start(clientX, y, haptics) {
      if (drag || !view) return false;
      const x = clientX - canvas.getBoundingClientRect().left;
      const part = partAt(x, place(night.bed), place(night.wake));
      if (!part) return false;
      cancelAnimationFrame(frame);
      seen = night;
      const now = performance.now();
      // The end moves as far as the finger does, so it never jumps to it
      drag = { part, x, x0: x, off: x - place(part === 'wake' ? night.wake : night.bed), scale: view.scale, share: 0, isStretching: false, stillX: x, stillAt: now, then: now, isMoving: false, hasMoved: false, wasMet: isMet(), restUntil: 0, haptics };
      endWords();
      frame = requestAnimationFrame(step);
      return true;
    },
    move(clientX, y, haptics) {
      if (!drag) return;
      drag.x = clientX - canvas.getBoundingClientRect().left;
      drag.haptics = haptics;
      if (!drag.isMoving && Math.abs(drag.x - drag.x0) < 3) return; // a finger that only rests
      drag.isMoving = true;
      if (Math.abs(drag.x - drag.stillX) > STILL_PX) Object.assign(drag, { stillX: drag.x, stillAt: performance.now() });
      follow();
    },
    end: letGo,
  });

  // From a keyboard or VoiceOver: 5 minutes, or an hour
  for (const slider of sliders) {
    slider.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60 }[e.key];
      if (!by || drag) return;
      e.preventDefault();
      const { end } = slider.dataset;
      if (move(end, night[end] + by)) on.rested(true);
    });
  }

  return {
    letGo,
    sayGoal,
    hushGoal() {
      words = null;
    },
    // Shows a night, but never takes it from under a finger. onWheel: the end a time wheel is setting, if one is
    show(bed, wake, onWheel = null) {
      if (drag) return;
      const w = canvas.clientWidth;
      let next = nightOf(bed, wake);
      const isSame = wrapClock(next.bed - night.bed) === 0 && wrapClock(next.wake - night.wake) === 0;
      if (w && view && (onWheel || wheel)) {
        if (isSame && onWheel) return;
        if (onWheel) next = besideNight(next, night, onWheel);
        else if (isSame) next = night;
        if (onWheel) wheel ??= restView(night, w);
        night = next;
        name();
        endWords();
        if (onWheel) glide(wheelView(wheel, night, onWheel, w), WHEEL_MS);
        else {
          wheel = null;
          glide();
        }
        return;
      }
      wheel = null;
      if (isSame && frame) return; // on its way back already
      night = seen = next;
      name();
      cancelAnimationFrame(frame);
      frame = 0;
      if (!w) return;
      view = restView(night, w);
      draw();
    },
  };
}
