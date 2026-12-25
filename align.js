// Align: a live camera with a fixed outline to stand or fit into, one for the body and one for the face, so
// each photo is taken from the same place. The frame is only kept, on the phone, once "Use photo" is tapped.

const SHAPE = 3 / 4; // width to height, as the iPhone's own photos held upright
const PREFS_KEY = 'scale.v1.align';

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
  return { side: saved?.side === 'environment' ? 'environment' : 'user' };
}

/* On screen. onDone runs once a photo is kept. */
export function mountAlign(app, onDone) {
  const $ = (id) => document.getElementById(id);
  const ui = {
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
  };

  let prefs = readPrefs(app.read(PREFS_KEY));
  let target = null; // { kind, dateKey } while Align is open
  let stream = null;
  let video = null;
  let turn = 0; // a camera that starts after it was no longer wanted is switched off again
  let isMirrored = true;
  let isSaving = false;
  let frontId = null; // the normal front camera, once it had to be looked for

  // starting, live, taken, paused (the picker is open, or iOS took the camera away) or blocked
  function setState(state) {
    ui.stage.dataset.state = state;
    ui.foot.dataset.state = state;
    ui.shutter.disabled = state === 'starting' || state === 'blocked';
    ui.turn.disabled = state === 'starting' || state === 'blocked';
    ui.problem.hidden = state !== 'blocked';
  }
  const state = () => ui.stage.dataset.state;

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

  function open(kind, dateKey) {
    const isNew = !target;
    target = { kind, dateKey };
    ui.stage.dataset.kind = kind;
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
