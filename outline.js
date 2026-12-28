// The owner's own outline for the photos: they tap a few places on a photo of themselves, in their own mirror,
// and the outline is drawn through them. A place the mirror cuts off is left out, and the outline ends there.
// It is kept as the tapped places, never as a picture, in the 300 by 400 units of the outline's drawing.

const OUTLINES_KEY = 'scale.v1.outlines';
const [WIDTH, HEIGHT] = [300, 400];
const LEAST = 3; // places tapped, below which there is no outline to speak of

// What is asked for, in order. Left and right are as on the screen.
export const STEPS = {
  body: [
    ['head', 'Tap the top of your head.'],
    ['chin', 'Tap your chin.'],
    ['shoulderL', 'Tap the edge of the shoulder on the left.'],
    ['shoulderR', 'Tap the edge of the shoulder on the right.'],
    ['waistL', 'Tap your waist, on the left of the photo.'],
    ['waistR', 'Tap your waist, on the right of the photo.'],
    ['hipL', 'Tap your hips, on the left of the photo.'],
    ['hipR', 'Tap your hips, on the right of the photo.'],
    ['legL', 'Tap the outside of the leg on the left, as low as it shows.'],
    ['legR', 'Tap the outside of the leg on the right, as low as it shows.'],
  ],
  face: [
    ['eyeL', 'Tap the eye on the left.'],
    ['eyeR', 'Tap the eye on the right.'],
    ['head', 'Tap the top of your head.'],
    ['chin', 'Tap your chin.'],
    ['sideL', 'Tap the left edge of your face, level with your eyes.'],
    ['sideR', 'Tap the right edge of your face, level with your eyes.'],
  ],
};

// What each place means, for whoever isn't sure: the words behind the "i" beside the question, and a picture of
// the place. `at` is the dot in the figure and `view` the square of it that shows, [x, y, size], both for the right
// of the photo; the left is mirrored. They say where outlinePath() expects the place, so change them together.
const TIPS = {
  head: { figure: 'face', at: [150, 62], view: [40, 38, 220], words: 'The highest point of your head, including your hair. Not your forehead or your hairline.' },
  chin: { figure: 'face', at: [150, 284], view: [40, 100, 220], words: 'The lowest point of your chin, in the middle.' },
  eye: { figure: 'face', at: [185, 163.5], view: [138, 113.5, 100], words: 'The middle of your pupil, the black dot in your eye.' },
  side: { figure: 'face', at: [234, 160], view: [138, 86, 142], words: 'Where your face ends and your ear begins, level with your eyes. Not the ear itself.' },
  shoulder: { figure: 'body', at: [197.5, 108], view: [128, 48, 100], words: 'The corner where the top of your shoulder turns down into your arm. Your arm may be wider lower down, but don’t tap there.' },
  waist: { figure: 'body', at: [183, 178], view: [105, 112, 124], words: 'The narrowest part between your ribs and your hips. If no part is narrower, tap level with your belly button.' },
  hip: { figure: 'body', at: [190, 216], view: [105, 146, 124], words: 'The widest part below your waist. Tap the edge of your body, not your arm or hand.' },
  leg: { figure: 'body', at: [181, 356], view: [96, 262, 124], words: 'The outside of your ankle. If the photo ends higher up, tap the outside of your leg where the photo ends.' },
};

export function tipFor(name) {
  const isLeft = name.endsWith('L');
  const tip = TIPS[name.replace(/[LR]$/, '')];
  if (!tip || !isLeft) return tip ?? null;
  const [x, y, size] = tip.view;
  return { ...tip, at: [WIDTH - tip.at[0], tip.at[1]], view: [WIDTH - x - size, y, size] };
}

/* The rules, with no DOM. A place is [x, y]. */

const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const shift = (a, x, y) => [a[0] + x, a[1] + y];
const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const text = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

// A smooth line through places. Each bend reaches a third of the way to its neighbour, so it can't loop
function smooth(places) {
  const lean = places.map((p, n) => {
    const [a, b] = [places[Math.max(0, n - 1)], places[Math.min(places.length - 1, n + 1)]];
    const long = distance(a, b) || 1;
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  });
  return places.slice(1).map((to, n) => {
    const from = places[n];
    const reach = distance(from, to) / 3;
    const out = shift(from, lean[n][0] * reach, lean[n][1] * reach);
    const back = shift(to, -lean[n + 1][0] * reach, -lean[n + 1][1] * reach);
    return `C${text(out)} ${text(back)} ${text(to)}`;
  }).join('');
}

