// The photo card, with two views. Align takes a new photo (align.js). The time-lapse, here, shows a kind of
// check-in photo day by day, each with its weight, over a strip of the days: a finger on the strip or on the
// photo goes through them, and Play runs them once.
import { mountAlign } from './align.js';
import { formatAxisDate, formatRelativeDay, formatWeight, roundTo, splitWeightRuns, yearIfOld } from './scale-core.js';

/* The rules, with no DOM. A position counts photos: 2 is the third one, 2.5 halfway to the fourth.
   A place counts days since the first photo. */

const dayNumber = (dateKey) => Math.round(Date.parse(`${dateKey}T00:00:00Z`) / 86400000);

export function buildLapse(entries, photoKeys, kind) {
  const dates = [...photoKeys].filter((key) => key.endsWith(`/${kind}`)).map((key) => key.split('/')[0]).sort();
  if (dates.length === 0) return { dayCount: 0, photos: [], weighIns: [] };
  const [first, last] = [dates[0], dates.at(-1)];
  const start = dayNumber(first);
  const weighed = Object.keys(entries ?? {}).filter((key) => typeof entries[key].weightKg === 'number' && key <= last).sort();
  const firstWithBoth = dates.find((key) => weighed.includes(key));
  const startKg = firstWithBoth ? entries[firstWithBoth].weightKg : null;
  return {
    dayCount: dayNumber(last) - start + 1,
    photos: dates.map((dateKey) => {
      // A day without a weigh-in shows the one before it, and says which day that was
      const weighedKey = weighed.findLast((key) => key <= dateKey) ?? null;
      const weightKg = weighedKey ? entries[weighedKey].weightKg : null;
      const isOwn = weighedKey === dateKey;
      return {
        dateKey,
        i: dayNumber(dateKey) - start,
        weightKg,
        weighedKey,
        changeKg: isOwn && dateKey > firstWithBoth ? roundTo(weightKg - startKg, 2) : null,
      };
    }),
    weighIns: weighed.filter((key) => key >= first).map((key) => ({ i: dayNumber(key) - start, kg: entries[key].weightKg })),
  };
}

// From something counted along a list to its value there, and back: straight between two neighbours
function along(values, at) {
  const from = Math.max(0, Math.min(values.length - 1, Math.floor(at)));
  const to = Math.min(values.length - 1, from + 1);
  return values[from] + (values[to] - values[from]) * Math.max(0, Math.min(1, at - from));
}

export function placeAt(photos, pos) {
  return along(photos.map((p) => p.i), pos);
}

export function posAt(photos, place) {
  const next = photos.findIndex((p) => p.i >= place);
  if (next === -1) return photos.length - 1;
  if (next === 0) return 0;
  const [a, b] = [photos[next - 1].i, photos[next].i];
  return next - 1 + (place - a) / (b - a);
}

// The weight line's height at a place, or null before the first weigh-in and after the last
export function weightAt(weighIns, place) {
  const next = weighIns.findIndex((w) => w.i >= place);
  if (next === -1 || (next === 0 && weighIns[0].i > place)) return null;
  if (next === 0) return weighIns[0].kg;
  const [a, b] = [weighIns[next - 1], weighIns[next]];
  return a.kg + ((b.kg - a.kg) * (place - a.i)) / (b.i - a.i);
}

// Each photo stands still for a while; only in the middle of the way does the next come through it
export function blendAt(pos) {
  const from = Math.floor(pos);
  const t = Math.max(0, Math.min(1, (pos - from - 0.3) / 0.4));
  return { from, mix: t * t * (3 - 2 * t) };
}

// How long Play takes for each photo: a few stay long enough to look at, many still end within a while
export function paceOf(count) {
  return Math.max(40, Math.min(600, 8000 / Math.max(1, count - 1)));
}

/* On screen */

const FRAME_W = 810; // the photo's own size, 1080 px on its long side
const FRAME_H = 1080;
const READ_AHEAD = 8; // photos kept ready on either side
const KEEP = 24; // photos held in memory, about 3.5 MB each
const CELL_H = 26;
const SETTLE_MS = 180;
const TAP_PX = 10;

