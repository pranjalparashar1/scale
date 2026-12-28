// The button in the corner of the calendar page while a day's menu is open: "Log today" has drawn together into
// its plus (styles.css), which has turned into a tick, grey until something was changed and then yellow, and away while the iPhone's keyboard is up. It widens to
// ask about a number that looks mistyped. day-menu.js says what it shows and does the saving.

const TURN_MS = 380;
const FADE_MS = 200; // as .plus-today in styles.css

// The two strokes, as [x, y] of both ends, first in the plus and then in the tick
const STROKES = [
  [[[12, 4.5], [12, 19.5]], [[19.2, 7], [9.6, 17]]],
  [[[4.5, 12], [19.5, 12]], [[4.8, 12.2], [9.6, 17]]],
];

// A stroke on its way: at 0 it is in the plus, at 1 in the tick, and a little past 1 it overshoots
export function strokeAt([plus, tick], at) {
  return plus.map(([x, y], n) => [x + (tick[n][0] - x) * at, y + (tick[n][1] - y) * at]);
}

/* root: the #plus-today element */
export function mountSaveButton(root, { reduceMotion }) {
  const button = root.querySelector('button');
  const words = root.querySelector('.save-ask');
  const paths = [...root.querySelectorAll('path')];
  let at = 0;
  let to = 0;
  let frame = 0;
  let fadeTimer = 0; // runs while it fades away as a tick

  function draw(next) {
    at = next;
    paths.forEach((path, n) => {
      path.setAttribute('d', `M${strokeAt(STROKES[n], at).map((point) => point.map((v) => v.toFixed(2)).join(' ')).join('L')}`);
    });
  }

  function turn(next) {
    if (next === to) return;
    to = next;
    cancelAnimationFrame(frame);
    if (reduceMotion()) {
      draw(to);
      return;
    }
    const [from, t0] = [at, performance.now()];
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / TURN_MS));
      draw(t === 1 ? to : from + (to - from) * (1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2)); // a little past its end, and back
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  // A plus at once, while nobody sees it: it may be needed again, after an Undo or the next morning
  function reset() {
    clearTimeout(fadeTimer);
    fadeTimer = 0;
    cancelAnimationFrame(frame);
    root.classList.remove('is-ready', 'is-asking');
    to = 0;
    draw(0);
  }

  return {
    open() {
      if (fadeTimer) reset();
      root.classList.add('is-open');
      turn(1);
    },
    // isReady: whether there is anything to save
    render(isReady) {
      root.classList.toggle('is-ready', isReady);
      button.setAttribute('aria-label', isReady ? 'Save' : 'Close');
    },
    // question: "Save 171.40 kg?", or nothing for the tick alone. Called after render
    ask(question) {
      if (question) words.textContent = question; // the last one stays in it, out of sight
      root.classList.toggle('is-asking', question !== '');
      if (question) button.setAttribute('aria-label', question);
    },
    // Not there while the iPhone's keyboard is up, which has a tick of its own
    setAway(isAway) {
      root.classList.toggle('is-away', isAway);
    },
    saved() {
      if (reduceMotion()) return;
      button.animate([{ transform: 'none' }, { transform: 'scale(1.16)', offset: 0.35 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    },
    refuse() {
      if (reduceMotion()) return;
      button.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340 });
    },
    // A plus again, if today still lacks something. Otherwise it fades away as it is
    close() {
      root.classList.remove('is-open', 'is-away', 'is-asking');
      button.setAttribute('aria-label', 'Log today');
      if (!root.classList.contains('is-due')) {
        fadeTimer = setTimeout(reset, FADE_MS);
        return;
      }
      root.classList.remove('is-ready');
      turn(0);
    },
  };
}
