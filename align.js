// Align: a live camera with a fixed outline to stand or fit into, one for the body and one for the face, so
// each photo is taken from the same place, and a level that says when the phone is at the angle it had then (level.js). The owner can set the outline themselves (outline.js). The frame is only kept, on the phone, once "Use photo" is tapped.

import { mountLevel } from './level.js';
import { mountOutline } from './outline.js';

const SHAPE = 3 / 4; // width to height, as the iPhone's own photos held upright
const PREFS_KEY = 'scale.v1.align';
const ASK_MOST_MS = 20000; // the camera starts by then, should the question about the tilt never be answered

/* The rules, with no DOM */

// The part of a camera frame that the upright 3 to 4 picture shows: its middle, as large as fits
export function cropOf(width, height) {
  const w = Math.min(width, height * SHAPE);
  const h = w / SHAPE;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

// iPhones from the 17 on have two front cameras, and Safari opens the ultra wide one by itself. Its sensor is
// square, so its largest width and height are the same; the normal one's are 4 to 3. The names can't be
// used, since they follow the phone's language.
export function isUltraWide({ width, height } = {}) {
  return Boolean(width?.max && width.max === height?.max);
}

// The normal front camera among the phone's: { id, facing, width, height } each, or null
export function normalFront(cameras) {
  return cameras.find((c) => c.facing?.includes('user') && c.width?.max && c.height?.max && !isUltraWide(c))?.id ?? null;
}

export function readPrefs(text) {
  let saved = null;
  try {
    saved = JSON.parse(text);
  } catch {
    // Start afresh
  }
  return {
    side: saved?.side === 'environment' ? 'environment' : 'user',
    ...(saved?.noLevel === true && { noLevel: true }), // the owner said no to the tilt, so it isn't asked for each day
  };
}

/* On screen. onDone runs once a photo is kept. */
export function mountAlign(app, onDone) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    title: $('lapse-title'),
    stage: $('align-stage'),
    live: $('align-live'),
    still: $('align-still'),
    problem: $('align-problem'),
    problemText: $('align-problem-text'),
    phoneCamera: $('align-phone-camera'),
    foot: $('align-foot'),
    library: $('align-library'),
    shutter: $('align-shutter'),
    turn: $('align-turn'),
    retake: $('align-retake'),
    use: $('align-use'),
    outlineMenu: $('align-outline'),
    outlineLabel: $('align-outline-label'),
    outlineLast: $('align-outline-last'),
    outlineSwap: $('align-outline-swap'),
    outlineLevel: $('align-outline-level'),
    posing: $('align-posing'),
    stopPosing: $('align-stop-posing'),
    mark: $('align-mark'),
    marked: $('align-marked'),
  };

  let prefs = readPrefs(app.read(PREFS_KEY));
  let target = null; // { kind, dateKey } while Align is open, dateKey being the day the photo is taken
  let stream = null;
  let video = null;
  let turn = 0; // a camera that starts after it was no longer wanted is switched off again
  let isMirrored = true;
  let isSaving = false;
  let frontId = null; // the normal front camera, once it had to be looked for
  let isPosing = false; // the next photo is for the owner's outline
  let shotTilt = null; // how the phone was held for the shot on screen, or null
  let isShotOnStill = false; // the photo being tapped was just taken, so it can still be the day's

  // starting, live, taken, marking (the outline is tapped on a photo), paused (the picker is open, or iOS took
  // the camera away) or blocked
  function setState(state) {
    ui.stage.dataset.state = state;
    ui.foot.dataset.state = state;
    ui.shutter.disabled = state === 'starting' || state === 'blocked';
    ui.turn.disabled = state === 'starting' || state === 'blocked';
    ui.problem.hidden = state !== 'blocked';
    showTitle();
  }
  const state = () => ui.stage.dataset.state;

  // The angle of the owner's outline; upright for one without, for the standard outline, and for the photo that a
  // new outline is made from, so that the one it replaces doesn't pass on its angle
  const level = mountLevel(ui.stage, {
    getAim() {
      const [lean, roll] = (target && !isPosing && outline.isShown(target.kind) && outline.tilt(target.kind)) || [0, 0];
      return { lean, roll };
    },
    isBack: () => !isMirrored,
  });

  // Has to be called straight from a tap
  async function askForTilt() {
    await level.ask();
    if (level.isRefused() === Boolean(prefs.noLevel)) return;
    prefs = { ...prefs, noLevel: level.isRefused() };
    app.write(PREFS_KEY, JSON.stringify(prefs));
    if (target) showOutlineChoices();
  }

  function showTitle() {
    if (target) ui.title.textContent = isPosing || state() === 'marking' ? 'Your outline' : 'New photo';
  }

  function stopCamera() {
    turn += 1;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (video) video.srcObject = null;
    video = null;
    ui.live.replaceChildren();
  }

  // Asked for lying down, because iOS mixes up the two sides of an upright one (WebKit bug 323550);
  // the frames themselves come upright, and only their real size is used
  const SIZE = { width: { ideal: 1920 }, height: { ideal: 1440 } };
  const ask = (which) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...which, ...SIZE } });

  // The camera at its normal view, never the ultra wide one
  async function openCamera(isWanted) {
    const facing = { facingMode: { ideal: prefs.side } };
    if (prefs.side === 'user' && frontId) {
      try {
        return await ask({ deviceId: { exact: frontId } });
      } catch {
        frontId = null;
      }
    }
    const first = await ask(facing);
    const [track] = first.getVideoTracks();
    const can = track.getCapabilities?.() ?? {};
    if (prefs.side === 'environment') {
      // Back cameras that act as one go down to 0.5, the ultra wide; 1 is the normal view
      if (can.zoom?.min < 1) await track.applyConstraints({ ...facing, ...SIZE, advanced: [{ zoom: 1 }] }).catch(() => {});
      return first;
    }
    if (!isUltraWide(can)) return first;
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    const cameras = devices.filter((d) => d.kind === 'videoinput').map((d) => {
      const { facingMode, width, height } = d.getCapabilities?.() ?? {};
      return { id: d.deviceId, facing: facingMode, width, height };
    });
    const id = normalFront(cameras);
    if (!id || !isWanted()) return first;
    first.getTracks().forEach((t) => t.stop()); // iOS runs one camera at a time
    try {
      const normal = await ask({ deviceId: { exact: id } });
      frontId = id;
      return normal;
    } catch {
      return ask(facing);
    }
  }

  async function startCamera() {
    stopCamera();
    const mine = turn;
    setState('starting');
    try {
      const got = await openCamera(() => mine === turn);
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
      // The last photo may have been opened for the outline meanwhile; the camera then waits behind it
      if (mine === turn && state() === 'starting') setState('live');
    } catch (error) {
      if (mine !== turn) return;
      stopCamera();
      if (state() !== 'starting') return; // it is asked for again after the outline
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
    shotTilt = level.read();
    target.dateKey = app.todayKey(); // the camera may have been left open since yesterday
    ui.marked.hidden = true;
    ui.mark.hidden = false;
    setState('taken');
    if (isPosing) {
      setPosing(false);
      mark(true, shotTilt);
    }
  }

  function backToCamera() {
    if (stream?.active) setState('live');
    else startCamera();
  }

  /* The owner's outline: tapped on a photo taken for it, on the shot just taken, or on the last photo kept */
  const outline = mountOutline(app, ui.still, (isSaved) => {
    showOutlineChoices();
    if (!isShotOnStill) {
      backToCamera();
      return;
    }
    ui.marked.hidden = !isSaved;
    ui.mark.hidden = isSaved;
    setState('taken');
  });

  function mark(isShot, tilt) {
    isShotOnStill = isShot;
    outline.start(target.kind, tilt);
    setState('marking');
  }

  function setPosing(on) {
    isPosing = on;
    ui.stage.classList.toggle('is-posing', on);
    ui.foot.classList.toggle('is-posing', on);
    ui.posing.hidden = !on;
    ui.stopPosing.hidden = !on;
    ui.outlineMenu.hidden = on;
    showTitle();
  }

  const lastPhoto = () => [...app.photoKeys()].filter((key) => key.endsWith(`/${target.kind}`)).sort().at(-1);

  function showOutlineChoices() {
    const { kind } = target;
    const words = outline.has(kind) ? 'Change outline' : 'Set your own outline';
    ui.outlineLabel.textContent = words;
    ui.mark.textContent = words;
    ui.outlineLast.hidden = !lastPhoto();
    ui.outlineSwap.hidden = !outline.has(kind);
    ui.outlineSwap.textContent = outline.isShown(kind) ? 'Show the standard outline' : 'Show my own outline';
    ui.outlineLevel.hidden = !prefs.noLevel;
  }

  async function markLastPhoto() {
    const mine = target;
    let picture = null;
    let record = null;
    try {
      record = await app.readPhoto(lastPhoto());
      picture = await createImageBitmap(new Blob([record.bytes], { type: record.type || 'image/jpeg' }));
    } catch {
      if (target === mine) app.say('That photo couldn’t be opened. Take a new one.');
      return;
    }
    if (target !== mine || state() === 'taken' || state() === 'marking') {
      picture.close();
      return;
    }
    // Whole inside the frame, as the time-lapse shows it
    const canvas = ui.still;
    [canvas.width, canvas.height] = [810, 1080];
    const k = Math.min(canvas.width / picture.width, canvas.height / picture.height);
    const [w, h] = [picture.width * k, picture.height * k];
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    picture.close();
    mark(false, record.tilt);
  }

  async function turnOnLevel() {
    await askForTilt();
    // iOS gives the same answer until the app is closed
    if (level.isRefused()) app.say('Close Scale and open it again, then turn on the level.');
  }

  app.attachDropdown(ui.outlineMenu, {
    name: 'Outline',
    onPick(choice) {
      if (choice === 'new') {
        setPosing(true);
      } else if (choice === 'last') {
        markLastPhoto();
      } else if (choice === 'level') {
        turnOnLevel();
      } else {
        outline.swap(target.kind);
        showOutlineChoices();
      }
    },
  });
  // With nothing to choose between, straight on to the photo
  ui.outlineMenu.addEventListener('click', (e) => {
    if (lastPhoto() || outline.has(target.kind) || prefs.noLevel) return;
    e.stopPropagation();
    setPosing(true);
  }, { capture: true });
  ui.stopPosing.addEventListener('click', () => setPosing(false));
  ui.mark.addEventListener('click', () => {
    if (state() === 'taken' && !isSaving) mark(true, shotTilt);
  });

  async function keep() {
    if (state() !== 'taken' || isSaving) return;
    isSaving = true;
    const { kind, dateKey } = target;
    const canvas = ui.still;
    try {
      const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', app.photoQuality); });
      if (!blob) throw new Error('Photo could not be encoded');
      const record = { bytes: await blob.arrayBuffer(), type: 'image/jpeg', width: canvas.width, height: canvas.height, savedAt: Date.now() };
      if (shotTilt) record.tilt = shotTilt;
      if (!(await app.savePhoto(kind, dateKey, record))) return;
      // An outline from before the level takes its angle from the first photo kept in it
      if (shotTilt && outline.isShown(kind) && !outline.tilt(kind)) outline.setTilt(kind, shotTilt);
      onDone();
    } finally {
      isSaving = false;
    }
  }

  function open(kind, dateKey) {
    const isNew = !target;
    target = { kind, dateKey };
    ui.stage.dataset.kind = kind;
    outline.leave();
    setPosing(false);
    showOutlineChoices();
    level.turnOn();
    if (!isNew) {
      if (state() !== 'live') startCamera();
      return;
    }
    if (prefs.noLevel) {
      startCamera();
      return;
    }
    // One question at a time: the camera's comes after this one
    setState('starting');
    const mine = target;
    Promise.race([askForTilt(), new Promise((resolve) => { setTimeout(resolve, ASK_MOST_MS); })]).then(() => {
      if (target === mine && state() === 'starting') startCamera();
    });
  }

  function close() {
    if (!target) return;
    target = null;
    level.turnOff();
    outline.leave();
    setPosing(false);
    stopCamera();
    setState('paused');
  }

  // The iPhone's own menu, with its camera and the photo library. The camera is given up for it
  function pick() {
    const { kind } = target;
    stopCamera();
    setState('paused');
    app.pickPhoto(kind, app.todayKey());
  }

  ui.turn.addEventListener('click', () => {
    prefs = { ...prefs, side: prefs.side === 'user' ? 'environment' : 'user' };
    app.write(PREFS_KEY, JSON.stringify(prefs));
    startCamera();
  });
  ui.shutter.addEventListener('click', shoot);
  ui.retake.addEventListener('click', backToCamera);
  ui.use.addEventListener('click', keep);
  ui.library.addEventListener('click', pick);
  ui.phoneCamera.addEventListener('click', pick);

  // iOS stops the picture while Scale is in the background; a photo already taken waits for its answer
  document.addEventListener('visibilitychange', () => {
    if (!target) return;
    if (document.hidden) {
      stopCamera();
      if (!['taken', 'marking', 'blocked'].includes(state())) setState('paused');
    } else if (state() === 'paused') {
      startCamera();
    }
  });

  return {
    open,
    close,
    // The iPhone's own menu gave a photo, which is already stored
    onPicked: () => {
      if (target) onDone();
    },
    // The picker was closed without a photo
    resume: () => {
      if (target && state() === 'paused') startCamera();
    },
    outline,
  };
}