export function mountLapse(app) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    sheet: $('lapse-sheet'),
    backdrop: $('lapse-backdrop'),
    close: $('lapse-close'),
    view: $('lapse-view'),
    alignTab: $('lapse-view-align'),
    lapseTab: $('lapse-view-lapse'),
    kind: $('lapse-kind'),
    stage: $('lapse-stage'),
    canvas: $('lapse-photo'),
    empty: $('lapse-empty'),
    weight: $('lapse-weight'),
    change: $('lapse-change'),
    day: $('lapse-day'),
    foot: $('lapse-foot'),
    play: $('lapse-play'),
    track: $('lapse-track'),
    days: $('lapse-days'),
    lit: $('lapse-lit'),
    head: $('lapse-head'),
    dot: $('lapse-dot'),
    here: $('lapse-here'),
    hint: $('lapse-hint'),
  };
  const context = ui.canvas.getContext('2d');
  ui.canvas.width = FRAME_W;
  ui.canvas.height = FRAME_H;

  let isOpen = false;
  let view = 'lapse'; // or 'align'
  let isFromLapse = false; // whether the card was opened for the time-lapse, which a new photo then goes back to
  let alignDay = null; // the day Align takes a photo for
  let kind = 'body';
  let lapse = buildLapse({}, [], kind);
  let pos = 0;
  let shown = -1; // the photo whose day and weight are written
  let drawn = ''; // what the canvas holds
  let track = null; // { width, pitch, yOf } once laid out
  let frames = new Map(); // photo number to its picture, or null when it can't be read
  let reading = new Set();
  let session = 0; // pictures read for an earlier opening or kind are dropped
  let motion = 0; // the animation frame of Play or of settling
  let isPlaying = false;
  let finger = null; // { id, x, pos, isOn } on the strip or the photo
  let playTimer = 0;
  let draggedUntil = 0; // a mouse let go after dragging the photo still sends a click

  const lastPos = () => Math.max(0, lapse.photos.length - 1);

  /* Pictures: read from the phone and decoded a few at a time, the nearest first */
  function nextToRead() {
    const centre = Math.round(pos);
    for (let d = 0; d <= READ_AHEAD; d += 1) {
      for (const n of [centre + d, centre - d]) {
        if (n >= 0 && n <= lastPos() && !frames.has(n) && !reading.has(n)) return n;
      }
    }
    return -1;
  }

  async function read(n) {
    const mine = session;
    reading.add(n);
    let picture = null;
    try {
      const record = await app.readPhoto(`${lapse.photos[n].dateKey}/${kind}`);
      if (record) picture = await createImageBitmap(new Blob([record.bytes], { type: record.type || 'image/jpeg' }));
    } catch {
      picture = null; // the photo before it stays in view
    }
    if (mine !== session) {
      picture?.close();
      return;
    }
    reading.delete(n);
    frames.set(n, picture);
    if (frames.size > KEEP) {
      const far = [...frames.keys()].reduce((a, b) => (Math.abs(b - pos) > Math.abs(a - pos) ? b : a));
      frames.get(far)?.close();
      frames.delete(far);
    }
    draw();
    readOn();
  }

  function readOn() {
    while (reading.size < 3) {
      const n = nextToRead();
      if (n === -1) return;
      read(n);
    }
  }

  function dropFrames() {
    session += 1;
    for (const picture of frames.values()) picture?.close();
    frames = new Map();
    reading = new Set();
    drawn = '';
  }

  // The picture for a photo, or the nearest one there is while it is being read
  function pictureFor(n) {
    if (frames.get(n)) return n;
    const ready = [...frames.keys()].filter((k) => frames.get(k));
    return ready.length > 0 ? ready.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)) : -1;
  }

  function paint(n) {
    const picture = frames.get(n);
    const k = Math.min(FRAME_W / picture.width, FRAME_H / picture.height);
    const [w, h] = [picture.width * k, picture.height * k];
    context.drawImage(picture, (FRAME_W - w) / 2, (FRAME_H - h) / 2, w, h);
  }

  function draw() {
    const { from, mix } = blendAt(pos);
    const under = pictureFor(from);
    const over = mix > 0 && frames.get(from + 1) ? from + 1 : -1;
    const next = `${under}/${over}/${mix.toFixed(3)}`;
    if (next === drawn) return;
    drawn = next;
    context.globalAlpha = 1;
    context.clearRect(0, 0, FRAME_W, FRAME_H);
    if (under !== -1) paint(under);
    if (over !== -1) {
      context.globalAlpha = mix;
      paint(over);
    }
  }

  /* The strip: a cell for each day from the first photo to the last, lighter where there is a photo,
     under the weight line of the same days */
  function layOut() {
    const { photos, dayCount, weighIns } = lapse;
    const width = ui.track.clientWidth;
    const height = ui.track.clientHeight;
    if (!width || photos.length === 0) {
      track = null;
      return;
    }
    const pitch = width / dayCount;
    const gap = pitch >= 12 ? 4 : pitch >= 5 ? 1 : 0;
    const xOf = (place) => (place + 0.5) * pitch;
    const lineH = height - CELL_H - 12;
    const low = Math.min(...weighIns.map((w) => w.kg));
    const high = Math.max(...weighIns.map((w) => w.kg));
    // At least a kilogram from top to bottom, so a few grams don't look like a cliff
    const span = Math.max(1, high - low);
    const middle = (low + high) / 2;
    const yOf = (kg) => 6 + (0.5 - (kg - middle) / span) * (lineH - 12);

    const has = new Set(photos.map((p) => p.i));
    const cells = [];
    for (let i = 0; i < dayCount; i += 1) {
      const isTaken = has.has(i);
      const before = cells.at(-1);
      // Days too narrow for a gap run together into one cell
      if (gap === 0 && before?.isTaken === isTaken) before.days += 1;
      else cells.push({ i, days: 1, isTaken });
    }
    const top = height - CELL_H;
    const rects = cells
      .map((c) => {
        const w = c.days * pitch - gap;
        return `<rect x="${(c.i * pitch + gap / 2).toFixed(2)}" y="${top}" width="${w.toFixed(2)}" height="${CELL_H}" rx="${Math.min(4, w / 3).toFixed(1)}" fill="${c.isTaken ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.07)'}" />`;
      })
      .join('');

    const points = weighIns.map((w) => ({ x: xOf(w.i), y: yOf(w.kg), i: w.i }));
    const { solid, gaps, alone } = splitWeightRuns(points, Math.max(1, Math.round(3 / pitch)));
    const toPath = (runs) => runs.map((run) => `M${run.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`).join('');
    const line =
      (gaps.length ? `<path d="${toPath(gaps)}" fill="none" stroke="var(--accent)" stroke-opacity="0.6" stroke-width="1.6" stroke-dasharray="0.1 5" stroke-linecap="round" />` : '') +
      (solid.length ? `<path d="${toPath(solid)}" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />` : '') +
      alone.map((p) => `<rect x="${(p.x - 2).toFixed(1)}" y="${(p.y - 2).toFixed(1)}" width="4" height="4" fill="var(--accent)" />`).join('');
    const svg = (inner) => `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">${inner}</svg>`;
    ui.days.innerHTML = svg(`${rects}<g opacity="0.35">${line}</g>`);
    ui.lit.firstElementChild.innerHTML = svg(line);
    ui.here.style.width = `${Math.max(3, pitch - gap).toFixed(2)}px`;
    track = { width, pitch, xOf, yOf };
  }

  function writeDay(n) {
    shown = n;
    const photo = lapse.photos[n];
    const today = app.todayKey();
    const day = `${formatRelativeDay(photo.dateKey, today)}${yearIfOld(photo.dateKey, today)}`;
    const isOwn = photo.weighedKey === photo.dateKey;
    const weight = photo.weighedKey ? formatWeight(photo.weightKg) : '';
    ui.day.textContent = day;
    ui.weight.textContent = weight;
    ui.weight.classList.toggle('is-earlier', !isOwn);
    ui.change.classList.toggle('is-less', photo.changeKg !== null && photo.changeKg < 0);
    if (photo.weighedKey && !isOwn) {
      ui.change.textContent = `Weighed on ${formatAxisDate(photo.weighedKey)}${yearIfOld(photo.weighedKey, today)}`;
    } else {
      const sign = photo.changeKg < 0 ? '−' : photo.changeKg > 0 ? '+' : '';
      ui.change.textContent = photo.changeKg === null ? '' : `${sign}${formatWeight(Math.abs(photo.changeKg))}`;
    }
    ui.track.setAttribute('aria-valuenow', String(n + 1));
    ui.track.setAttribute('aria-valuetext', [day, weight].filter(Boolean).join(', '));
  }

  function render() {
    const { photos, weighIns } = lapse;
    if (photos.length === 0) return;
    const nearest = Math.round(pos);
    if (nearest !== shown) writeDay(nearest);
    if (track) {
      const place = placeAt(photos, pos);
      const x = track.xOf(place);
      const kg = weightAt(weighIns, place);
      ui.head.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      ui.dot.style.opacity = kg === null ? '0' : '1';
      if (kg !== null) ui.dot.style.transform = `translate3d(0, ${track.yOf(kg).toFixed(1)}px, 0)`;
      // The bright line ends at the finger: a window slides over it while the line in it stands still
      ui.lit.style.transform = `translate3d(${(x - track.width).toFixed(1)}px, 0, 0)`;
      ui.lit.firstElementChild.style.transform = `translate3d(${(track.width - x).toFixed(1)}px, 0, 0)`;
      const half = Math.max(3, parseFloat(ui.here.style.width)) / 2;
      ui.here.style.transform = `translate3d(${(track.xOf(photos[nearest].i) - half).toFixed(1)}px, 0, 0)`;
    }
    draw();
    readOn();
  }

  /* Moving through the photos */
  function stopMotion() {
    clearTimeout(playTimer);
    cancelAnimationFrame(motion);
    motion = 0;
    if (isPlaying) setPlaying(false);
  }

  function setPlaying(on) {
    isPlaying = on;
    ui.play.classList.toggle('is-playing', on);
    ui.play.setAttribute('aria-label', on ? 'Pause' : 'Play');
  }

  function play() {
    stopMotion();
    if (lapse.photos.length < 2) return;
    if (pos >= lastPos()) pos = 0;
    setPlaying(true);
    const pace = paceOf(lapse.photos.length);
    let last = null;
    const step = (t) => {
      const next = Math.min(lastPos(), pos + (last === null ? 0 : Math.min(50, t - last) / pace));
      last = t;
      // Waits for a photo that is still being read
      if (frames.has(Math.ceil(next))) pos = next;
      render();
      if (pos >= lastPos()) setPlaying(false);
      else motion = requestAnimationFrame(step);
    };
    motion = requestAnimationFrame(step);
  }

  // Comes to rest on a photo, never between two
  function settle(target = Math.round(pos)) {
    stopMotion();
    const from = pos;
    const to = Math.max(0, Math.min(lastPos(), target));
    if (app.reduceMotion() || from === to) {
      pos = to;
      render();
      return;
    }
    let start = null;
    const step = (t) => {
      start ??= t;
      const k = Math.min(1, (t - start) / SETTLE_MS);
      pos = k === 1 ? to : from + (to - from) * (1 - (1 - k) ** 3);
      render();
      if (k < 1) motion = requestAnimationFrame(step);
    };
    motion = requestAnimationFrame(step);
  }

  let isQueued = false;
  function moveTo(next) {
    pos = Math.max(0, Math.min(lastPos(), next));
    if (isQueued) return;
    isQueued = true;
    requestAnimationFrame(() => {
      isQueued = false;
      if (isOpen && view === 'lapse') render();
    });
  }

  function followFinger(host, { land, move }) {
    host.addEventListener('pointerdown', (e) => {
      if (finger || e.button !== 0 || lapse.photos.length < 2) return;
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, pos, isOn: false };
      if (land) take(host, e, land);
    });
    host.addEventListener('pointermove', (e) => {
      if (e.pointerId !== finger?.id) return;
      if (!finger.isOn) {
        const [dx, dy] = [Math.abs(e.clientX - finger.x), Math.abs(e.clientY - finger.y)];
        if (Math.hypot(dx, dy) < TAP_PX) return;
        // Down is the sheet being pulled shut
        if (dy > dx || ui.sheet.classList.contains('is-dragging')) {
          finger = null;
          return;
        }
        take(host, e);
        finger.x = e.clientX;
        finger.pos = pos;
      }
      move(e);
    });
    for (const type of ['pointerup', 'pointercancel']) {
      host.addEventListener(type, (e) => {
        if (e.pointerId !== finger?.id) return;
        const wasOn = finger.isOn;
        finger = null;
        if (!wasOn) return;
        draggedUntil = performance.now() + 60;
        settle();
      });
    }
  }

  function take(host, e, land) {
    stopMotion();
    finger.isOn = true;
    host.setPointerCapture(e.pointerId);
    land?.(e);
  }

  // The strip goes straight to the day under the finger; the photo moves on from where it is, so a year
  // of photos, each under a pixel wide on the strip, can still be gone through one by one
  const toFinger = (e) => {
    if (!track) return;
    const x = e.clientX - ui.track.getBoundingClientRect().left;
    moveTo(posAt(lapse.photos, x / track.pitch - 0.5));
  };
  followFinger(ui.track, { land: toFinger, move: toFinger });
  followFinger(ui.stage, {
    move: (e) => {
      const each = Math.max(14, Math.min(60, ui.stage.clientWidth / lapse.photos.length));
      moveTo(finger.pos + (e.clientX - finger.x) / each);
    },
  });

  const togglePlay = () => (isPlaying ? settle() : play());
  ui.play.addEventListener('click', togglePlay);
  ui.stage.addEventListener('click', () => {
    if (performance.now() > draggedUntil) togglePlay();
  });
  ui.track.addEventListener('keydown', (e) => {
    const at = Math.round(pos);
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: lastPos() }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    settle(to);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && isOpen && view === 'lapse') settle();
  });
  new ResizeObserver(() => {
    if (!isOpen || view !== 'lapse') return;
    layOut();
    render();
  }).observe(ui.track);

  /* Opening, and changing the view or between Body and Face */
  function show({ atEnd = app.reduceMotion() } = {}) {
    stopMotion();
    dropFrames();
    lapse = buildLapse(app.entries(), app.photoKeys(), kind);
    shown = -1;
    pos = atEnd ? lastPos() : 0;
    const count = lapse.photos.length;
    ui.sheet.classList.toggle('is-empty', count === 0);
    ui.sheet.classList.toggle('is-single', count < 2);
    ui.empty.textContent = count === 0 ? `No ${kind} photos yet.` : '';
    ui.hint.textContent = count < 2 ? `The time-lapse starts with your second ${kind} photo.` : '';
    ui.track.setAttribute('aria-valuemax', String(count));
    context.clearRect(0, 0, FRAME_W, FRAME_H);
    layOut();
    render();
  }

  // Plays once by itself, unless a finger gets there first
  function playSoon(ms) {
    clearTimeout(playTimer);
    if (app.reduceMotion() || lapse.photos.length < 2) return;
    playTimer = setTimeout(() => {
      if (isOpen && view === 'lapse' && !finger && !isPlaying) play();
    }, ms);
  }

  const align = mountAlign(app, () => {
    if (!isFromLapse) close();
    else setView('lapse', { atEnd: true });
  });

  function setView(next, options) {
    view = next;
    ui.sheet.dataset.view = view;
    ui.view.dataset.active = view === 'align' ? '0' : '1';
    for (const [tab, name] of [[ui.alignTab, 'align'], [ui.lapseTab, 'lapse']]) {
      tab.classList.toggle('is-active', view === name);
      tab.setAttribute('aria-selected', String(view === name));
    }
    if (view === 'align') {
      stopMotion();
      align.open(kind, alignDay);
    } else {
      align.close();
      show(options);
    }
  }

  const kindMenu = app.attachDropdown(ui.kind, {
    name: 'Photos shown',
    onPick(next) {
      kind = next;
      setView(view);
      if (view === 'lapse') playSoon(420);
    },
  });

  ui.alignTab.addEventListener('click', () => {
    if (view === 'align') return;
    alignDay = app.todayKey();
    setView('align');
  });
  ui.lapseTab.addEventListener('click', () => {
    if (view === 'lapse') return;
    setView('lapse');
    playSoon(420);
  });

  function open(next, nextKind, options) {
    if (isOpen) return;
    isOpen = true;
    app.hideToast();
    kind = nextKind;
    kindMenu.show(kind);
    isFromLapse = next === 'lapse';
    setView(next, options);
    ui.sheet.style.transition = '';
    ui.backdrop.style.transition = '';
    ui.sheet.inert = false;
    ui.sheet.setAttribute('aria-hidden', 'false');
    ui.backdrop.classList.add('is-open');
    ui.sheet.classList.add('is-open');
    if (view === 'lapse') playSoon(900);
  }

  function openLapse() {
    const count = (k) => [...app.photoKeys()].filter((key) => key.endsWith(`/${k}`)).length;
    const other = kind === 'body' ? 'face' : 'body';
    open('lapse', count(kind) < 2 && count(other) > count(kind) ? other : kind);
  }

  function openAlign(nextKind, dateKey) {
    alignDay = dateKey;
    open('align', nextKind);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    finger = null;
    stopMotion();
    align.close();
    if (ui.sheet.contains(document.activeElement)) document.activeElement.blur();
    app.swallowClicks();
    ui.sheet.classList.remove('is-open');
    ui.sheet.setAttribute('aria-hidden', 'true');
    ui.sheet.inert = true;
    ui.backdrop.classList.remove('is-open');
    setTimeout(() => {
      if (!isOpen) dropFrames();
    }, 400);
  }

  ui.close.addEventListener('click', close);
  ui.backdrop.addEventListener('click', close);
  app.attachSheetDrag(ui.sheet, ui.backdrop, close);

  return {
    openLapse,
    openAlign,
    close,
    isOpen: () => isOpen,
    hasMenuOpen: () => ui.kind.classList.contains('is-open'),
    holdsFinger: () => Boolean(finger?.isOn) || align.holdsFinger(),
    // The iPhone's own menu has given a photo, or was closed without one
    onPicked: align.onPicked,
    onPickCancel: align.resume,
    // A photo was put back while the time-lapse is open
    refresh: () => {
      if (isOpen && view === 'lapse') show({ atEnd: true });
    },
    // Midnight: "Today" is now yesterday
    syncToday: () => {
      if (isOpen && view === 'lapse' && lapse.photos.length > 0) writeDay(shown);
    },
  };
}