// The quarter of an oval around `middle` that leaves `from` and arrives at `to`
function quarter(middle, from, to) {
  const k = 0.5523;
  const out = shift(from, (to[0] - middle[0]) * k, (to[1] - middle[1]) * k);
  const back = shift(to, (from[0] - middle[0]) * k, (from[1] - middle[1]) * k);
  return `C${text(out)} ${text(back)} ${text(to)}`;
}

const oval = (middle, top, right, bottom, left) =>
  `M${text(top)}${quarter(middle, top, right)}${quarter(middle, right, bottom)}${quarter(middle, bottom, left)}${quarter(middle, left, top)}Z`;

// Both sides of the body at one height, tapped in either order. A side that isn't in the photo mirrors the other
function pairOf(places, name, centreX) {
  const [l, r] = [places[`${name}L`], places[`${name}R`]];
  if (l && r) return l[0] <= r[0] ? [l, r] : [r, l];
  const one = l ?? r;
  if (!one || centreX === null) return null;
  const other = [2 * centreX - one[0], one[1]];
  return one[0] <= other[0] ? [one, other] : [other, one];
}

function centreOf(places) {
  for (const name of ['shoulder', 'hip', 'waist', 'leg', 'side', 'eye']) {
    const [l, r] = [places[`${name}L`], places[`${name}R`]];
    if (l && r) return (l[0] + r[0]) / 2;
  }
  return (places.chin ?? places.head)?.[0] ?? null;
}

function bodyPath(places) {
  const centreX = centreOf(places);
  const [shoulders, waist, tappedHips, legs] = ['shoulder', 'waist', 'hip', 'leg'].map((name) => pairOf(places, name, centreX));
  const middleOf = (pair) => between(pair[0], pair[1], 0.5);
  const wide = (pair) => pair[1][0] - pair[0][0];

  // The head: an oval, or only the jaw where the mirror cuts off its top
  const top = places.head ?? null;
  const chin = places.chin ?? (top && (shoulders ? between(top, middleOf(shoulders), 0.78) : shift(top, 0, 50)));
  const tall = (top ? distance(top, chin) : shoulders ? wide(shoulders) * 0.55 : 45) || 1;
  const down = top ? [(chin[0] - top[0]) / tall, (chin[1] - top[1]) / tall] : [0, 1];
  // A place on the head: how far down from its top, and how far out to the right, in heads
  const onHead = (along, out) => shift(chin, (down[0] * (along - 1) + down[1] * out) * tall, (down[1] * (along - 1) - down[0] * out) * tall);
  let path = '';
  if (chin) {
    const [middle, right, left] = [onHead(0.45, 0), onHead(0.45, 0.37), onHead(0.45, -0.37)];
    path += top ? oval(middle, top, right, chin, left) : `M${text(left)}${quarter(middle, left, chin)}${quarter(middle, chin, right)}`;
  }

  // Hips that weren't tapped, between the legs and what is above them, so the legs have somewhere to start
  const above = waist ?? shoulders;
  const hips = tappedHips ?? (above && legs && above.map((p, n) => {
    const y = between(p, legs[n], waist ? 0.2 : 0.4)[1];
    return [middleOf(above)[0] + (n ? 0.5 : -0.5) * wide(above) * (waist ? 1.12 : 0.85), y];
  }));

  const crotch = hips && legs ? shift(middleOf(hips), 0, wide(hips) * 0.16) : null;
  const hasLegs = crotch && Math.min(legs[0][1], legs[1][1]) - crotch[1] > wide(hips) * 0.25;

  for (const side of [0, 1]) {
    const out = side ? 1 : -1;
    const line = [];
    if (chin) line.push(onHead(0.86, 0.245 * out), shift(chin, 0.25 * tall * out, 0.14 * tall));
    if (shoulders) {
      const tip = shoulders[side];
      const width = wide(shoulders);
      if (!chin) line.push([middleOf(shoulders)[0] + 0.15 * width * out, tip[1] - 0.14 * width]);
      const neck = line.at(-1);
      line.push(shift(between(neck, tip, 0.5), 0, -0.01 * width), shift(tip, -0.09 * width * out, -0.015 * width), shift(tip, 0, 0.07 * width));
      // The arm isn't drawn, since it is held differently each day: the line turns in under the shoulder
      const next = (waist ?? hips ?? legs)?.[side];
      if (next) line.push([tip[0] - 0.075 * width * out, tip[1] + (next[1] - tip[1]) * (waist ? 0.5 : 0.33)]);
    }
    if (waist) line.push(waist[side]);
    if (hips) line.push(hips[side]);
    if (!hasLegs) {
      if (legs) line.push(legs[side]);
      if (line.length > 1) path += `M${text(line[0])}${smooth(line)}`;
      continue;
    }
    // The leg narrows on its way down; one cut off higher up is still wide where it ends
    const end = legs[side];
    const hip = hips[side];
    const width = wide(hips);
    line.push(shift(between(hip, end, 0.5), 0.02 * width * out, 0), end);
    const narrowing = Math.min(1, (end[1] - hip[1]) / (2.3 * width || 1));
    const room = Math.abs(end[0] - middleOf(legs)[0]) * 0.92;
    const inner = shift(end, -Math.min(room, width * (0.46 - 0.24 * narrowing)) * out, 0);
    const knee = between(inner, crotch, 0.5);
    path += `M${text(line[0])}${smooth(line)}L${text(inner)}${smooth([inner, shift(knee, 0.03 * width * out, 0), crotch])}`;
  }
  return path;
}

