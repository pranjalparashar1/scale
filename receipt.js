// Pull-to-print thermal receipt drawer, tear gesture, and offline 3x PNG export.
// Pure gesture/math helpers live at top level with no DOM access so Node tests import them directly.

export const FEED_STEP_PX = 3;
export const TEAR_THRESHOLD_PX = 36;
const OPEN_MIN_PX = 72;
const OPEN_MAX_PX = 110;
const OPEN_RATIO = 0.36;
const OPEN_FLICK_SPEED = 0.45;
const OPEN_FLICK_MIN_PX = 36;
const CLOSE_DY_PX = -80;
const CLOSE_FLICK_SPEED = -0.45;
const CLOSE_FLICK_MIN_DY = -28;
const PULL_START_PX = 10;
const TRAIL_MS = 80;

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const PAPER_BG = '#f4f1ea';
const INK = '#111111';
const INK_DIM = '#555555';
const RULE_DASH = '#999999';
const COLOR_UNDER = '#15803d';
const COLOR_OVER = '#c81e1e';
const SCALE_MARK_SVG =
  '<svg viewBox="0 0 26 18" aria-hidden="true"><path d="M13 8 17.5 17h-9Z" opacity="0.5" /><rect x="2" y="6" width="22" height="2.4" rx="1.2" /></svg>';

export function snapFeed(px, step = FEED_STEP_PX) {
  return Math.round(px / step) * step;
}

export function calcFeedPull(rawDy, feedH) {
  if (rawDy <= 0) return 0;
  if (rawDy <= feedH) return snapFeed(rawDy);
  return Math.min(feedH + 56, feedH + (rawDy - feedH) * 0.45);
}

export function isPullOpen({ pull, feedH, speed }) {
  return pull >= Math.min(OPEN_MAX_PX, Math.max(OPEN_MIN_PX, feedH * OPEN_RATIO)) || (speed > OPEN_FLICK_SPEED && pull >= OPEN_FLICK_MIN_PX);
}

export function calcTearStretch(dy) {
  if (dy <= 0) return 0;
  return Math.round(Math.min(72, Math.pow(dy, 0.82)) / 2) * 2;
}

export function isRetractClosed({ dy, speed }) {
  return dy <= CLOSE_DY_PX || (speed < CLOSE_FLICK_SPEED && dy <= CLOSE_FLICK_MIN_DY);
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function formatNumber(n) {
  return Math.round(n).toLocaleString('en-US');
}

function trailSpeed(trail, now) {
  const first = trail[0];
  const last = trail.at(-1);
  if (!first || !last || last.t <= first.t || now - last.t >= TRAIL_MS) return 0;
  return (last.y - first.y) / (last.t - first.t);
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + ellipsis).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? text.slice(0, lo).trimEnd() + ellipsis : ellipsis;
}

function traceScallopedPaper(ctx, x, y, w, h, toothW = 12, radius = 5.5) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  const count = Math.ceil(w / toothW);
  for (let i = count - 1; i >= 0; i -= 1) {
    const cx = x + i * toothW + toothW / 2;
    ctx.lineTo(cx + radius, y + h);
    ctx.arc(cx, y + h, radius, 0, Math.PI, true);
  }
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

