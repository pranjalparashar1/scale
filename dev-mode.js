/* Lazy-loaded Developer Mode for Scale (zero cost when off) */

const DEV_STORAGE_KEY = 'scale.dev';
const COLOR_TOKENS = [
  '--bg',
  '--surface',
  '--surface-2',
  '--surface-3',
  '--text',
  '--text-dim',
  '--text-muted',
  '--border',
  '--border-strong',
  '--accent',
  '--accent-text',
  '--accent-soft',
  '--ok',
  '--ok-bg',
  '--ok-border',
  '--over',
  '--over-bg',
  '--over-border',
];

function readDevState() {
  try {
    const raw = localStorage.getItem(DEV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeDevState(state) {
  try {
    localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clearDevState() {
  try {
    localStorage.removeItem(DEV_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function readSafeAreas() {
  const probe = document.getElementById('safe-area-probe');
  if (!probe) return { top: 0, right: 0, bottom: 0, left: 0 };
  const cs = getComputedStyle(probe);
  return {
    top: Math.round(parseFloat(cs.paddingTop) || 0),
    right: Math.round(parseFloat(cs.paddingRight) || 0),
    bottom: Math.round(parseFloat(cs.paddingBottom) || 0),
    left: Math.round(parseFloat(cs.paddingLeft) || 0),
  };
}

function buildTokenColorMap() {
  const probe = document.createElement('span');
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  document.body.appendChild(probe);

  const map = new Map();
  for (const token of COLOR_TOKENS) {
    probe.style.color = `var(${token})`;
    const resolved = getComputedStyle(probe).color;
    if (resolved && !map.has(resolved)) {
      map.set(resolved, token);
    }
  }
  probe.remove();
  return map;
}

function injectDevStyles() {
  if (document.getElementById('scale-dev-style')) return;
  const style = document.createElement('style');
  style.id = 'scale-dev-style';
  style.textContent = `
    #scale-dev-root {
      position: fixed;
      inset: 0;
      z-index: 2147483000;
      pointer-events: none;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      color: #f8fafc;
      -webkit-user-select: none;
      user-select: none;
    }
    #scale-dev-root * {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }
    #scale-dev-canvas {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    #scale-dev-highlight {
      position: fixed;
      top: 0;
      left: 0;
      pointer-events: none;
      border: 2px solid #38bdf8;
      background: rgba(56, 189, 248, 0.16);
      border-radius: 6px;
    }
    #scale-dev-highlight.is-small {
      border-color: #ef4444;
      background: rgba(239, 68, 68, 0.16);
    }
    #scale-dev-callout {
      position: fixed;
      bottom: calc(max(20px, env(safe-area-inset-bottom)) + 68px);
      left: 12px;
      right: 12px;
      max-width: 476px;
      margin: 0 auto;
      pointer-events: auto;
      background: rgba(12, 16, 24, 0.96);
      border: 1px solid #38bdf8;
      border-radius: 12px;
      padding: 8px 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
    }
    #scale-dev-callout[hidden] { display: none; }
    .sd-callout-main {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .sd-callout-name {
      font-size: 13px;
      font-weight: 700;
      color: #38bdf8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sd-callout-name.is-warn { color: #f87171; }
    .sd-callout-meta {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      color: rgba(248, 250, 252, 0.78);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sd-callout-copy {
      min-width: 52px;
      min-height: 36px;
      padding: 6px 10px;
      border-radius: 8px;
      background: rgba(56, 189, 248, 0.2);
      border: 1px solid rgba(56, 189, 248, 0.5);
      color: #e0f2fe;
      font-size: 11.5px;
      font-weight: 650;
      cursor: pointer;
      flex-shrink: 0;
    }
    #scale-dev-dock {
      position: fixed;
      top: 0;
      left: 0;
      width: 44px;
      height: 44px;
      border-radius: 22px;
      pointer-events: auto;
      touch-action: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(15, 23, 42, 0.94);
      border: 1.5px solid rgba(56, 189, 248, 0.85);
      color: #38bdf8;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.04em;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.55);
      cursor: grab;
      transition: transform 220ms cubic-bezier(0.32, 0.72, 0, 1);
    }
    #scale-dev-dock.is-dragging {
      transition: none;
      cursor: grabbing;
    }
    #scale-dev-menu {
      position: fixed;
      right: 12px;
      bottom: calc(max(20px, env(safe-area-inset-bottom)) + 132px);
      width: min(300px, calc(100vw - 24px));
      pointer-events: auto;
      background: rgba(15, 19, 28, 0.96);
      border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 16px;
      padding: 10px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    #scale-dev-menu[hidden] { display: none; }
    .sd-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .sd-badge {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 2px 6px;
      border-radius: 5px;
      background: #38bdf8;
      color: #020617;
    }
    .sd-ver {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: rgba(248, 250, 252, 0.7);
      margin-right: auto;
    }
    .sd-close {
      width: 32px;
      height: 32px;
      border-radius: 16px;
      border: none;
      background: rgba(255, 255, 255, 0.1);
      color: #f8fafc;
      font-size: 16px;
      cursor: pointer;
    }
    .sd-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    .sd-btn {
      min-height: 40px;
      padding: 6px 8px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.07);
      color: rgba(248, 250, 252, 0.88);
      font-size: 12px;
      font-weight: 650;
      cursor: pointer;
      text-align: center;
    }
    .sd-btn.is-on {
      background: #38bdf8;
      border-color: #38bdf8;
      color: #020617;
    }
    .sd-btn.is-danger {
      color: #fca5a5;
      border-color: rgba(248, 113, 113, 0.35);
      background: rgba(239, 68, 68, 0.12);
    }
    .sd-frames-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 9px;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .sd-frames-row[hidden] { display: none; }
    .sd-fps-label {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: rgba(248, 250, 252, 0.85);
    }
    .sd-readout {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      line-height: 1.45;
      color: rgba(248, 250, 252, 0.72);
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 9px;
      padding: 6px 8px;
      white-space: pre-wrap;
    }
  `;
  document.head.appendChild(style);
}

export function mountDevMode(host, { restored = false } = {}) {
  injectDevStyles();

  const saved = readDevState() || {};
  const state = {
    v: 2,
    open: true,
    edge: saved.edge === 'left' ? 'left' : 'right',
    y: typeof saved.y === 'number' ? saved.y : Math.round(window.innerHeight * 0.42),
    menuOpen: restored ? false : true,
    elements: restored ? false : Boolean(saved.elements),
    hitboxes: restored ? false : Boolean(saved.hitboxes),
    uiTest: Boolean(saved.uiTest),
    frames: Boolean(saved.frames),
  };
  writeDevState(state);

  const root = document.createElement('div');
  root.id = 'scale-dev-root';
  root.innerHTML = `
    <canvas id="scale-dev-canvas" aria-hidden="true"></canvas>
    <div id="scale-dev-highlight" hidden aria-hidden="true"></div>
    <div id="scale-dev-callout" hidden role="status" aria-live="polite">
      <div class="sd-callout-main">
        <span class="sd-callout-name" id="sd-name">Elements inspector</span>
        <span class="sd-callout-meta" id="sd-meta">Tap any element to inspect</span>
      </div>
      <button type="button" class="sd-callout-copy" id="sd-copy">Copy</button>
    </div>
    <button type="button" id="scale-dev-dock" aria-label="Developer Mode menu">DEV</button>
    <aside id="scale-dev-menu" aria-label="Developer Mode tools">
      <div class="sd-head">
        <span class="sd-badge">DEV</span>
        <span class="sd-ver" id="sd-ver"></span>
        <button type="button" class="sd-close" id="sd-hide-menu" aria-label="Collapse menu">−</button>
      </div>
      <div class="sd-grid">
        <button type="button" class="sd-btn" id="sd-elements">Elements</button>
        <button type="button" class="sd-btn" id="sd-hitboxes">Hitboxes</button>
        <button type="button" class="sd-btn" id="sd-uitest">UI Testing</button>
        <button type="button" class="sd-btn" id="sd-frames">Frames</button>
      </div>
      <div class="sd-frames-row" id="sd-frames-row" hidden>
        <canvas id="sd-frames-canvas" width="96" height="22"></canvas>
        <span class="sd-fps-label" id="sd-fps-label">-- fps</span>
      </div>
      <div class="sd-readout" id="sd-readout"></div>
      <div class="sd-grid">
        <button type="button" class="sd-btn" id="sd-update">Check Update</button>
        <button type="button" class="sd-btn is-danger" id="sd-exit">Exit Dev Mode</button>
      </div>
    </aside>
  `;
  document.body.appendChild(root);

  const canvas = root.querySelector('#scale-dev-canvas');
  const highlight = root.querySelector('#scale-dev-highlight');
  const callout = root.querySelector('#scale-dev-callout');
  const nameEl = root.querySelector('#sd-name');
  const metaEl = root.querySelector('#sd-meta');
  const copyBtn = root.querySelector('#sd-copy');
  const dock = root.querySelector('#scale-dev-dock');
  const menu = root.querySelector('#scale-dev-menu');
  const verEl = root.querySelector('#sd-ver');
  const hideMenuBtn = root.querySelector('#sd-hide-menu');
  const elementsBtn = root.querySelector('#sd-elements');
  const hitboxesBtn = root.querySelector('#sd-hitboxes');
  const uiTestBtn = root.querySelector('#sd-uitest');
  const framesBtn = root.querySelector('#sd-frames');
  const framesRow = root.querySelector('#sd-frames-row');
  const framesCanvas = root.querySelector('#sd-frames-canvas');
  const fpsLabel = root.querySelector('#sd-fps-label');
  const readoutEl = root.querySelector('#sd-readout');
  const updateBtn = root.querySelector('#sd-update');
  const exitBtn = root.querySelector('#sd-exit');

  verEl.textContent = `v${host.version} · ${host.build}`;

  let lastCopyText = '';
  let hitboxRaf = 0;
  let framesRaf = 0;
  let lastFrameTs = 0;
  const frameTimes = new Array(32).fill(16.6);
  let framePtr = 0;

  function clampDockPos(edge, y) {
    const safe = readSafeAreas();
    const minY = Math.max(12, safe.top + 8);
    const maxY = Math.max(minY, window.innerHeight - Math.max(24, safe.bottom + 12) - 44);
    const clampedY = Math.max(minY, Math.min(maxY, Math.round(y)));
    const x = edge === 'left' ? 10 : Math.max(10, window.innerWidth - 54);
    return { x, y: clampedY };
  }

  function positionDock() {
    const pos = clampDockPos(state.edge, state.y);
    state.y = pos.y;
    dock.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  }

  function updateReadout() {
    const safe = readSafeAreas();
    const appState = host.getState();
    const reg = host.getSwRegistration();
    const swState = reg
      ? reg.waiting
        ? 'waiting'
        : reg.installing
          ? 'installing'
          : reg.active
            ? 'active'
            : 'registered'
      : 'none';
    const gap = Math.round(window.screen.height - window.innerHeight);
    const nextText =
      `look: ${appState.look} · entries: ${appState.entryCount} · sw: ${swState}\n` +
      `safe: T${safe.top} R${safe.right} B${safe.bottom} L${safe.left} · gap: ${gap}px\n` +
      `view: ${window.innerWidth}×${window.innerHeight} · dpr: ${window.devicePixelRatio || 1}`;
    if (readoutEl.textContent !== nextText) {
      readoutEl.textContent = nextText;
    }
  }

  /* Hitboxes Canvas Overlay */
  function drawHitboxes() {
    if (!state.hitboxes) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Safe-area carbon bands
    const safe = readSafeAreas();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    if (safe.top > 0) ctx.fillRect(0, 0, w, safe.top);
    if (safe.bottom > 0) ctx.fillRect(0, h - safe.bottom, w, safe.bottom);
    if (safe.left > 0) ctx.fillRect(0, 0, safe.left, h);
    if (safe.right > 0) ctx.fillRect(w - safe.right, 0, safe.right, h);

    // Named containers (dashed cyan)
    const containers = document.querySelectorAll('[data-part]');
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    for (const el of containers) {
      if (root.contains(el) || el.tagName === 'BUTTON' || el.tagName === 'INPUT') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      ctx.strokeRect(r.left + 0.5, r.top + 0.5, r.width - 1, r.height - 1);
    }
    ctx.restore();

    // Interactive targets (yellow >=43.5pt, red <43.5pt with WxH tag)
    const targets = document.querySelectorAll('button, input:not([type="hidden"]):not(.hx)');
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (const el of targets) {
      if (root.contains(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      let effW = r.width;
      let effH = r.height;
      const before = getComputedStyle(el, '::before');
      if (before && before.content && before.content !== 'none') {
        const bw = parseFloat(before.width);
        const bh = parseFloat(before.height);
        if (Number.isFinite(bw)) effW = Math.max(effW, bw);
        if (Number.isFinite(bh)) effH = Math.max(effH, bh);
      }
      const isSmall = effW < 43.5 || effH < 43.5;
      ctx.lineWidth = isSmall ? 1.5 : 1;
      ctx.strokeStyle = isSmall ? 'rgba(239, 68, 68, 0.95)' : 'rgba(250, 204, 21, 0.85)';
      ctx.fillStyle = isSmall ? 'rgba(239, 68, 68, 0.14)' : 'rgba(250, 204, 21, 0.08)';
      ctx.fillRect(r.left, r.top, r.width, r.height);
      ctx.strokeRect(r.left + 0.5, r.top + 0.5, r.width - 1, r.height - 1);

      if (isSmall) {
        const tag = `${Math.round(effW)}×${Math.round(effH)}`;
        const tw = ctx.measureText(tag).width + 6;
        ctx.fillStyle = 'rgba(185, 28, 28, 0.92)';
        ctx.fillRect(r.left, Math.max(0, r.top - 12), tw, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(tag, r.left + 3, Math.max(9, r.top - 3));
      }
    }
  }

  function scheduleHitboxes() {
    if (!state.hitboxes) return;
    cancelAnimationFrame(hitboxRaf);
    hitboxRaf = requestAnimationFrame(drawHitboxes);
  }

  function stopHitboxes() {
    cancelAnimationFrame(hitboxRaf);
    canvas.width = 0;
    canvas.height = 0;
  }

  /* Frames Bar Graph */
  function stepFrames(ts) {
    if (!state.frames) return;
    if (lastFrameTs) {
      const dt = Math.min(80, ts - lastFrameTs);
      frameTimes[framePtr] = dt;
      framePtr = (framePtr + 1) % frameTimes.length;
      const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      const fps = Math.min(120, Math.round(1000 / Math.max(1, avg)));
      fpsLabel.textContent = `${fps} fps · ${avg.toFixed(1)}ms`;

      const ctx = framesCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 96, 22);
        for (let i = 0; i < frameTimes.length; i += 1) {
          const idx = (framePtr + i) % frameTimes.length;
          const ms = frameTimes[idx];
          const bh = Math.max(2, Math.min(22, Math.round((ms / 40) * 22)));
          ctx.fillStyle = ms <= 18 ? '#30d158' : ms <= 34 ? '#ff9f0a' : '#ef4444';
          ctx.fillRect(i * 3, 22 - bh, 2, bh);
        }
      }
    }
    lastFrameTs = ts;
    framesRaf = requestAnimationFrame(stepFrames);
  }

  function stopFrames() {
    cancelAnimationFrame(framesRaf);
    lastFrameTs = 0;
  }

  /* Sync UI */
  function syncUI() {
    menu.hidden = !state.menuOpen;
    elementsBtn.classList.toggle('is-on', state.elements);
    hitboxesBtn.classList.toggle('is-on', state.hitboxes);
    uiTestBtn.classList.toggle('is-on', state.uiTest);
    framesBtn.classList.toggle('is-on', state.frames);
    framesRow.hidden = !state.frames;

    host.setUiTest(state.uiTest);
    writeDevState(state);
    if (state.menuOpen) updateReadout();

    if (state.hitboxes) {
      scheduleHitboxes();
    } else {
      stopHitboxes();
    }

    if (state.frames) {
      if (!framesRaf) framesRaf = requestAnimationFrame(stepFrames);
    } else {
      stopFrames();
      framesRaf = 0;
    }

    if (!state.elements && !state.uiTest) {
      highlight.hidden = true;
      callout.hidden = true;
    } else if (state.elements) {
      if (callout.hidden) {
        nameEl.textContent = 'Elements inspector';
        nameEl.classList.remove('is-warn');
        metaEl.textContent = 'Tap any element to inspect name, size & tokens';
        callout.hidden = false;
      }
    } else if (state.uiTest) {
      highlight.hidden = true;
      nameEl.textContent = 'UI Testing (Dry-Run) active';
      nameEl.classList.remove('is-warn');
      metaEl.textContent = 'UI works normally · domain mutations & storage blocked';
      callout.hidden = false;
    }
  }

  /* Elements Inspector */
  function inspectTarget(target) {
    const named = target.closest('[data-part]');
    const el = named || target;
    const partName = el.getAttribute('data-part') || el.tagName.toLowerCase();
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    const isInteractive = el.tagName === 'BUTTON' || el.tagName === 'INPUT';
    const isSmall = isInteractive && (w < 44 || h < 44);

    const tokenMap = buildTokenColorMap();
    const cs = getComputedStyle(el);
    const bgTok = tokenMap.get(cs.backgroundColor);
    const fgTok = tokenMap.get(cs.color);
    const tokens = [bgTok ? `bg:${bgTok}` : null, fgTok ? `fg:${fgTok}` : null].filter(Boolean).join(' ');

    highlight.hidden = false;
    highlight.classList.toggle('is-small', isSmall);
    highlight.style.transform = `translate3d(${Math.round(rect.left)}px, ${Math.round(rect.top)}px, 0)`;
    highlight.style.width = `${Math.max(4, w)}px`;
    highlight.style.height = `${Math.max(4, h)}px`;

    nameEl.textContent = isSmall ? `${partName} (${w}×${h}pt < 44)` : partName;
    nameEl.classList.toggle('is-warn', isSmall);
    metaEl.textContent = `${w}×${h}pt${tokens ? ` · ${tokens}` : ''}`;
    lastCopyText = `${partName} (${w}×${h}pt${tokens ? `, ${tokens}` : ''})`;
    callout.hidden = false;
  }

  function onCapturePointerDown(e) {
    if (!state.elements) return;
    if (root.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    inspectTarget(e.target);
  }

  function onCaptureClick(e) {
    if (!state.elements) return;
    if (root.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
  }

  document.addEventListener('pointerdown', onCapturePointerDown, true);
  document.addEventListener('click', onCaptureClick, true);

  /* Draggable Edge-Snapping Dock Button */
  let drag = null;
  dock.addEventListener('pointerdown', (e) => {
    const pos = clampDockPos(state.edge, state.y);
    drag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseX: pos.x,
      baseY: pos.y,
      moved: false,
      curX: pos.x,
      curY: pos.y,
    };
    dock.setPointerCapture(e.pointerId);
    dock.classList.add('is-dragging');
  });

  dock.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) drag.moved = true;
    drag.curX = Math.max(6, Math.min(window.innerWidth - 50, drag.baseX + dx));
    drag.curY = Math.max(12, Math.min(window.innerHeight - 56, drag.baseY + dy));
    dock.style.transform = `translate3d(${Math.round(drag.curX)}px, ${Math.round(drag.curY)}px, 0)`;
  });

  function finishDrag() {
    if (!drag) return;
    dock.classList.remove('is-dragging');
    const wasMoved = drag.moved;
    if (wasMoved) {
      state.edge = drag.curX + 22 < window.innerWidth / 2 ? 'left' : 'right';
      state.y = drag.curY;
      positionDock();
      writeDevState(state);
    } else {
      state.menuOpen = !state.menuOpen;
      syncUI();
    }
    drag = null;
  }

  dock.addEventListener('pointerup', finishDrag);
  dock.addEventListener('pointercancel', finishDrag);

  /* Menu Controls */
  hideMenuBtn.addEventListener('click', () => {
    state.menuOpen = false;
    syncUI();
  });

  elementsBtn.addEventListener('click', () => {
    state.elements = !state.elements;
    if (state.elements) state.uiTest = false;
    syncUI();
  });

  hitboxesBtn.addEventListener('click', () => {
    state.hitboxes = !state.hitboxes;
    syncUI();
  });

  uiTestBtn.addEventListener('click', () => {
    state.uiTest = !state.uiTest;
    if (state.uiTest) state.elements = false;
    syncUI();
  });

  framesBtn.addEventListener('click', () => {
    state.frames = !state.frames;
    syncUI();
  });

  updateBtn.addEventListener('click', async () => {
    const reg = host.getSwRegistration();
    if (!reg) {
      updateBtn.textContent = 'No SW';
      setTimeout(() => { updateBtn.textContent = 'Check Update'; }, 1500);
      return;
    }
    updateBtn.textContent = 'Checking…';
    try {
      await reg.update();
      updateBtn.textContent = reg.installing || reg.waiting ? 'Updating…' : 'Latest ✓';
      updateReadout();
    } catch {
      updateBtn.textContent = 'Offline';
    }
    setTimeout(() => { updateBtn.textContent = 'Check Update'; }, 2000);
  });

  copyBtn.addEventListener('click', async () => {
    if (!lastCopyText) return;
    try {
      await navigator.clipboard.writeText(lastCopyText);
      copyBtn.textContent = 'Copied';
    } catch {
      copyBtn.textContent = 'Done';
    }
    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1200);
  });

  const onResize = () => {
    positionDock();
    if (state.menuOpen) updateReadout();
    if (state.hitboxes) scheduleHitboxes();
  };
  window.addEventListener('resize', onResize);

  // Observe ONLY the app shell (never #scale-dev-root) so readout updates can never self-trigger a loop
  const appShell = document.querySelector('.app-shell');
  const mutationObserver = new MutationObserver((mutations) => {
    if (mutations.every((m) => root.contains(m.target))) return;
    if (state.hitboxes) scheduleHitboxes();
    if (state.menuOpen) updateReadout();
  });
  if (appShell) {
    mutationObserver.observe(appShell, {
      subtree: true,
      attributes: true,
      childList: true,
      attributeFilter: ['class', 'hidden', 'data-active'],
    });
  }

  function destroy() {
    document.removeEventListener('pointerdown', onCapturePointerDown, true);
    document.removeEventListener('click', onCaptureClick, true);
    window.removeEventListener('resize', onResize);
    mutationObserver.disconnect();
    stopHitboxes();
    stopFrames();
    host.setUiTest(false);
    clearDevState();
    root.remove();
    host.onExit();
  }

  exitBtn.addEventListener('click', destroy);

  positionDock();
  syncUI();

  return {
    destroy,
    showBlocked(actionLabel) {
      if (!state.uiTest) return;
      highlight.hidden = true;
      nameEl.textContent = `Dry-Run · Blocked: ${actionLabel}`;
      nameEl.classList.remove('is-warn');
      metaEl.textContent = 'No domain state or storage was mutated';
      lastCopyText = `UI Testing blocked: ${actionLabel}`;
      callout.hidden = false;
    },
    refresh() {
      if (state.hitboxes) scheduleHitboxes();
      if (state.menuOpen) updateReadout();
    },
  };
}
