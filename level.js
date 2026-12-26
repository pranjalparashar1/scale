// The level in Align: how the phone is held, felt by its motion sensor, against how it was held for the outline.
// Two short lines at the edges stay still and two move with the phone; where they meet, the angle is right.
// Angles are in degrees. `lean` is how far the screen leans back from upright (90: lying down, screen up) and
// `roll` how far the phone is turned to the right, as seen by whoever looks at the screen.

const NEAR = 2; // right when both are this close
const AWAY = 3; // and wrong again only past this, so it doesn't flicker at the edge
const HINT = 12; // from here on a sentence says which way to go
const HINT_ENDS = 8;
const FLAT = 0.2; // under this share of gravity along the screen, which way it is turned is only noise
const RISE = 0.85; // how far the lines move for each degree, in hundredths of the picture's height
const RISE_MOST = 38;
const EASE = 0.4; // share of each new reading that is taken, against the hand's shaking

/* The rules, with no DOM */

const rad = Math.PI / 180;
const turn = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180; // -180 to 180

// Which way down is for the phone at these sensor angles: [right, up, out of the screen]. The sensor's own two
// angles jump when the phone is upright, which is just where it is held for a photo; this doesn't.
export function downOf(beta, gamma) {
  const [b, g] = [beta * rad, gamma * rad];
  return [Math.cos(b) * Math.sin(g), -Math.sin(b), -Math.cos(b) * Math.cos(g)];
}

// How the phone is held, with `screenAngle` as the screen has turned to follow it
export function holdOf([right, up, out], screenAngle = 0) {
  const along = Math.hypot(right, up);
  return {
    lean: Math.atan2(-out, along) / rad,
    roll: along < FLAT ? 0 : turn(Math.atan2(right, -up) / rad + screenAngle),
  };
}

// How far off it is, and whether that is right; `was` is the answer before
export function compare(hold, aim, was = null) {
  const lean = hold.lean - aim.lean;
  const roll = turn(hold.roll - aim.roll);
  const most = Math.max(Math.abs(lean), Math.abs(roll));
  const isRight = most <= (was?.isRight ? AWAY : NEAR);
  let hint = '';
  if (most >= (was?.hint ? HINT_ENDS : HINT)) {
    if (Math.abs(lean) >= Math.abs(roll)) hint = lean > 0 ? 'Bring the top of the phone towards you.' : 'Tip the top of the phone away from you.';
    else hint = roll > 0 ? 'Turn the phone to the left.' : 'Turn the phone to the right.';
  }
  return { lean, roll, isRight, hint };
}

// Where the moving lines are. They act as the horizon in the picture, so with the back camera, which looks
// down as the phone leans back, they go the other way
export function lineAt({ lean, roll, isRight }, isBack) {
  if (isRight) return { rise: 0, slant: 0 };
  const rise = Math.max(-RISE_MOST, Math.min(RISE_MOST, lean * RISE * (isBack ? -1 : 1)));
  return { rise, slant: -roll };
}

/* On screen. getAim() gives the angle to go for, isBack() whether the back camera is on */
export function mountLevel(stage, { getAim, isBack }) {
  const lines = document.getElementById('align-level-lines');
  const hint = document.getElementById('align-hint');
  const Sensor = window.DeviceOrientationEvent;
  let isOn = false; // while Align is open
  let isAllowed = false;
  let isRefused = false;
  let down = null;
  let seen = null; // what the screen shows
  let frame = 0;

  const screenAngle = () => window.orientation ?? window.screen.orientation?.angle ?? 0;

  function clear() {
    window.removeEventListener('deviceorientation', feel);
    cancelAnimationFrame(frame);
    frame = 0;
    down = null;
    seen = null;
    stage.classList.remove('has-level', 'is-level');
    hint.textContent = '';
  }

  function sync() {
    clear();
    if (isOn && isAllowed && !document.hidden) window.addEventListener('deviceorientation', feel);
  }

  function feel({ beta, gamma }) {
    if (beta == null || gamma == null) return; // a computer without the sensor
    const now = downOf(beta, gamma);
    down = down ? down.map((v, n) => v + (now[n] - v) * EASE) : now;
    frame ||= requestAnimationFrame(draw);
  }

  function draw() {
    frame = 0;
    seen = compare(holdOf(down, screenAngle()), getAim(), seen);
    const { rise, slant } = lineAt(seen, isBack());
    lines.style.transform = `translate3d(0, ${rise.toFixed(2)}%, 0) rotate(${slant.toFixed(2)}deg)`;
    stage.classList.add('has-level');
    stage.classList.toggle('is-level', seen.isRight);
    if (hint.textContent !== seen.hint) hint.textContent = seen.hint;
  }

  document.addEventListener('visibilitychange', sync);

  return {
    // iPhones ask before they let a page feel the tilt, and only in answer to a tap, so this has to be called
    // straight from one. Resolves once it is answered; with no answer to wait for, at once.
    async ask() {
      if (!Sensor) return;
      if (!isAllowed && typeof Sensor.requestPermission === 'function') {
        const answer = await Sensor.requestPermission().catch(() => 'no tap');
        isRefused = answer === 'denied';
        isAllowed = answer === 'granted';
      } else {
        isAllowed = true;
      }
      sync();
    },
    isRefused: () => isRefused,
    turnOn() {
      isOn = true;
      sync();
    },
    turnOff() {
      isOn = false;
      clear();
    },
    // How the phone is held right now, for a photo taken now; null when it can't be felt
    read() {
      if (!down) return null;
      const { lean, roll } = holdOf(down, screenAngle());
      return [Math.round(lean * 10) / 10, Math.round(roll * 10) / 10];
    },
  };
}