function facePath(places) {
  const eyes = pairOf(places, 'eye', centreOf(places));
  const eyeLine = eyes && between(eyes[0], eyes[1], 0.5);
  let { head: top, chin } = places;
  // Hair and all, the eyes are a little below the middle
  if (!top && chin && eyeLine) top = between(chin, eyeLine, 2.15);
  if (!chin && top && eyeLine) chin = between(top, eyeLine, 1.87);
  if (!top || !chin) return '';
  const half = distance(top, chin) * 0.36;
  const middle = between(top, chin, 0.5);
  const [left, right] = pairOf(places, 'side', centreOf(places)) ?? [shift(middle, -half, 0), shift(middle, half, 0)];
  let path = oval(between(left, right, 0.5), top, right, chin, left);
  if (eyes) path += `M${text(between(eyes[0], eyes[1], -0.3))}L${text(between(eyes[0], eyes[1], 1.3))}`;
  return path;
}

// The outline through the places tapped so far, as an SVG path; empty until there are enough of them
export function outlinePath(kind, places) {
  const known = Object.fromEntries(Object.entries(places ?? {}).filter(([, p]) => p));
  if (Object.keys(known).length < LEAST) return '';
  return kind === 'face' ? facePath(known) : bodyPath(known);
}

// The outlines from storage or a backup: only places this version knows, inside the picture
export function sanitizeOutlines(raw) {
  const clean = {};
  for (const kind of Object.keys(STEPS)) {
    const places = {};
    for (const [name] of STEPS[kind]) {
      const p = raw?.[kind]?.[name];
      if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) continue;
      places[name] = keepInside(p);
    }
    if (!outlinePath(kind, places)) continue;
    const tilt = cleanTilt(raw[kind].tilt);
    clean[kind] = tilt ? { ...places, tilt } : places;
  }
  return clean;
}

// How the phone was held for an outline or a photo: [lean, roll] in degrees (level.js), since v1.171.0
export function cleanTilt(raw) {
  const isSound = Array.isArray(raw) && raw.length === 2 && raw.every(Number.isFinite) && Math.abs(raw[0]) <= 90 && Math.abs(raw[1]) <= 180;
  return isSound ? raw : null;
}

function keepInside([x, y]) {
  const within = (n, most) => Math.round(Math.max(0, Math.min(most, n)) * 10) / 10;
  return [within(x, WIDTH), within(y, HEIGHT)];
}

// As stored: the outlines, and in `off` the kinds that show Scale's standard one all the same
export function parseOutlines(saved) {
  let raw = null;
  try {
    raw = JSON.parse(saved);
  } catch {
    // Start afresh
  }
  const own = sanitizeOutlines(raw);
  return { own, off: Object.keys(own).filter((kind) => Array.isArray(raw.off) && raw.off.includes(kind)) };
}

// The place already tapped that a finger is on, if any
export function placeNear(places, [x, y], reach) {
  let nearest = null;
  let best = reach;
  for (const [name, p] of Object.entries(places)) {
    if (!p) continue;
    const away = distance(p, [x, y]);
    if (away <= best) [nearest, best] = [name, away];
  }
  return nearest;
}

/* On screen: the outline over the camera, and tapping a new one on a photo. The photo is on `photo`, a canvas.
   onLeave(isSaved) runs when the tapping is over. */
