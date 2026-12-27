// The nights of a month that met the sleep target as a constellation, drawn over the calendar once a day's
// menu closes on a night that newly met it (app.js calls it). The days step back, a star lights for each of
// those nights by date and last night's flares last, while the count beside the target goes up with them.
import { outBack } from './goal-words.js';

const FIRST_MS = 380; // when the first star lights
const GAP_MS = 135; // between two stars, less in a month with many, so that all are lit within
const ALL_MS = 1750;
const LAST_WAIT_MS = 330; // more before the last one
const AFTER_MS = 1750; // from the last star to the end
const MARGIN = 70; // px the drawing reaches past the calendar

const TAU = 2 * Math.PI;
const span = (t, from, ms) => Math.max(0, Math.min(1, (t - from) / ms));
const outCubic = (t) => 1 - (1 - t) ** 3;
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const mix = (a, b, t) => a + (b - a) * t;

/* The plan, with no DOM. spots: the places of the nights by date, { x, y, isLast }, one of them last.
   Returns the stars in the order they light, each with its time, and the lines: every star is joined to the
   nearest one of the figure so far, and a line grows out of the star that lit earlier to reach the later one
   as it lights. */
export function planStars(spots) {
  const last = spots.find((spot) => spot.isLast);
  const stars = [...spots.filter((spot) => spot !== last), last].map((spot) => ({ ...spot }));
  const gap = Math.min(GAP_MS, ALL_MS / stars.length);
  const flareAt = FIRST_MS + (stars.length - 1) * gap + LAST_WAIT_MS;
  stars.forEach((star, i) => {
    star.at = star.isLast ? flareAt : FIRST_MS + i * gap;
  });
  const joined = [stars.at(-1)];
  const left = new Set(stars.slice(0, -1));
  const lines = [];
  while (left.size) {
    let best = null;
    for (const a of joined) {
      for (const b of left) {
        const far = Math.hypot(a.x - b.x, a.y - b.y);
        if (!best || far < best.far) best = { a, b, far };
      }
    }
    left.delete(best.b);
    joined.push(best.b);
    const [from, to] = best.a.at < best.b.at ? [best.a, best.b] : [best.b, best.a];
    const at = Math.max(from.at, to.at - 300);
    lines.push({ from, to, at, ms: to.at - at });
  }
  return { stars, lines, gap, flareAt, endAt: flareAt + AFTER_MS };
}

/* The same shifts for the same month every time, so its figure stays the one the owner knows */
function chance(seed) {
  let at = seed;
  return () => {
    at = (at * 16807) % 2147483647;
    return at / 2147483647;
  };
}

/* grid: the calendar's days; count: the bullseye with its count; room: the px the count may grow into.
   isMet(tile): whether a day has a star; date: the day whose star comes last. onEnd is called once it is over,
   by itself or by a touch, a key, a scroll or the app going away. Returns what ends it, or null without a star. */
