// "Goal achieved", which takes the place of the two times in the sleep row of a day's menu for a moment once a
// night newly meets the sleep target. The times roll away as on a drum, the words roll in with a sun that turns
// over to a tick, and the times roll back.
const WORDS = 'Goal achieved';
const BEAT_MS = 130; // the reading stands still this long, so it is seen before it changes
const TURN_MS = 360;
const TURNED_MS = BEAT_MS + TURN_MS; // when the words are in place
const STAY_MS = 2200; // when the reading comes back
const ROW_PX = 40; // the height of the drum in a row

const SUN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4" fill="currentColor" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>';
const TICK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 12.8l5.2 5.2 9.8-11" /></svg>';

const clamp = (v) => Math.max(0, Math.min(1, v));
export const outBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // a little past, then home

/* The rules, with no DOM. t: ms since the words were called for. */

// How the reading and the words lie on the drum, each { y, scale, opacity }, or null while out of sight
export function drumAt(t, high, { isStill = false } = {}) {
  const isBack = t > STAY_MS;
  const since = isBack ? t - STAY_MS : t - BEAT_MS;
  const e = since <= 0 ? 0 : isStill ? 1 : outBack(clamp(since / TURN_MS));
  const face = (angle) => {
    const seen = Math.cos(angle);
    return seen > 0.08 ? { y: Math.sin(angle) * high * 0.62, scale: seen, opacity: seen ** 1.6 } : null;
  };
  const [leaving, coming] = [face(-e * 1.5), face((1 - e) * 1.5)];
  return isBack ? { reading: coming, words: leaving } : { reading: leaving, words: coming };
}

// The sun as a coin with a tick on its other side: how wide it looks, and which side shows
export function coinAt(t, { isStill = false } = {}) {
  const turned = t <= TURNED_MS ? 0 : isStill ? 1 : outBack(clamp((t - TURNED_MS) / TURN_MS));
  const side = Math.cos(turned * Math.PI);
  return { width: Math.max(0.05, Math.abs(side)), isTick: side < 0 };
}

/* readings: the elements of the row whose place the words take. Returns what ends it at once. */
export function sayInRow(row, readings, isStill) {
  const words = document.createElement('span');
  words.className = 'day-row-goal';
  words.setAttribute('aria-hidden', 'true');
  words.innerHTML = `<i>${SUN}${TICK}</i>${WORDS}`;
  row.append(words);
  const duration = STAY_MS + TURN_MS;
  const times = [0];
  for (const from of [BEAT_MS, TURNED_MS, STAY_MS]) for (let ms = 0; ms <= TURN_MS; ms += 20) times.push(from + ms);
  const framesOf = (name) => times.map((t) => {
    const face = drumAt(t, ROW_PX, { isStill })[name];
    return { offset: t / duration, opacity: face?.opacity ?? 0, transform: face ? `translateY(${face.y}px) scaleY(${face.scale})` : 'none' };
  });
  const sideOf = (isTick) => times.map((t) => {
    const coin = coinAt(t, { isStill });
    return { offset: t / duration, opacity: coin.isTick === isTick ? 1 : 0, transform: `scaleX(${coin.width})`, easing: 'step-end' };
  });
  const [sun, tick] = words.querySelectorAll('svg');
  const options = { duration };
  const playing = [words.animate(framesOf('words'), options), sun.animate(sideOf(false), options), tick.animate(sideOf(true), options), ...readings.map((el) => el.animate(framesOf('reading'), options))];
  const stop = () => {
    for (const each of playing) each.cancel();
    words.remove();
  };
  playing[0].onfinish = stop;
  return stop;
}
