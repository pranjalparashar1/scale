// Align: a live camera with the last photo of the same kind faintly over it, so each photo is taken from
// the same place. Everything stays on the phone; the frame is only kept once "Use photo" is tapped.
import { formatAxisDate, yearIfOld } from './scale-core.js';

const SHAPE = 3 / 4; // width to height, as the iPhone's own photos held upright
const PREFS_KEY = 'scale.v1.align';

/* The rules, with no DOM */

// The photo to line up with: the latest of the same kind from an earlier day
export function ghostKey(photoKeys, kind, dateKey) {
  return [...photoKeys].filter((key) => key.endsWith(`/${kind}`) && key.split('/')[0] < dateKey).sort().at(-1) ?? null;
}

// The part of a camera frame that the upright 3 to 4 picture shows: its middle, as large as fits
export function cropOf(width, height) {
  const w = Math.min(width, height * SHAPE);
  const h = w / SHAPE;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

export function readPrefs(text) {
  let saved = null;
  try {
    saved = JSON.parse(text);
  } catch {
    // Start afresh
  }
  const ghost = Number.isFinite(saved?.ghost) ? Math.max(0, Math.min(100, Math.round(saved.ghost))) : 30;
  return { ghost, side: saved?.side === 'environment' ? 'environment' : 'user' };
}

/* On screen. onDone runs once a photo is kept. */
export function mountAlign(app, onDone) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    stage: $('align-stage'),
    live: $('align-live'),
    ghost: $('align-ghost'),
    still: $('align-still'),
    label: $('align-ghost-day'),
    problem: $('align-problem'),
    problemText: $('align-problem-text'),
    phoneCamera: $('align-phone-camera'),
    foot: $('align-foot'),
    strength: $('align-strength'),
    strengthValue: $('align-strength-value'),
    library: $('align-library'),
    shutter: $('align-shutter'),
    turn: $('align-turn'),
    retake: $('align-retake'),
    use: $('align-use'),
  };

  let prefs = readPrefs(app.read(PREFS_KEY));
  let target = null; // { kind, dateKey } while Align is open
  let stream = null;
  let video = null;
  let turn = 0; // a camera that starts after it was no longer wanted is switched off again
  let isMirrored = true;
  let ghostUrl = null;
  let isSaving = false;
  let isSliding = false; // the finger is moving the ghost's strength, not the card

  // starting, live, taken, paused (the picker is open, or iOS took the camera away) or blocked
  function setState(state) {
    ui.stage.dataset.state = state;
    ui.foot.dataset.state = state;
    ui.shutter.disabled = state === 'starting' || state === 'blocked';
    ui.turn.disabled = state === 'starting' || state === 'blocked';
    ui.problem.hidden = state !== 'blocked';
  }
  const state = () => ui.stage.dataset.state;

  function showStrength() {
    ui.strength.value = String(prefs.ghost);
    ui.strength.style.setProperty('--at', prefs.ghost / 100);
    ui.strengthValue.textContent = `${prefs.ghost}%`;
    ui.ghost.style.opacity = String(prefs.ghost / 100);
  }

  function stopCamera() {
    turn += 1;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (video) video.srcObject = null;
    video = null;
    ui.live.replaceChildren();
  }

  async function startCamera() {
    stopCamera();
    const mine = turn;
    setState('starting');
    try {
      // Asked for lying down, because iOS mixes up the two sides of an upright one (WebKit bug 323550);
      // the frames themselves come upright, and only their real size is used
      const got = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: prefs.side }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
      if (mine !== turn) {
        got.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = got;
      const [track] = got.getVideoTracks();
      track.addEventListener('ended', () => {
        if (mine === turn && state() === 'live') setState('paused');
      });
      isMirrored = (track.getSettings?.().facingMode ?? prefs.side) !== 'environment';
      // A new element each time: on iOS 27 a second camera in the same one shows smaller (WebKit bug 330932)
      video = document.createElement('video');
      Object.assign(video, { muted: true, playsInline: true, srcObject: got });
      video.setAttribute('playsinline', '');
      video.classList.toggle('is-mirrored', isMirrored);
      ui.live.replaceChildren(video);
      await video.play();
      if (mine === turn) setState('live');
    } catch (error) {
      if (mine !== turn) return;
      stopCamera();
      ui.problemText.textContent = error?.name === 'NotAllowedError' ? 'Scale isn’t allowed to use the camera.' : 'The camera didn’t start.';
      setState('blocked');
    }
  }

  // What the screen shows is what is kept, a selfie the way round it was in the preview
  function shoot() {
    if (state() === 'paused') {
      startCamera();
      return;
    }
    if (state() !== 'live' || !video?.videoWidth) return;
    const { x, y, w, h } = cropOf(video.videoWidth, video.videoHeight);
    const canvas = ui.still;
    canvas.height = Math.round(Math.min(1080, h));
    canvas.width = Math.round(canvas.height * SHAPE);
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    if (isMirrored) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, x, y, w, h, 0, 0, canvas.width, canvas.height);
    setState('taken');
  }

  async function keep() {
    if (state() !== 'taken' || isSaving) return;
    isSaving = true;
    const { kind, dateKey } = target;
    const canvas = ui.still;
    try {
      const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', app.photoQuality); });
      if (!blob) throw new Error('Photo could not be encoded');
      const record = { bytes: await blob.arrayBuffer(), type: 'image/jpeg', width: canvas.width, height: canvas.height, savedAt: Date.now() };
      if (await app.savePhoto(kind, dateKey, record)) onDone();
    } finally {
      isSaving = false;
    }
  }

  async function showGhost() {
    const key = ghostKey(app.photoKeys(), target.kind, target.dateKey);
    ui.stage.classList.toggle('has-ghost', Boolean(key));
    ui.foot.classList.toggle('has-ghost', Boolean(key));
    ui.ghost.removeAttribute('src');
    if (ghostUrl) URL.revokeObjectURL(ghostUrl);
    ghostUrl = null;
    if (!key) return;
    const day = key.split('/')[0];
    ui.label.textContent = `Ghost from ${formatAxisDate(day)}${yearIfOld(day, app.todayKey())}`;
    const wanted = target;
    const record = await app.readPhoto(key).catch(() => null);
    if (!record || target !== wanted) return;
    ghostUrl = app.photoUrl(record);
    ui.ghost.src = ghostUrl;
  }

  function open(kind, dateKey) {
    const isNew = !target;
    target = { kind, dateKey };
    showStrength();
    showGhost();
    if (isNew || state() !== 'live') startCamera();
  }

  function close() {
    if (!target) return;
    target = null;
    stopCamera();
    setState('paused');
  }

  // The iPhone's own menu, with its camera and the photo library. The camera is given up for it
  function pick() {
    const { kind, dateKey } = target;
    stopCamera();
    setState('paused');
    app.pickPhoto(kind, dateKey);
  }

  ui.strength.addEventListener('input', () => {
    isSliding = true;
    prefs = { ...prefs, ghost: Number(ui.strength.value) };
    showStrength();
  });
  ui.strength.addEventListener('change', () => app.write(PREFS_KEY, JSON.stringify(prefs)));
  for (const type of ['change', 'touchend', 'touchcancel']) ui.strength.addEventListener(type, () => { isSliding = false; });
  ui.turn.addEventListener('click', () => {
    prefs = { ...prefs, side: prefs.side === 'user' ? 'environment' : 'user' };
    app.write(PREFS_KEY, JSON.stringify(prefs));
    startCamera();
  });
  ui.shutter.addEventListener('click', shoot);
  ui.retake.addEventListener('click', () => {
    if (stream?.active) setState('live');
    else startCamera();
  });
  ui.use.addEventListener('click', keep);
  ui.library.addEventListener('click', pick);
  ui.phoneCamera.addEventListener('click', pick);

  // iOS stops the picture while Scale is in the background; a photo already taken waits for its answer
  document.addEventListener('visibilitychange', () => {
    if (!target) return;
    if (document.hidden) {
      stopCamera();
      if (state() !== 'taken' && state() !== 'blocked') setState('paused');
    } else if (state() === 'paused') {
      startCamera();
    }
  });

  return {
    open,
    close,
    holdsFinger: () => isSliding,
    // The iPhone's own menu gave a photo, which is already stored
    onPicked: () => {
      if (target) onDone();
    },
    // The picker was closed without a photo
    resume: () => {
      if (target && state() === 'paused') startCamera();
    },
  };
}