const GRAB_PX = 14; // around a dot while others are still asked for, so the chin of someone far away isn't taken for the head
const GRAB_DONE_PX = 32;
const LOUPE_PX = 112;
const LOUPE_ZOOM = 2.5;

export function mountOutline(app, photo, onLeave) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    pad: $('outline-pad'),
    dots: $('outline-dots'),
    loupe: $('outline-loupe'),
    ask: $('outline-ask'),
    back: $('outline-back'),
    skip: $('outline-skip'),
    save: $('outline-save'),
    tip: $('outline-tip'),
    tipPicture: $('outline-tip-picture'),
    tipBody: $('outline-tip-body'),
    tipFace: $('outline-tip-face'),
    tipDot: $('outline-tip-dot'),
    tipWords: $('outline-tip-words'),
  };
  const shapes = { body: $('outline-body'), face: $('outline-face') };
  const standard = { body: shapes.body.getAttribute('d'), face: shapes.face.getAttribute('d') };
  ui.tipBody.setAttribute('d', standard.body);
  const tipMenu = app.attachDropdown(ui.tip, { name: 'Where exactly to tap' });
  const loupe = ui.loupe.getContext('2d');
  ui.loupe.width = LOUPE_PX * 2;
  ui.loupe.height = LOUPE_PX * 2;

  let { own, off } = parseOutlines(app.read(OUTLINES_KEY));
  let marking = null; // { kind, places, step, tilt } while an outline is being tapped
  let finger = null; // { id, name, before, isNew, off } on the photo

  const draw = (kind, places) => shapes[kind].setAttribute('d', places ? outlinePath(kind, places) : standard[kind]);
  const drawSaved = () => Object.keys(shapes).forEach((kind) => draw(kind, isShown(kind) ? own[kind] : null));
  const isShown = (kind) => Boolean(own[kind]) && !off.includes(kind);

  function store(nextOwn, nextOff = off) {
    if (!app.write(OUTLINES_KEY, JSON.stringify({ ...nextOwn, off: nextOff }))) return false;
    [own, off] = [nextOwn, nextOff];
    if (!marking) drawSaved();
    return true;
  }

  function render() {
    const { kind, places, step } = marking;
    const steps = STEPS[kind];
    const isDone = step === steps.length;
    const path = outlinePath(kind, places);
    shapes[kind].setAttribute('d', path);
    ui.dots.innerHTML = Object.entries(places)
      .filter(([, p]) => p)
      .map(([name, [x, y]]) => `<circle cx="${x}" cy="${y}" r="4"${finger?.name === name ? ' class="is-held"' : ''} />`)
      .join('');
    ui.ask.textContent = !isDone ? steps[step][1] : path ? 'Drag a dot to move it.' : 'That’s too little for an outline. Go back and tap more places.';
    ui.tip.hidden = isDone;
    if (!isDone) showTip(tipFor(steps[step][0]));
    ui.back.textContent = step === 0 ? 'Cancel' : 'Back';
    ui.skip.hidden = isDone;
    ui.save.hidden = !isDone;
    ui.save.disabled = !path;
  }

  function showTip({ figure, at, view: [x, y, size], words }) {
    ui.tipWords.textContent = words;
    ui.tipPicture.setAttribute('viewBox', `${x} ${y} ${size} ${size}`);
    ui.tipBody.style.display = figure === 'body' ? '' : 'none';
    ui.tipFace.style.display = figure === 'face' ? '' : 'none';
    ui.tipDot.setAttribute('cx', at[0]);
    ui.tipDot.setAttribute('cy', at[1]);
    ui.tipDot.setAttribute('r', size * 0.055); // the same size on the screen, however close the picture is
  }

  // What is under the finger, drawn beside it
  function showLoupe([x, y]) {
    const { width, height } = ui.pad.getBoundingClientRect();
    const [px, py] = [(x / WIDTH) * width, (y / HEIGHT) * height];
    const gap = LOUPE_PX / 2 + 44;
    const isHigh = py < gap + LOUPE_PX / 2;
    const cx = isHigh ? px + (px > width / 2 ? -gap : gap) : Math.max(LOUPE_PX / 2, Math.min(width - LOUPE_PX / 2, px));
    const cy = isHigh ? Math.max(LOUPE_PX / 2 + 4, py) : py - gap;
    ui.loupe.style.transform = `translate3d(${(cx - LOUPE_PX / 2).toFixed(1)}px, ${(cy - LOUPE_PX / 2).toFixed(1)}px, 0)`;
    ui.loupe.classList.add('is-on');
    const size = ui.loupe.width;
    const k = (width / photo.width) * LOUPE_ZOOM * 2; // canvas pixels for one of the photo's
    loupe.fillStyle = '#000';
    loupe.fillRect(0, 0, size, size);
    loupe.drawImage(photo, size / 2 - (x / WIDTH) * photo.width * k, size / 2 - (y / HEIGHT) * photo.height * k, photo.width * k, photo.height * k);
    for (const [colour, thick] of [['rgba(0, 0, 0, 0.6)', 7], ['#fff', 3]]) {
      loupe.strokeStyle = colour;
      loupe.lineWidth = thick;
      loupe.beginPath();
      loupe.arc(size / 2, size / 2, 13, 0, 7);
      loupe.stroke();
    }
  }

  function placeOf(e) {
    const box = ui.pad.getBoundingClientRect();
    return keepInside([((e.clientX - box.left) / box.width) * WIDTH, ((e.clientY - box.top) / box.height) * HEIGHT]);
  }

  function follow(e) {
    marking.places[finger.name] = keepInside(shift(placeOf(e), ...finger.off));
    render();
    showLoupe(marking.places[finger.name]);
  }

  function letGo() {
    finger = null;
    ui.loupe.classList.remove('is-on');
  }

  ui.pad.addEventListener('pointerdown', (e) => {
    if (!marking || finger || e.button !== 0) return;
    const steps = STEPS[marking.kind];
    const isDone = marking.step === steps.length;
    const at = placeOf(e);
    const perPx = WIDTH / ui.pad.clientWidth;
    const near = placeNear(marking.places, at, (isDone ? GRAB_DONE_PX : GRAB_PX) * perPx);
    if (!near && isDone) {
      finger = { id: e.pointerId, name: null }; // still taken, so a dot that was missed doesn't pull the card away
      return;
    }
    const name = near ?? steps[marking.step][0];
    const before = marking.places[name] ?? null;
    // A dot that is taken hold of stays where it is until the finger moves
    finger = { id: e.pointerId, name, before, isNew: !near, off: near ? shift(before, -at[0], -at[1]) : [0, 0] };
    ui.pad.setPointerCapture(e.pointerId);
    follow(e);
  });
  ui.pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger?.id && finger.name) follow(e);
  });
  ui.pad.addEventListener('pointerup', (e) => {
    if (e.pointerId !== finger?.id) return;
    if (finger.isNew) marking.step += 1;
    letGo();
    render();
  });
  ui.pad.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== finger?.id) return;
    if (finger.name) marking.places[finger.name] = finger.before;
    letGo();
    render();
  });

  function leave() {
    if (!marking) return;
    marking = null;
    tipMenu.close();
    letGo();
    ui.dots.replaceChildren();
    drawSaved();
  }

  ui.back.addEventListener('click', () => {
    if (!marking || finger) return;
    if (marking.step === 0) {
      leave();
      onLeave(false);
      return;
    }
    marking.step -= 1;
    marking.places[STEPS[marking.kind][marking.step][0]] = null;
    render();
  });
  ui.skip.addEventListener('click', () => {
    if (!marking || finger) return;
    marking.step += 1;
    render();
  });
  ui.save.addEventListener('click', () => {
    if (!marking || finger) return;
    const { kind, places, tilt } = marking;
    if (!store(sanitizeOutlines({ ...own, [kind]: { ...places, tilt } }), off.filter((k) => k !== kind))) return;
    leave();
    onLeave(true);
  });

  drawSaved();

  return {
    has: (kind) => Boolean(own[kind]),
    isShown,
    tilt: (kind) => own[kind]?.tilt ?? null,
    setTilt: (kind, tilt) => store(sanitizeOutlines({ ...own, [kind]: { ...own[kind], tilt } })),
    // Between the owner's outline and the standard one; neither is lost
    swap: (kind) => store(own, isShown(kind) ? [...off, kind] : off.filter((k) => k !== kind)),
    // `tilt` is how the phone was held for the photo, if that is known
    start(kind, tilt) {
      leave();
      marking = { kind, places: {}, step: 0, tilt };
      render();
    },
    leave,
    holdsFinger: () => Boolean(finger),
    all: () => own,
    // From a backup: only for a kind that has none here. Gives how many were added
    addMissing(incoming) {
      const added = Object.keys(incoming).filter((kind) => !own[kind]);
      return added.length > 0 && store({ ...incoming, ...own }) ? added.length : 0;
    },
  };
}