export function showConstellation({ grid, count, room, isMet, date, onEnd }) {
  const tiles = [...grid.children].filter((tile) => !tile.classList.contains('is-outside'));
  const nights = tiles.filter(isMet);
  if (!nights.some((tile) => tile.dataset.date === date)) return null;

  const random = chance(23);
  const box = grid.getBoundingClientRect();
  const { stars, lines, gap, flareAt, endAt } = planStars(nights.map((tile) => {
    const { left, top, width, height } = tile.getBoundingClientRect();
    return {
      x: left + width / 2 + (random() - 0.5) * 16,
      y: top + height / 2 + (random() - 0.5) * 16,
      size: 1.8 + random() * 1.6,
      turn: random() * TAU,
      isLast: tile.dataset.date === date,
    };
  }));
  const dust = Array.from({ length: 60 }, () => ({ x: random() * window.innerWidth, y: box.top - 20 + random() * (box.height + 50), size: 0.4 + random() * 0.6, turn: random() * TAU }));

  const [icon, number] = [count.querySelector('svg'), count.lastElementChild];
  const final = number.textContent;
  const of = final.split(' of ')[1];
  const [countBox, iconBox] = [count.getBoundingClientRect(), icon.getBoundingClientRect()];
  const grown = Math.max(1, Math.min(1.75, room / countBox.width));
  const pivot = countBox.top + countBox.height * 0.6;
  const target = {
    x: countBox.left + (iconBox.left + iconBox.width * 0.46 - countBox.left) * grown,
    y: pivot + (iconBox.top + iconBox.height * 0.54 - pivot) * grown,
    r: iconBox.width * 0.4 * grown,
  };

  // Over the calendar and its header only, from side to side
  const top = Math.max(0, countBox.top - MARGIN);
  const [w, h] = [window.innerWidth, Math.min(window.innerHeight, box.bottom + MARGIN) - top];
  const ratio = Math.min(3, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.className = 'constellation';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `top:${top}px;height:${h}px`;
  Object.assign(canvas, { width: Math.round(w * ratio), height: Math.round(h * ratio) });
  document.body.append(canvas);
  const c = canvas.getContext('2d');
  const colour = getComputedStyle(icon).color;

  const playing = [];
  const play = (el, frames, options) => playing.push(el.animate(frames, options));
  for (const tile of tiles) play(tile, [{}, { opacity: 0.07, offset: 0.09 }, { opacity: 0.07, offset: 0.84 }, {}], { duration: endAt });
  count.classList.add('is-counting');
  const large = { transform: `scale(${grown})`, color: '#ffffff' };
  play(count, [
    { transform: 'none', easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
    { ...large, offset: 300 / endAt },
    { ...large, offset: 1 - 420 / endAt, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    { transform: 'none' },
  ], { duration: endAt });

  let counted = 0;
  number.textContent = `0 of ${of}`;
  function countOn(lit) {
    counted = lit;
    if (lit < stars.length) {
      number.textContent = `${lit} of ${of}`;
      play(icon, [{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: Math.max(90, gap) });
      return;
    }
    number.textContent = final;
    play(icon, [{ transform: 'none' }, { transform: 'scale(0.72)', offset: 0.18 }, { transform: 'scale(1.3)', offset: 0.5 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
    play(number, [{ transform: 'scale(1.32)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)' });
  }

  function dot(x, y, r, light) {
    c.globalAlpha = light;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }

  function ring(x, y, from, to, share, light) {
    if (share <= 0 || share >= 1) return;
    c.globalAlpha = light * (1 - share) * 0.9;
    c.beginPath();
    c.arc(x, y, mix(from, to, outCubic(share)), 0, TAU);
    c.stroke();
  }

  // Four long points and four short ones between them
  function flare(x, y, long, waist) {
    c.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const [angle, reach] = [(i / 8) * TAU, i % 2 ? waist : long];
      c.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    c.closePath();
    c.fill();
  }

  function draw(t) {
    c.setTransform(ratio, 0, 0, ratio, 0, -top * ratio);
    c.clearRect(0, top, w, h);
    const seen = span(t, 0, 350) * (1 - span(t, endAt - 620, 480));
    c.fillStyle = '#ffffff';
    for (const { x, y, size, turn } of dust) dot(x, y, size, seen * (0.3 + 0.2 * Math.sin(t / 300 + turn)));
    c.strokeStyle = colour;
    c.lineWidth = 1.5;
    c.lineCap = 'round';
    c.globalAlpha = seen * 0.75;
    for (const { from, to, at, ms } of lines) {
      const part = inOut(span(t, at, ms));
      if (!part) continue;
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.lineTo(mix(from.x, to.x, part), mix(from.y, to.y, part));
      c.stroke();
    }
    for (const { x, y, size, turn, at, isLast } of stars) {
      const isLit = t >= at;
      const light = seen * (isLit ? 1 : 0.28);
      if (isLast) {
        const lit = span(t, at, 260);
        dot(x, y, 3 + 2 * lit, light);
        if (!isLit) continue;
        flare(x, y, Math.max(0, outBack(lit)) * (34 - 14 * outCubic(span(t, at + 200, 700))) + Math.sin(t / 180) * 1.2, 3.4);
        ring(x, y, 8, 62, span(t, at, 700), seen);
      } else {
        dot(x, y, size * (1 + (isLit ? 1.7 * Math.exp((at - t) / 130) : 0) + 0.18 * Math.sin(t / 210 + turn)), light);
      }
    }
    ring(target.x, target.y, target.r, target.r + 26, span(t, flareAt, 620), 1);
  }

  let frame = 0;
  const listening = new AbortController();
  function end() {
    if (listening.signal.aborted) return;
    listening.abort();
    cancelAnimationFrame(frame);
    for (const each of playing) each.cancel();
    canvas.remove();
    count.classList.remove('is-counting');
    // Unless the calendar was drawn again meanwhile
    if (counted < stars.length && number.textContent === `${counted} of ${of}`) number.textContent = final;
    onEnd();
  }
  const began = performance.now();
  function step() {
    const t = performance.now() - began;
    if (t >= endAt) {
      end();
      return;
    }
    const lit = stars.filter((star) => star.at <= t).length;
    if (lit > counted) countOn(lit);
    draw(t);
    frame = requestAnimationFrame(step);
  }
  step();
  for (const type of ['pointerdown', 'keydown', 'scroll', 'resize']) window.addEventListener(type, end, { capture: true, passive: true, signal: listening.signal });
  document.addEventListener('visibilitychange', end, { signal: listening.signal });
  return end;
}
