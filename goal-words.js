// "Goal achieved", which takes the place of the hours for a moment once a saved night meets the sleep target:
// on the night strip, whose sun turns over and shows a tick meanwhile, or in the row of a day's menu while the
// strip is closed. The reading rolls away as on a drum, the words roll in and stay, and the reading rolls back.
export const WORDS = 'Goal achieved';
const BEAT_MS = 130; // the reading stands still this long, so it is seen before it changes
const TURN_MS = 360;
export const TURNED_MS = BEAT_MS + TURN_MS; // when the words are in place
const COIN_MS = 260; // the tick turning back into the sun
const STAY_MS = 2200; // when the reading comes back
const ROW_PX = 40; // the height of the drum in a row

const clamp = (v) => Math.max(0, Math.min(1, v));
export const outBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // a little past, then home
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/* The rules, with no DOM. t: ms since the words were called for; end: when the reading comes back. */

export const isOver = (t, end = STAY_MS) => t >= end + TURN_MS;

// How the reading and the words lie on the drum, each { y, scale, opacity }, or null while out of sight
export function drumAt(t, high, { end = STAY_MS, isStill = false } = {}) {
  const isBack = t > end;
  const since = isBack ? t - end : t - BEAT_MS;
  const e = since <= 0 ? 0 : isStill ? 1 : outBack(clamp(since / TURN_MS));
  const face = (angle) => {
    const seen = Math.cos(angle);
    return seen > 0.08 ? { y: Math.sin(angle) * high * 0.62, scale: seen, opacity: seen ** 1.6 } : null;
  };
  const [leaving, coming] = [face(-e * 1.5), face((1 - e) * 1.5)];
  return isBack ? { reading: coming, words: leaving } : { reading: leaving, words: coming };
}

// The sun as a coin with a tick on its other side: how wide it looks, and which side shows
export function coinAt(t, { end = STAY_MS, isStill = false } = {}) {
  const turned = t > end ? 1 - (isStill ? 1 : inOut(clamp((t - end) / COIN_MS))) : t <= BEAT_MS ? 0 : isStill ? 1 : outBack(clamp((t - BEAT_MS) / TURN_MS));
  const side = Math.cos(turned * Math.PI);
  return { width: Math.max(0.05, Math.abs(side)), isTick: side < 0 };
}

/* On a canvas: turns the text at x, y into the words, no wider than room */
export function drawWords(c, reading, x, y, { t, end, isStill, high, room }) {
  const { reading: old, words } = drumAt(t, high, { end, isStill });
  for (const [text, face] of [[reading, old], [WORDS, words]]) {
    if (!face) continue;
    const fit = Math.min(1, room / c.measureText(text).width);
    c.save();
    c.globalAlpha *= face.opacity;
    c.translate(x, y + face.y);
    c.scale(fit, fit * face.scale);
    c.fillText(text, 0, 0);
    c.restore();
  }
}

/* In a row of the menu: readings are the elements whose place the words take. Returns what ends it at once. */
export function sayInRow(row, readings, isStill) {
  const words = document.createElement('span');
  words.className = 'day-row-goal';
  words.setAttribute('aria-hidden', 'true');
  words.textContent = WORDS;
  row.append(words);
  const duration = STAY_MS + TURN_MS;
  const times = [0];
  for (const from of [BEAT_MS, STAY_MS]) for (let ms = 0; ms <= TURN_MS; ms += 20) times.push(from + ms);
  const framesOf = (name) => times.map((t) => {
    const face = drumAt(t, ROW_PX, { isStill })[name];
    return { offset: t / duration, opacity: face?.opacity ?? 0, transform: face ? `translateY(${face.y}px) scaleY(${face.scale})` : 'none' };
  });
  const options = { duration };
  const playing = [words.animate(framesOf('words'), options), ...readings.map((el) => el.animate(framesOf('reading'), options))];
  const stop = () => {
    for (const each of playing) each.cancel();
    words.remove();
  };
  playing[0].onfinish = stop;
  return stop;
}