export async function renderReceiptPng(data) {
  const scale = 3;
  const paperW = 340;
  const outerPad = 24;
  const padX = 18;
  const topPad = 22;
  const bottomPad = 24;
  const contentW = paperW - padX * 2;
  const rowH = 22;
  const mealHeadH = 24;
  const mealGap = 6;
  const headH = 72;
  const emptyH = 52;
  const totalsRows = data.rating !== null ? 5 : 4;
  const totalsH = 12 + 8 + totalsRows * 19 + 8;

  let bodyH = 0;
  if (!data.groups.length && data.rest === 0) {
    bodyH = emptyH;
  } else {
    data.groups.forEach((group, idx) => {
      bodyH += mealHeadH + group.items.length * rowH + (idx > 0 ? mealGap : 0);
    });
    if (data.rest !== 0) bodyH += rowH + 6;
  }
  const paperH = topPad + headH + bodyH + totalsH + bottomPad;
  const totalW = paperW + outerPad * 2;
  const totalH = paperH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = totalW * scale;
  canvas.height = totalH * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Pure black frame matching Scale's OLED canvas
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, totalW, totalH);

  // Cream thermal paper with scalloped bottom edge
  const px = outerPad;
  const py = outerPad;
  ctx.save();
  traceScallopedPaper(ctx, px, py, paperW, paperH, 12, 5.5);
  ctx.fillStyle = PAPER_BG;
  ctx.fill();
  ctx.clip();

  const left = px + padX;
  const right = px + paperW - padX;
  const centerX = px + paperW / 2;
  let y = py + topPad;

  // Balance logo mark
  ctx.save();
  ctx.translate(centerX - 15, y);
  ctx.scale(30 / 26, 30 / 26);
  ctx.fillStyle = 'rgba(17, 17, 17, 0.5)';
  ctx.beginPath();
  ctx.moveTo(13, 8);
  ctx.lineTo(17.5, 17);
  ctx.lineTo(8.5, 17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(2, 6, 22, 2.4, 1.2);
  ctx.fill();
  ctx.restore();
  y += 28;

  // Title and date
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = INK;
  ctx.font = '700 18px system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif';
  ctx.fillText('Scale', centerX, y);
  y += 23;

  const mono = 'ui-monospace, "SF Mono", Menlo, monospace';
  ctx.fillStyle = INK_DIM;
  ctx.font = `500 12px ${mono}`;
  ctx.fillText(data.dateLabel, centerX, y);
  y += 20;

  // Dashed rule under header
  ctx.save();
  ctx.strokeStyle = RULE_DASH;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  ctx.restore();
  y += 10;

  // Meal groups and compact rows
  if (!data.groups.length && data.rest === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = INK_DIM;
    ctx.font = `500 13px ${mono}`;
    ctx.fillText('No food logged', centerX, y + 12);
    y += emptyH - 10;
  } else {
    data.groups.forEach((group, idx) => {
      if (idx > 0) y += mealGap;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = INK;
      ctx.font = `700 13px ${mono}`;
      ctx.textAlign = 'left';
      ctx.fillText(group.name.toUpperCase(), left, y + mealHeadH / 2);
      ctx.textAlign = 'right';
      ctx.fillText(formatNumber(group.kcal), right, y + mealHeadH / 2);
      y += mealHeadH;

      for (const item of group.items) {
        const midY = y + rowH / 2;
        ctx.font = `650 13px ${mono}`;
        ctx.fillStyle = INK;
        ctx.textAlign = 'right';
        const kcalText = formatNumber(item.kcal);
        ctx.fillText(kcalText, right, midY);

        ctx.font = `400 12px ${mono}`;
        ctx.fillStyle = INK_DIM;
        const amtX = right - 54;
        const amtText = item.amount;
        const amtW = ctx.measureText(amtText).width;
        ctx.fillText(amtText, amtX, midY);

        ctx.font = `400 13px ${mono}`;
        ctx.fillStyle = INK;
        ctx.textAlign = 'left';
        const nameMaxW = Math.max(40, contentW - 54 - amtW - 12);
        ctx.fillText(fitText(ctx, item.name, nameMaxW), left, midY);
        y += rowH;
      }
    });
    if (data.rest !== 0) {
      y += 6;
      const midY = y + rowH / 2;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = INK;
      ctx.font = `400 13px ${mono}`;
      ctx.textAlign = 'left';
      ctx.fillText('Calories typed in', left, midY);
      ctx.font = `650 13px ${mono}`;
      ctx.textAlign = 'right';
      ctx.fillText(formatNumber(data.rest), right, midY);
      y += rowH;
    }
  }

  // Totals section
  y += 10;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  y += 10;

  const drawTotalLine = (label, value, { bold = false, color = INK, size = 13 } = {}) => {
    const midY = y + 9.5;
    ctx.textBaseline = 'middle';
    ctx.font = `${bold ? 700 : 500} ${size}px ${mono}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(label, left, midY);
    ctx.textAlign = 'right';
    ctx.fillText(value, right, midY);
    y += 19;
  };

  drawTotalLine('Total', `${formatNumber(data.total)} kcal`, { bold: true, size: 15 });
  drawTotalLine('Target', formatNumber(data.target), { color: INK_DIM });
  const isOver = data.total > data.target;
  drawTotalLine(
    isOver ? 'Over' : 'Left',
    formatNumber(Math.abs(data.target - data.total)),
    { bold: true, color: isOver ? COLOR_OVER : COLOR_UNDER },
  );

  // Dashed divider before protein
  ctx.save();
  ctx.strokeStyle = RULE_DASH;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(left, y + 3);
  ctx.lineTo(right, y + 3);
  ctx.stroke();
  ctx.restore();
  y += 8;

  drawTotalLine('Protein', `${Math.round(data.protein)} g`);
  if (data.rating !== null) {
    drawTotalLine('Protein rating', data.rating.toFixed(2));
  }

  ctx.restore();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function mountReceipt(app) {
  const $ = (id) => document.getElementById(id);
  const slotBtn = $('receipt-slot-btn');
  const drawer = $('receipt-drawer');
  const bg = $('receipt-bg');
  const printer = $('receipt-printer');
  const stage = $('receipt-stage');
  const paper = $('receipt-paper');
  const body = $('receipt-body');
  const statusEl = $('receipt-status');
  const tearBtn = $('receipt-tear-btn');
  const closeBtn = $('receipt-close-btn');

  let state = 'closed'; // 'closed' | 'pulling' | 'open' | 'torn'
  let currentData = null;
  let lastExportFile = null;
  let exporting = false;
  let openPull = null;
  let openPointerId = null;
  let stageDrag = null;
  let stagePointerId = null;

  function syncSlot() {
    const data = app.getReceiptData();
    slotBtn.classList.toggle('has-food', data.hasFood);
  }

  function renderBody(data) {
    const nodes = [];
    const head = makeEl('div', 'receipt-head');
    head.innerHTML = SCALE_MARK_SVG;
    head.append(makeEl('span', 'receipt-name', 'Scale'), makeEl('span', 'receipt-date', data.dateLabel));
    nodes.push(head);

    if (!data.groups.length && data.rest === 0) {
      nodes.push(makeEl('p', 'receipt-empty', 'No food logged'));
    } else {
      for (const group of data.groups) {
        const meal = makeEl('div', 'receipt-drawer-meal');
        meal.append(makeEl('span', '', group.name), makeEl('span', '', formatNumber(group.kcal)));
        nodes.push(meal);
        for (const item of group.items) {
          const row = makeEl('div', 'receipt-drawer-row');
          row.append(
            makeEl('span', 'receipt-drawer-name', item.name),
            makeEl('span', 'receipt-drawer-amount', item.amount),
            makeEl('span', 'receipt-drawer-kcal', formatNumber(item.kcal)),
          );
          nodes.push(row);
        }
      }
      if (data.rest !== 0) {
        const row = makeEl('div', 'receipt-drawer-row is-typed');
        row.append(
          makeEl('span', 'receipt-drawer-name', 'Calories typed in'),
          makeEl('span', 'receipt-drawer-kcal', formatNumber(data.rest)),
        );
        nodes.push(row);
      }
    }

    const totals = makeEl('div', 'receipt-totals');
    const addLine = (label, value, cls = '') => {
      const line = makeEl('span', cls ? `receipt-line ${cls}` : 'receipt-line');
      line.append(makeEl('span', '', label), makeEl('span', '', value));
      totals.append(line);
    };
    addLine('Total', `${formatNumber(data.total)} kcal`, 'is-total');
    addLine('Target', formatNumber(data.target));
    const isOver = data.total > data.target;
    addLine(isOver ? 'Over' : 'Left', formatNumber(Math.abs(data.target - data.total)), isOver ? 'is-over' : 'is-under');
    const proteinLine = makeEl('span', 'receipt-line is-protein');
    proteinLine.append(makeEl('span', '', 'Protein'), makeEl('span', '', `${Math.round(data.protein)} g`));
    totals.append(proteinLine);
    if (data.rating !== null) addLine('Protein rating', data.rating.toFixed(2));
    nodes.push(totals);

    body.replaceChildren(...nodes);
  }

  function clearInlineStyles() {
    paper.style.transform = '';
    paper.style.transition = '';
    bg.style.opacity = '';
    bg.style.transition = '';
    printer.style.opacity = '';
    printer.style.transition = '';
  }

  function setHidden(hidden) {
    drawer.setAttribute('aria-hidden', hidden ? 'true' : 'false');
    drawer.inert = hidden;
  }

  function measureFeed() {
    const paperH = Math.max(200, paper.offsetHeight);
    const feedH = Math.min(paperH, Math.max(180, stage.clientHeight - 16));
    return { paperH, feedH };
  }

  function applyFeedVisual(pullPx, feedH, paperH) {
    const progress = Math.max(0, Math.min(1, pullPx / Math.max(1, feedH)));
    const y = -paperH + Math.min(feedH, pullPx) * (paperH / feedH) + Math.max(0, pullPx - feedH);
    paper.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    bg.style.opacity = (progress * 0.92).toFixed(3);
    printer.style.opacity = Math.min(1, progress * 1.4).toFixed(3);
    statusEl.textContent = isPullOpen({ pull: pullPx, feedH, speed: 0 }) ? 'READY TO PRINT' : 'PULL TO PRINT';
  }

  function prepareDrawer() {
    currentData = app.getReceiptData();
    lastExportFile = null;
    renderBody(currentData);
    stage.scrollTop = 0;
    drawer.classList.remove('is-torn');
    tearBtn.textContent = 'Tear receipt';
    statusEl.textContent = 'PULL TO PRINT';
    setHidden(false);
  }

  function open(fromPull = false) {
    if (state === 'closed') {
      prepareDrawer();
    } else if (state === 'torn') {
      drawer.classList.remove('is-torn');
      tearBtn.textContent = 'Tear receipt';
    }
    state = 'open';
    drawer.classList.remove('is-pulling');
    drawer.classList.add('is-open');
    setHidden(false);

    if (!fromPull && !app.reduceMotion()) {
      const { paperH } = measureFeed();
      paper.style.transition = 'none';
      bg.style.transition = 'none';
      printer.style.transition = 'none';
      paper.style.transform = `translate3d(0, -${paperH}px, 0)`;
      bg.style.opacity = '0';
      printer.style.opacity = '0';
      void paper.offsetHeight;
    }

    const ms = app.reduceMotion() ? 1 : fromPull ? 300 : 380;
    paper.style.transition = `transform ${ms}ms ${EASE}`;
    bg.style.transition = `opacity ${Math.min(ms, 280)}ms ease`;
    printer.style.transition = `opacity ${Math.min(ms, 240)}ms ease`;
    paper.style.transform = 'translate3d(0, 0, 0)';
    bg.style.opacity = '';
    printer.style.opacity = '';
    statusEl.textContent = 'PULL DOWN TO TEAR';
  }

  function close() {
    if (state === 'closed') return;
    const wasTorn = state === 'torn';
    const { paperH } = measureFeed();
    state = 'closed';
    drawer.classList.remove('is-open', 'is-pulling', 'is-torn');
    setHidden(true);
    tearBtn.textContent = 'Tear receipt';
    if (drawer.contains(document.activeElement)) document.activeElement.blur();

    const ms = app.reduceMotion() ? 1 : 280;
    paper.style.transition = `transform ${ms}ms ease`;
    bg.style.transition = `opacity ${ms}ms ease`;
    printer.style.transition = `opacity ${ms}ms ease`;
    paper.style.transform = wasTorn ? `translate3d(0, ${paperH + 60}px, 0) rotate(-2deg)` : `translate3d(0, -${paperH}px, 0)`;
    bg.style.opacity = '0';
    printer.style.opacity = '0';
    setTimeout(() => {
      if (state === 'closed') clearInlineStyles();
    }, ms + 30);
    app.settle?.();
  }

  async function handOverReceipt(file) {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: `Scale receipt ${currentData.day}` });
    } else {
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      app.showToast('Receipt saved.', { duration: 2600 });
    }
  }

  async function exportReceiptImage() {
    if (exporting || !currentData) return;
    exporting = true;
    let file = lastExportFile;
    try {
      if (!file) {
        const blob = await renderReceiptPng(currentData);
        if (!blob) throw new Error('Could not build receipt image');
        file = new File([blob], `Scale receipt ${currentData.day}.png`, { type: 'image/png' });
        lastExportFile = file;
      }
      await handOverReceipt(file);
    } catch (err) {
      if (err?.name === 'NotAllowedError' && file) {
        app.showToast('Your receipt is ready.', {
          duration: 0,
          action: 'Save',
          onClick: () => handOverReceipt(file).catch(() => {}),
        });
      } else if (err?.name !== 'AbortError') {
        app.showToast('Couldn’t save the receipt. Try again.', { duration: 3200 });
      }
    } finally {
      exporting = false;
    }
  }

  function tear() {
    if (state === 'closed') return;
    if (state === 'torn') {
      exportReceiptImage();
      return;
    }
    state = 'torn';
    clearInlineStyles();
    drawer.classList.add('is-torn');
    statusEl.textContent = 'TORN';
    tearBtn.textContent = 'Save image';
    exportReceiptImage();
  }

  /* Pulling down from the top bar or home page to feed out today's receipt */
  function canStartOpenPull(target, requireTopBar) {
    if (state !== 'closed' || app.isBlocked()) return false;
    if (target.closest('.sheet, #scale-dev-root, #scale-debug-log, select, #receipt-drawer')) return false;
    if (target.closest('.top-bar')) return true;
    if (requireTopBar) return false;
    return Boolean(target.closest('.home-page')) && app.stage.scrollTop <= 1;
  }

  function landOpenPull(target, x, y, t, requireTopBar = false) {
    openPull = null;
    if (!canStartOpenPull(target, requireTopBar)) return false;
    openPull = { x, y, t, isOn: false, at: 0, feedH: 300, paperH: 300, trail: [{ y, t }] };
    return true;
  }

  function moveOpenPull(x, y, t) {
    if (!openPull) return false;
    if (app.isBlocked()) {
      if (openPull.isOn) close();
      openPull = null;
      return false;
    }
    const dx = x - openPull.x;
    const dy = y - openPull.y;
    if (!openPull.isOn) {
      if (Math.hypot(dx, dy) < PULL_START_PX) return false;
      if (dy <= 0 || dy < Math.abs(dx) * 1.15) {
        openPull = null;
        return false;
      }
      openPull.isOn = true;
      state = 'pulling';
      app.cancelScrub?.();
      app.clearPress?.();
      prepareDrawer();
      drawer.classList.add('is-pulling');
      const dims = measureFeed();
      openPull.paperH = dims.paperH;
      openPull.feedH = dims.feedH;
      paper.style.transition = 'none';
      bg.style.transition = 'none';
      printer.style.transition = 'none';
    }
    openPull.trail = [...openPull.trail.filter((p) => t - p.t < TRAIL_MS), { y, t }];
    openPull.at = calcFeedPull(dy, openPull.feedH);
    applyFeedVisual(openPull.at, openPull.feedH, openPull.paperH);
    return true;
  }

  function endOpenPull(t, isCancelled = false) {
    const ended = openPull;
    openPull = null;
    if (!ended?.isOn) return;
    const speed = trailSpeed(ended.trail, t);
    app.swallowClicks?.(280);
    if (!isCancelled && isPullOpen({ pull: ended.at, feedH: ended.feedH, speed })) open(true);
    else close();
  }

  app.shell.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.changedTouches[0];
    landOpenPull(e.target, t.clientX, t.clientY, e.timeStamp, false);
  }, { passive: true });
  app.shell.addEventListener('touchmove', (e) => {
    if (!openPull) return;
    const t = e.changedTouches[0];
    if (moveOpenPull(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault();
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    app.shell.addEventListener(type, (e) => {
      if (!openPull) return;
      endOpenPull(e.timeStamp, type === 'touchcancel');
    }, { passive: true });
  }

  app.shell.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || openPointerId !== null) return;
    if (e.target.closest('button:not(#receipt-slot-btn)')) return;
    if (!landOpenPull(e.target, e.clientX, e.clientY, e.timeStamp, true)) return;
    openPointerId = e.pointerId;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== openPointerId) return;
    moveOpenPull(e.clientX, e.clientY, e.timeStamp);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => {
      if (e.pointerId !== openPointerId) return;
      openPointerId = null;
      endOpenPull(e.timeStamp, type === 'pointercancel');
    });
  }

  /* Open-drawer gestures: pull down at top to tear, swipe up at bottom to retract */
  function landStageDrag(x, y, t) {
    stageDrag = null;
    if (state !== 'open' && state !== 'torn') return false;
    stageDrag = {
      x,
      y,
      t,
      mode: null, // 'tear' | 'retract'
      dy: 0,
      stretch: 0,
      atTop: stage.scrollTop <= 1,
      atBottom: stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 2,
      trail: [{ y, t }],
    };
    return true;
  }

  function moveStageDrag(x, y, t) {
    if (!stageDrag) return false;
    const dx = x - stageDrag.x;
    const dy = y - stageDrag.y;
    if (!stageDrag.mode) {
      if (Math.hypot(dx, dy) < PULL_START_PX) return false;
      if (Math.abs(dy) < Math.abs(dx) * 1.15) {
        stageDrag = null;
        return false;
      }
      if (dy > 0 && state === 'open' && stageDrag.atTop) {
        stageDrag.mode = 'tear';
      } else if (dy < 0 && stageDrag.atBottom) {
        stageDrag.mode = 'retract';
      } else {
        stageDrag = null;
        return false;
      }
      paper.style.transition = 'none';
      bg.style.transition = 'none';
    }
    stageDrag.dy = dy;
    stageDrag.trail = [...stageDrag.trail.filter((p) => t - p.t < TRAIL_MS), { y, t }];
    if (stageDrag.mode === 'tear') {
      stageDrag.stretch = calcTearStretch(dy);
      paper.style.transform = `translate3d(0, ${stageDrag.stretch}px, 0)`;
      statusEl.textContent = stageDrag.stretch >= TEAR_THRESHOLD_PX ? 'RELEASE TO TEAR' : 'PULL DOWN TO TEAR';
    } else {
      const base = state === 'torn' ? 26 : 0;
      const rot = state === 'torn' ? ' rotate(-2deg) scale(0.96)' : '';
      paper.style.transform = `translate3d(0, ${(base + dy).toFixed(1)}px, 0)${rot}`;
      const fade = Math.max(0.15, 1 - Math.abs(dy) / 280);
      bg.style.opacity = fade.toFixed(3);
    }
    return true;
  }

  function endStageDrag(t, isCancelled = false) {
    const ended = stageDrag;
    stageDrag = null;
    if (!ended?.mode) return;
    const speed = trailSpeed(ended.trail, t);
    if (ended.mode === 'tear') {
      if (!isCancelled && ended.stretch >= TEAR_THRESHOLD_PX) {
        tear();
      } else {
        paper.style.transition = `transform ${app.reduceMotion() ? 1 : 280}ms ${EASE}`;
        paper.style.transform = 'translate3d(0, 0, 0)';
        statusEl.textContent = 'PULL DOWN TO TEAR';
      }
    } else if (!isCancelled && isRetractClosed({ dy: ended.dy, speed })) {
      close();
    } else {
      const ms = app.reduceMotion() ? 1 : 260;
      paper.style.transition = `transform ${ms}ms ${EASE}`;
      bg.style.transition = `opacity ${ms}ms ease`;
      paper.style.transform = state === 'torn' ? '' : 'translate3d(0, 0, 0)';
      bg.style.opacity = '';
    }
  }

  stage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || e.target.closest('button')) return;
    const t = e.changedTouches[0];
    landStageDrag(t.clientX, t.clientY, e.timeStamp);
  }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (!stageDrag) return;
    const t = e.changedTouches[0];
    if (moveStageDrag(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault();
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    stage.addEventListener(type, (e) => {
      if (!stageDrag) return;
      endStageDrag(e.timeStamp, type === 'touchcancel');
    }, { passive: true });
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || stagePointerId !== null || e.target.closest('button')) return;
    if (!landStageDrag(e.clientX, e.clientY, e.timeStamp)) return;
    stagePointerId = e.pointerId;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stagePointerId) return;
    moveStageDrag(e.clientX, e.clientY, e.timeStamp);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (e) => {
      if (e.pointerId !== stagePointerId) return;
      stagePointerId = null;
      endStageDrag(e.timeStamp, type === 'pointercancel');
    });
  }

  slotBtn.addEventListener('click', () => {
    if (app.isSwallowed?.()) return;
    if (state === 'closed') open(false);
  });
  bg.addEventListener('click', close);
  closeBtn.addEventListener('click', close);
  tearBtn.addEventListener('click', tear);

  return {
    open: () => open(false),
    close,
    isOpen: () => state !== 'closed',
    syncSlot,
    renderReceiptPng,
  };
}
