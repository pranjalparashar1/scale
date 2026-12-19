import {
  DEFAULT_SETTINGS,
  addDays,
  buildCalendarMonth,
  buildWeightSeries,
  computeAccountabilityStats,
  formatAxisDate,
  formatCalorieDelta,
  formatCalories,
  formatCompactCalories,
  formatDateKey,
  formatShortDate,
  formatWeight,
  formatWeightDelta,
  formatWeightValue,
  fromDisplayWeight,
  generateDemoEntries,
  getPromptFocus,
  parseImportedState,
  roundTo,
  sanitizeSettings,
  serializeState,
  toDisplayWeight,
  upsertEntry,
} from './scale-core.js';

const APP_VERSION = '1.1.4';
const APP_BUILD = '__BUILD__';
const BUILD_TAG = APP_BUILD.startsWith('__') ? 'dev' : APP_BUILD;
const STORAGE_KEY = 'scale.v1.state';
const UPDATING_KEY = 'scale.v1.updating';
const RELOAD_GUARD_KEY = 'scale.v1.reloadedAt';
const DEV_STORAGE_KEY = 'scale.dev';

const LOOK_BG = {
  classic: '#000000',
  night: '#000000',
  retro: '#141414',
};

const RANGE_OPTIONS = [14, 30, 90];
const LOOK_OPTIONS = ['classic', 'night', 'retro'];

let lastError = null;
let storageWarned = false;
let uiTestActive = false;
let devModeInstance = null;
let devModeLoading = false;
let debugLogInstance = null;
let pendingSwReload = false;
let swallowClicksUntil = 0;

/* DOM refs */
const $ = (id) => document.getElementById(id);

const els = {
  metaTheme: $('meta-theme-color'),
  toast: $('toast'),
  brandTrigger: $('brand-trigger'),
  demoPill: $('demo-pill'),
  demoExitBtn: $('demo-exit-btn'),
  settingsBtn: $('settings-btn'),
  heroWeight: $('hero-weight'),
  heroDelta: $('hero-delta'),
  heroSub: $('hero-sub'),
  rangeSeg: document.querySelector('.seg-range'),
  rangeBtns: Array.from(document.querySelectorAll('.seg-range .seg-btn')),
  chartWrap: $('chart-wrap'),
  chartSvg: $('weight-chart'),
  chartEmpty: $('chart-empty'),
  previewDemoBtn: $('preview-demo-btn'),
  axisStart: $('axis-start'),
  axisEnd: $('axis-end'),
  accountabilityLine: $('accountability-line'),
  prevMonthBtn: $('prev-month-btn'),
  nextMonthBtn: $('next-month-btn'),
  monthTitle: $('month-title'),
  statsStrip: $('stats-strip'),
  statAdherence: $('stat-adherence'),
  statBalance: $('stat-balance'),
  statStreak: $('stat-streak'),
  calendarGrid: $('calendar-grid'),
  dayInspector: $('day-inspector'),
  inspectorDate: $('inspector-date'),
  inspectorValues: $('inspector-values'),
  inspectorEditBtn: $('inspector-edit-btn'),
  inspectorCloseBtn: $('inspector-close-btn'),
  dockWeightBtn: $('dock-weight-btn'),
  dockWeightVal: $('dock-weight-val'),
  dockCalBtn: $('dock-cal-btn'),
  dockCalVal: $('dock-cal-val'),
  backdrop: $('sheet-backdrop'),
  logSheet: $('log-sheet'),
  logSheetTitle: $('log-sheet-title'),
  logSheetClose: $('log-sheet-close'),
  sheetPrevDay: $('sheet-prev-day'),
  sheetNextDay: $('sheet-next-day'),
  sheetDateLabel: $('sheet-date-label'),
  modeSeg: document.querySelector('.seg-mode'),
  tabWeight: $('tab-weight'),
  tabCalories: $('tab-calories'),
  paneWeight: $('pane-weight'),
  paneCalories: $('pane-calories'),
  weightInput: $('weight-input'),
  weightInputUnit: $('weight-input-unit'),
  calInput: $('cal-input'),
  budgetMeterFill: $('budget-meter-fill'),
  budgetMeterLabel: $('budget-meter-label'),
  sheetClearBtn: $('sheet-clear-btn'),
  sheetSaveBtn: $('sheet-save-btn'),
  settingsSheet: $('settings-sheet'),
  settingsCloseBtn: $('settings-close-btn'),
  targetDec: $('target-dec'),
  targetInc: $('target-inc'),
  targetInput: $('target-input'),
  unitSeg: document.querySelector('.seg-unit'),
  unitBtns: Array.from(document.querySelectorAll('.seg-unit .seg-btn')),
  lookSeg: document.querySelector('.seg-look'),
  lookBtns: Array.from(document.querySelectorAll('.seg-look .seg-btn')),
  toggleDemoBtn: $('toggle-demo-btn'),
  exportBtn: $('export-btn'),
  importBtn: $('import-btn'),
  importFile: $('import-file'),
  resetAllBtn: $('reset-all-btn'),
  settingsVersion: $('settings-version'),
};

/* Lightweight Haptics (Android vibrate; iOS relies on 120Hz GPU spring without hidden input hacks) */
function triggerHaptic() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  } catch {
    // Ignore unsupported haptic environments
  }
}

/* Defensive viewport scroll reset for iOS standalone PWA */
function resetViewportScroll() {
  if (window.scrollX !== 0 || window.scrollY !== 0) {
    window.scrollTo(0, 0);
  }
}
window.addEventListener('pageshow', resetViewportScroll);
window.addEventListener('focusout', () => setTimeout(resetViewportScroll, 60));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') resetViewportScroll();
});
resetViewportScroll();

/* Calm Toast */
let toastTimer = 0;
let toastAction = null;

function hideToast() {
  if (!els.toast) return;
  els.toast.classList.remove('is-visible');
  toastAction = null;
  els.toast.classList.remove('is-actionable');
  setTimeout(() => {
    if (!els.toast.classList.contains('is-visible')) {
      els.toast.hidden = true;
    }
  }, 220);
}

function showToast(message, { duration = 2600, onClick = null } = {}) {
  if (!els.toast) return;
  clearTimeout(toastTimer);
  toastAction = onClick;
  els.toast.textContent = message;
  els.toast.classList.toggle('is-actionable', Boolean(onClick));
  els.toast.hidden = false;
  requestAnimationFrame(() => els.toast.classList.add('is-visible'));
  if (duration > 0) {
    toastTimer = setTimeout(hideToast, duration);
  }
}

els.toast?.addEventListener('click', () => {
  const fn = toastAction;
  hideToast();
  if (fn) fn();
});

/* Global Error Net */
function reportRuntimeError(err) {
  lastError = String(err?.message || err || 'Unknown error');
  showToast('Something went off. Tap to reload.', {
    duration: 0,
    onClick: () => window.location.reload(),
  });
}

window.addEventListener('error', (e) => {
  reportRuntimeError(e.error || e.message);
});

window.addEventListener('unhandledrejection', (e) => {
  reportRuntimeError(e.reason);
});

/* Clear opacity-only update curtain once booted */
try {
  if (localStorage.getItem(UPDATING_KEY) === '1') {
    localStorage.removeItem(UPDATING_KEY);
    requestAnimationFrame(() => {
      delete document.documentElement.dataset.updating;
    });
  }
} catch {
  // Ignore
}

/* Persistence */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { settings: { ...DEFAULT_SETTINGS }, entries: {} };
    const parsed = JSON.parse(raw);
    return {
      settings: sanitizeSettings(parsed?.settings),
      entries: parsed?.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
    };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, entries: {} };
  }
}

function saveState(state) {
  if (uiTestActive) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    if (!storageWarned) {
      storageWarned = true;
      showToast('Couldn’t save locally — check storage space.', { duration: 4000 });
    }
  }
}

const persisted = loadState();
let demoMode = false;
let demoEntries = null;

const today = new Date();
const todayKey = formatDateKey(today);

let viewYear = today.getFullYear();
let viewMonth = today.getMonth();
let selectedDateKey = null;
let scrubbedIndex = null;
let currentSeries = null;
let swRegistration = null;

// Sheet state
let activeSheet = null; // 'log' | 'settings' | null
let logSheetMode = 'weight'; // 'weight' | 'calories'
let logSheetDateKey = todayKey;
let resetArmed = false;

if (els.settingsVersion) {
  els.settingsVersion.textContent = `Scale v${APP_VERSION} · ${BUILD_TAG}`;
}

function getDiagnosticsState() {
  return {
    version: APP_VERSION,
    build: BUILD_TAG,
    look: persisted.settings.look,
    unit: persisted.settings.unit,
    rangeDays: persisted.settings.rangeDays,
    calorieTarget: persisted.settings.calorieTarget,
    entryCount: Object.keys(persisted.entries).length,
    demoMode,
    uiTestActive,
    activeSheet,
  };
}

window.SCALE = {
  version: APP_VERSION,
  build: BUILD_TAG,
  get lastError() {
    return lastError;
  },
  getState: getDiagnosticsState,
};

function getActiveEntries() {
  if (demoMode) {
    if (!demoEntries) {
      demoEntries = generateDemoEntries(todayKey, persisted.settings.calorieTarget);
    }
    return demoEntries;
  }
  return persisted.entries;
}

function guardDomainMutation(actionLabel) {
  if (!uiTestActive) return false;
  devModeInstance?.showBlocked(actionLabel);
  return true;
}

function applyLook(look) {
  document.documentElement.className = `look-${look}`;
  if (els.metaTheme) {
    els.metaTheme.setAttribute('content', LOOK_BG[look] || '#000000');
  }
  const idx = Math.max(0, LOOK_OPTIONS.indexOf(look));
  els.lookSeg.dataset.active = String(idx);
  els.lookBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
}

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function renderHeroReadout(series, activeIndex = null) {
  const { unit, calorieTarget } = persisted.settings;
  if (activeIndex !== null && series.days[activeIndex]) {
    const day = series.days[activeIndex];
    els.heroWeight.textContent = day.weightKg !== null ? formatWeight(day.weightKg, unit) : '—';
    els.heroDelta.hidden = true;

    const parts = [formatShortDate(day.dateKey)];
    if (day.trendKg !== null) {
      parts.push(`Trend ${formatWeightValue(day.trendKg, unit)}`);
    }
    if (day.calories !== null) {
      const diff = day.calories - calorieTarget;
      parts.push(`${formatCalories(day.calories)} kcal (${formatCalorieDelta(diff)})`);
    } else {
      parts.push('No calories logged');
    }
    els.heroSub.textContent = parts.join(' · ');
    return;
  }

  if (series.latestWeightKg === null) {
    els.heroWeight.textContent = '—';
    els.heroDelta.hidden = true;
    els.heroSub.textContent = 'Log your morning weight to start your trend';
    return;
  }

  els.heroWeight.textContent = formatWeight(series.latestWeightKg, unit);
  if (series.weekDeltaKg !== null) {
    els.heroDelta.hidden = false;
    els.heroDelta.textContent = `${formatWeightDelta(series.weekDeltaKg, unit)} · 7d`;
    els.heroDelta.classList.toggle('is-down', series.weekDeltaKg < -0.05);
    els.heroDelta.classList.toggle('is-up', series.weekDeltaKg > 0.05);
  } else {
    els.heroDelta.hidden = true;
  }

  const trendText = series.latestTrendKg !== null
    ? `7d trend ${formatWeight(series.latestTrendKg, unit)}`
    : '';
  const latestLabel = series.latestKey === todayKey ? 'Today' : formatShortDate(series.latestKey);
  els.heroSub.textContent = trendText ? `${trendText} · Last ${latestLabel}` : `Last logged ${latestLabel}`;
}

function renderWeightChart(series) {
  currentSeries = series;
  const { unit } = persisted.settings;
  const svg = els.chartSvg;
  const W = 360;
  const padL = 6;
  const padR = 38;
  const padT = 10;
  const plotBottom = 98;
  const pulseY = 117;
  const plotW = W - padL - padR;
  const plotH = plotBottom - padT;

  els.axisStart.textContent = formatAxisDate(series.startKey);
  els.axisEnd.textContent = series.endDateKey === todayKey ? 'Today' : formatAxisDate(series.endDateKey);

  const hasAnyWeight = series.loggedWeightCount > 0;
  els.chartEmpty.hidden = hasAnyWeight;

  const n = series.days.length;
  const xFor = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const yFor = (kg) => {
    const ratio = (kg - series.minKg) / (series.maxKg - series.minKg || 1);
    return plotBottom - ratio * plotH;
  };

  const parts = [];

  // Horizontal grid lines & right-aligned tabular labels
  const ticks = [series.maxKg, (series.maxKg + series.minKg) / 2, series.minKg];
  for (const val of ticks) {
    const y = yFor(val);
    parts.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1" />`,
    );
    if (hasAnyWeight) {
      parts.push(
        `<text x="${W - 2}" y="${(y + 3.2).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="9.5" font-variant-numeric="tabular-nums" data-part="Weight Axis Label">${formatWeightValue(val, unit)}</text>`,
      );
    }
  }

  // Subtle divider above calorie pulse strip
  parts.push(
    `<line x1="${padL}" y1="${(pulseY - 10).toFixed(1)}" x2="${W - padR}" y2="${(pulseY - 10).toFixed(1)}" stroke="var(--border)" stroke-width="1" stroke-dasharray="2 3" />`,
  );

  // Raw weight points & trend points
  const rawPts = [];
  const trendPts = [];
  series.days.forEach((d, i) => {
    const x = xFor(i);
    if (d.weightKg !== null) rawPts.push({ x, y: yFor(d.weightKg), i });
    if (d.trendKg !== null) trendPts.push({ x, y: yFor(d.trendKg), i });
  });

  if (rawPts.length > 1) {
    const rawLine = rawPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    parts.push(
      `<polyline points="${rawLine}" fill="none" stroke="var(--text-muted)" stroke-opacity="0.45" stroke-width="1.1" stroke-linejoin="round" data-part="Raw Weight Line" />`,
    );
  }

  // Trend line (smooth cubic Bezier)
  if (trendPts.length > 1) {
    const trendD = buildSmoothPath(trendPts);
    parts.push(
      `<path d="${trendD}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" data-part="Weight Trend Curve" />`,
    );
  }

  // Raw weigh-in dots
  const dotR = n > 45 ? 1.6 : 2.5;
  for (const p of rawPts) {
    parts.push(
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${dotR}" fill="var(--surface)" stroke="var(--text-dim)" stroke-width="1.3" data-part="Daily Weigh-In Dot" />`,
    );
  }

  // Aligned Calorie Pulse Strip along the foot of the graph
  const beadR = n > 45 ? 1.6 : n > 20 ? 2.4 : 3.2;
  parts.push('<g data-part="Calorie Pulse Strip">');
  series.days.forEach((d, i) => {
    const x = xFor(i);
    if (d.calorieStatus === 'on') {
      parts.push(
        `<circle cx="${x.toFixed(1)}" cy="${pulseY}" r="${beadR}" fill="var(--ok)" />`,
      );
    } else if (d.calorieStatus === 'over') {
      parts.push(
        `<rect x="${(x - beadR).toFixed(1)}" y="${(pulseY - beadR * 1.4).toFixed(1)}" width="${(beadR * 2).toFixed(1)}" height="${(beadR * 2.8).toFixed(1)}" rx="${(beadR * 0.6).toFixed(1)}" fill="var(--over)" />`,
      );
    } else {
      parts.push(
        `<circle cx="${x.toFixed(1)}" cy="${pulseY}" r="${Math.max(1.1, beadR * 0.55).toFixed(1)}" fill="var(--text-muted)" fill-opacity="0.35" />`,
      );
    }
  });
  parts.push('</g>');

  // Highlight active scrubbed or selected day
  let highlightIdx = scrubbedIndex;
  if (highlightIdx === null && selectedDateKey) {
    const found = series.days.findIndex((d) => d.dateKey === selectedDateKey);
    if (found !== -1) highlightIdx = found;
  }

  if (highlightIdx !== null && series.days[highlightIdx]) {
    const d = series.days[highlightIdx];
    const x = xFor(highlightIdx);
    parts.push(
      `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${pulseY + 7}" stroke="var(--accent)" stroke-width="1.2" stroke-opacity="0.7" />`,
    );
    if (d.weightKg !== null) {
      const y = yFor(d.weightKg);
      parts.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.8" />`,
      );
    }
  }

  svg.innerHTML = parts.join('');
  renderHeroReadout(series, highlightIdx);
}

function renderCalendar() {
  const entries = getActiveEntries();
  const { calorieTarget, unit } = persisted.settings;
  const stats = computeAccountabilityStats(entries, todayKey, calorieTarget);
  const cal = buildCalendarMonth(entries, viewYear, viewMonth, todayKey, calorieTarget);

  els.monthTitle.textContent = cal.title;
  const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();
  els.nextMonthBtn.disabled = isCurrentMonth;

  els.accountabilityLine.textContent = `Target ${formatCalories(calorieTarget)} · ${cal.summary.onTargetDays}/${cal.summary.loggedDays} on target`;

  // 7-day accountability strip
  els.statAdherence.textContent = stats.loggedCount > 0 ? `${stats.onTargetCount}/${stats.loggedCount}` : '—';
  els.statAdherence.className = 'stat-value';
  if (stats.loggedCount > 0) {
    els.statAdherence.classList.add(stats.onTargetCount / stats.loggedCount >= 0.7 ? 'is-ok' : 'is-over');
  }

  if (stats.loggedCount > 0) {
    els.statBalance.textContent = `${formatCalorieDelta(stats.netBalance)} kcal`;
    els.statBalance.className = `stat-value ${stats.netBalance <= 0 ? 'is-ok' : 'is-over'}`;
  } else {
    els.statBalance.textContent = '—';
    els.statBalance.className = 'stat-value';
  }

  els.statStreak.textContent = stats.loggingStreak > 0 ? `${stats.loggingStreak}d` : '0d';
  els.statStreak.className = `stat-value ${stats.loggingStreak >= 3 ? 'is-ok' : ''}`;

  // Render grid cells
  const frag = document.createDocumentFragment();
  for (const cell of cal.cells) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-cell';
    btn.dataset.date = cell.dateKey;
    btn.dataset.part = 'Calendar Day Tile';
    if (!cell.inMonth) btn.classList.add('is-outside');
    if (cell.isFuture) {
      btn.classList.add('is-future');
      btn.disabled = true;
    }
    if (cell.isToday) btn.classList.add('is-today');
    if (cell.status === 'on') btn.classList.add('status-on');
    if (cell.status === 'over') btn.classList.add('status-over');
    if (cell.dateKey === selectedDateKey) btn.classList.add('is-selected');

    const daySpan = document.createElement('span');
    daySpan.className = 'cal-day-num';
    daySpan.textContent = String(cell.dayNumber);
    btn.appendChild(daySpan);

    if (cell.calories !== null) {
      const kcalSpan = document.createElement('span');
      kcalSpan.className = 'cal-kcal';
      kcalSpan.textContent = formatCompactCalories(cell.calories);
      btn.appendChild(kcalSpan);

      const bar = document.createElement('span');
      bar.className = 'cal-bar';
      const fill = document.createElement('span');
      fill.className = 'cal-bar-fill';
      fill.style.transform = `scaleX(${Math.min(1, Math.max(0, cell.ratio)).toFixed(3)})`;
      bar.appendChild(fill);
      btn.appendChild(bar);
    } else if (cell.inMonth && !cell.isFuture && !cell.isToday) {
      const dot = document.createElement('span');
      dot.className = 'cal-missed-dot';
      dot.setAttribute('aria-hidden', 'true');
      btn.appendChild(dot);
    }

    btn.setAttribute(
      'aria-label',
      `${formatShortDate(cell.dateKey)}, ${cell.calories !== null ? `${formatCalories(cell.calories)} kcal` : 'not logged'}`,
    );
    frag.appendChild(btn);
  }
  els.calendarGrid.replaceChildren(frag);

  // Selected day inspector swaps in-place with Stats Strip (zero layout shift)
  if (selectedDateKey) {
    const entry = entries[selectedDateKey];
    els.statsStrip.hidden = true;
    els.dayInspector.hidden = false;
    els.inspectorDate.textContent =
      selectedDateKey === todayKey
        ? `Today · ${formatShortDate(selectedDateKey)}`
        : formatShortDate(selectedDateKey);
    const pieces = [];
    if (typeof entry?.weightKg === 'number') {
      pieces.push(formatWeight(entry.weightKg, unit));
    } else {
      pieces.push('No weight');
    }
    if (typeof entry?.calories === 'number') {
      const diff = entry.calories - calorieTarget;
      pieces.push(`${formatCalories(entry.calories)} kcal (${formatCalorieDelta(diff)})`);
    } else {
      pieces.push('No calories');
    }
    els.inspectorValues.textContent = pieces.join(' · ');
    els.inspectorEditBtn.textContent = demoMode ? 'Preview' : 'Edit';
    els.inspectorEditBtn.disabled = demoMode;
  } else {
    els.dayInspector.hidden = true;
    els.statsStrip.hidden = false;
  }
}

function renderDock() {
  const entries = getActiveEntries();
  const todayEntry = entries[todayKey];
  const { unit, calorieTarget } = persisted.settings;
  const focus = getPromptFocus(new Date(), todayEntry);

  if (typeof todayEntry?.weightKg === 'number') {
    els.dockWeightVal.textContent = `${formatWeight(todayEntry.weightKg, unit)} ✓`;
  } else {
    els.dockWeightVal.textContent = 'Log weight';
  }

  if (typeof todayEntry?.calories === 'number') {
    const diff = todayEntry.calories - calorieTarget;
    els.dockCalVal.textContent = `${formatCalories(todayEntry.calories)} (${formatCalorieDelta(diff)})`;
  } else {
    els.dockCalVal.textContent = 'Log calories';
  }

  els.dockWeightBtn.classList.toggle('is-primed', !demoMode && focus === 'weight');
  els.dockCalBtn.classList.toggle('is-primed', !demoMode && focus === 'calories');
}

function renderAll() {
  const { look, rangeDays, unit, calorieTarget } = persisted.settings;
  applyLook(look);

  els.demoPill.hidden = !demoMode;
  els.demoExitBtn.hidden = !demoMode;
  els.toggleDemoBtn.textContent = demoMode ? 'Turn off' : 'Turn on';

  const rangeIdx = Math.max(0, RANGE_OPTIONS.indexOf(rangeDays));
  els.rangeSeg.dataset.active = String(rangeIdx);
  els.rangeBtns.forEach((btn, i) => {
    btn.classList.toggle('is-active', i === rangeIdx);
    btn.setAttribute('aria-pressed', String(i === rangeIdx));
  });

  const unitIdx = unit === 'lb' ? 1 : 0;
  els.unitSeg.dataset.active = String(unitIdx);
  els.unitBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === unitIdx));
  els.targetInput.value = String(calorieTarget);

  const entries = getActiveEntries();
  const series = buildWeightSeries(entries, todayKey, rangeDays, calorieTarget);
  renderWeightChart(series);
  renderCalendar();
  renderDock();
  devModeInstance?.refresh();
}

/* Sheet Controls (Pre-Laid-Out Instant Open + Interactive Drag-to-Dismiss) */
function clearSheetDragInline(sheetEl) {
  sheetEl.classList.remove('is-dragging');
  sheetEl.style.transform = '';
  els.backdrop.classList.remove('is-dragging');
  els.backdrop.style.opacity = '';
}

function openSheet(which) {
  activeSheet = which;
  const sheetEl = which === 'log' ? els.logSheet : els.settingsSheet;
  const otherEl = which === 'log' ? els.settingsSheet : els.logSheet;

  clearSheetDragInline(otherEl);
  otherEl.classList.remove('is-open');
  otherEl.setAttribute('aria-hidden', 'true');
  otherEl.inert = true;

  clearSheetDragInline(sheetEl);
  sheetEl.inert = false;
  sheetEl.setAttribute('aria-hidden', 'false');
  els.backdrop.setAttribute('aria-hidden', 'false');
  els.backdrop.classList.add('is-open');
  sheetEl.classList.add('is-open');
}

function triggerPendingReload() {
  if (!pendingSwReload || activeSheet) return;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (Date.now() - last < 10000) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    localStorage.setItem(UPDATING_KEY, '1');
  } catch {
    // Ignore
  }
  pendingSwReload = false;
  window.location.reload();
}

function closeSheets() {
  if (!activeSheet) return;
  swallowClicksUntil = performance.now() + 280;
  resetArmed = false;
  els.resetAllBtn.textContent = 'Erase all logged data';
  clearSheetDragInline(els.logSheet);
  clearSheetDragInline(els.settingsSheet);
  els.backdrop.classList.remove('is-open');
  els.backdrop.setAttribute('aria-hidden', 'true');
  els.logSheet.classList.remove('is-open');
  els.logSheet.setAttribute('aria-hidden', 'true');
  els.logSheet.inert = true;
  els.settingsSheet.classList.remove('is-open');
  els.settingsSheet.setAttribute('aria-hidden', 'true');
  els.settingsSheet.inert = true;
  if (document.activeElement && (els.logSheet.contains(document.activeElement) || els.settingsSheet.contains(document.activeElement))) {
    document.activeElement.blur();
  }
  activeSheet = null;
  if (pendingSwReload) {
    setTimeout(triggerPendingReload, 240);
  }
}

/* Interactive Swipe-to-Dismiss on Sheet Handle & Header */
function attachSheetDrag(sheetEl) {
  let drag = null;

  sheetEl.addEventListener('pointerdown', (e) => {
    if (!sheetEl.classList.contains('is-open')) return;
    const inGrabZone = e.target.closest('.sheet-handle') || e.target.closest('.sheet-top');
    if (!inGrabZone) return;
    if (e.target.closest('button, input, a')) return;

    const height = sheetEl.getBoundingClientRect().height || 360;
    drag = {
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastT: performance.now(),
      vy: 0,
      dy: 0,
      height,
      started: false,
    };
    sheetEl.setPointerCapture(e.pointerId);
  });

  sheetEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const rawDy = e.clientY - drag.startY;
    if (!drag.started && Math.abs(rawDy) < 4) return;
    if (!drag.started) {
      drag.started = true;
      sheetEl.classList.add('is-dragging');
      els.backdrop.classList.add('is-dragging');
    }

    const now = performance.now();
    const dt = Math.max(1, now - drag.lastT);
    drag.vy = (e.clientY - drag.lastY) / dt;
    drag.lastY = e.clientY;
    drag.lastT = now;

    // 1:1 downward tracking; tactile rubber-band resistance upward
    const dy = rawDy >= 0 ? rawDy : -Math.min(18, Math.pow(Math.abs(rawDy), 0.72));
    drag.dy = dy;
    sheetEl.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;

    const progress = Math.max(0, Math.min(1, dy / drag.height));
    els.backdrop.style.opacity = String((1 - progress * 0.85).toFixed(3));
  });

  function endDrag(e) {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
    const { started, dy, vy, height } = drag;
    drag = null;
    if (!started) return;

    const shouldDismiss = dy > Math.min(110, height * 0.28) || (dy > 24 && vy > 0.45);
    clearSheetDragInline(sheetEl);
    if (shouldDismiss) {
      closeSheets();
    }
  }

  sheetEl.addEventListener('pointerup', endDrag);
  sheetEl.addEventListener('pointercancel', endDrag);
}

attachSheetDrag(els.logSheet);
attachSheetDrag(els.settingsSheet);

function getLatestLoggedWeightKg() {
  const keys = Object.keys(persisted.entries)
    .filter((k) => typeof persisted.entries[k]?.weightKg === 'number')
    .sort();
  return keys.length > 0 ? persisted.entries[keys[keys.length - 1]].weightKg : null;
}

function updateBudgetMeter() {
  const target = persisted.settings.calorieTarget;
  const val = Number(els.calInput.value.replace(/[^\d]/g, ''));
  if (!Number.isFinite(val) || els.calInput.value.trim() === '') {
    els.budgetMeterFill.style.transform = 'scaleX(0)';
    els.budgetMeterFill.classList.remove('is-over');
    els.budgetMeterLabel.textContent = `Target ${formatCalories(target)} kcal`;
    return;
  }
  const ratio = Math.min(1, Math.max(0, val / target));
  const diff = val - target;
  els.budgetMeterFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
  els.budgetMeterFill.classList.toggle('is-over', diff > 0);
  if (diff <= 0) {
    els.budgetMeterLabel.textContent = `${formatCalories(Math.abs(diff))} kcal under target (${formatCalories(target)})`;
  } else {
    els.budgetMeterLabel.textContent = `${formatCalories(diff)} kcal over target (${formatCalories(target)})`;
  }
}

function syncLogSheetFields() {
  const { unit } = persisted.settings;
  const entry = persisted.entries[logSheetDateKey];
  const latestKg = getLatestLoggedWeightKg();

  els.sheetDateLabel.textContent =
    logSheetDateKey === todayKey
      ? 'Today'
      : logSheetDateKey === addDays(todayKey, -1)
        ? 'Yesterday'
        : formatShortDate(logSheetDateKey);
  els.sheetNextDay.disabled = logSheetDateKey >= todayKey;

  els.weightInputUnit.textContent = unit;
  const placeholderWeight = latestKg !== null ? formatWeightValue(latestKg, unit) : unit === 'lb' ? '165.0' : '74.0';
  els.weightInput.placeholder = placeholderWeight;
  els.weightInput.value = typeof entry?.weightKg === 'number' ? formatWeightValue(entry.weightKg, unit) : '';

  els.calInput.placeholder = String(persisted.settings.calorieTarget);
  els.calInput.value = typeof entry?.calories === 'number' ? String(entry.calories) : '';
  updateBudgetMeter();
}

function setLogSheetMode(mode) {
  logSheetMode = mode;
  const isWeight = mode === 'weight';
  els.modeSeg.dataset.active = isWeight ? '0' : '1';
  els.tabWeight.classList.toggle('is-active', isWeight);
  els.tabCalories.classList.toggle('is-active', !isWeight);
  els.tabWeight.setAttribute('aria-selected', String(isWeight));
  els.tabCalories.setAttribute('aria-selected', String(!isWeight));
  els.paneWeight.hidden = !isWeight;
  els.paneCalories.hidden = isWeight;
  els.logSheetTitle.textContent = isWeight ? 'Morning weight' : 'Night calories';
}

function openLogSheet(mode, dateKey = todayKey) {
  if (demoMode) {
    demoMode = false;
    selectedDateKey = null;
  }
  logSheetDateKey = dateKey;
  setLogSheetMode(mode);
  syncLogSheetFields();
  openSheet('log');
  setTimeout(() => {
    const input = mode === 'weight' ? els.weightInput : els.calInput;
    input.focus();
  }, 160);
}

function shakeElement(el) {
  el.classList.remove('is-shaking');
  void el.offsetWidth;
  el.classList.add('is-shaking');
}

function commitLogSheet() {
  if (guardDomainMutation(logSheetMode === 'weight' ? 'Save morning weight' : 'Save night calories')) {
    closeSheets();
    return;
  }
  const { unit } = persisted.settings;
  if (logSheetMode === 'weight') {
    const raw = els.weightInput.value.trim().replace(',', '.');
    if (raw === '') {
      shakeElement(els.weightInput);
      return;
    }
    const parsed = Number(raw);
    const kg = fromDisplayWeight(parsed, unit);
    if (kg === null || kg < 20 || kg > 400) {
      shakeElement(els.weightInput);
      return;
    }
    persisted.entries = upsertEntry(persisted.entries, logSheetDateKey, { weightKg: kg });
  } else {
    const raw = els.calInput.value.trim().replace(/[^\d]/g, '');
    if (raw === '') {
      shakeElement(els.calInput);
      return;
    }
    const kcal = Number(raw);
    if (!Number.isFinite(kcal) || kcal < 0 || kcal > 25000) {
      shakeElement(els.calInput);
      return;
    }
    persisted.entries = upsertEntry(persisted.entries, logSheetDateKey, { calories: kcal });
  }
  saveState(persisted);
  selectedDateKey = logSheetDateKey;
  closeSheets();
  renderAll();
}

function clearLogSheetField() {
  if (guardDomainMutation(logSheetMode === 'weight' ? 'Clear weight entry' : 'Clear calories entry')) {
    closeSheets();
    return;
  }
  if (logSheetMode === 'weight') {
    persisted.entries = upsertEntry(persisted.entries, logSheetDateKey, { weightKg: null });
    els.weightInput.value = '';
  } else {
    persisted.entries = upsertEntry(persisted.entries, logSheetDateKey, { calories: null });
    els.calInput.value = '';
  }
  saveState(persisted);
  renderAll();
  closeSheets();
}

/* Keyboard-only focus rings */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
    document.documentElement.dataset.kbd = '1';
  }
  if (e.key === 'Escape' && activeSheet) closeSheets();
});

document.addEventListener('pointerdown', () => {
  delete document.documentElement.dataset.kbd;
}, { passive: true });

/* Post-dismiss click-swallow guard (~300ms) */
document.addEventListener('click', (e) => {
  if (performance.now() < swallowClicksUntil) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

/* Pointer-Tracked Pressed State with Drag-Exit Cancellation + Web Animations Spring */
let activePress = null;
const PRESS_SLOP = 8;
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function isInsideWithSlop(rect, x, y) {
  return (
    x >= rect.left - PRESS_SLOP &&
    x <= rect.right + PRESS_SLOP &&
    y >= rect.top - PRESS_SLOP &&
    y <= rect.bottom + PRESS_SLOP
  );
}

function clearActivePress() {
  if (!activePress) return;
  activePress.el.classList.remove('is-pressed');
  activePress = null;
}

document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest?.('button:not(:disabled)');
  if (!btn || btn.closest('#scale-dev-root') || btn.closest('#scale-debug-log')) return;
  clearActivePress();
  btn.classList.add('is-pressed');
  activePress = { el: btn, pointerId: e.pointerId };
});

window.addEventListener('pointermove', (e) => {
  if (!activePress || e.pointerId !== activePress.pointerId) return;
  const inside = isInsideWithSlop(activePress.el.getBoundingClientRect(), e.clientX, e.clientY);
  activePress.el.classList.toggle('is-pressed', inside);
}, { passive: true });

window.addEventListener('pointerup', (e) => {
  if (activePress && e.pointerId === activePress.pointerId) clearActivePress();
});
window.addEventListener('pointercancel', clearActivePress);
window.addEventListener('blur', clearActivePress);

document.addEventListener('click', (e) => {
  const btn = e.target.closest?.('.dock-btn, .primary-btn, .secondary-btn, .ghost-btn, .icon-btn');
  if (!btn || btn.closest('#scale-dev-root') || btn.closest('#scale-debug-log')) return;
  if (btn.classList.contains('has-hx')) {
    triggerHaptic();
  }
  if (!reduceMotion() && btn.animate) {
    btn.animate(
      [{ transform: 'scale(0.97)' }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' },
    );
  }
}, true);

/* Interactive Chart Pointer Scrubbing */
function indexFromPointerEvent(e) {
  if (!currentSeries || currentSeries.days.length === 0) return null;
  const rect = els.chartSvg.getBoundingClientRect();
  if (rect.width <= 0) return null;
  const relX = (e.clientX - rect.left) / rect.width;
  const leftFrac = 6 / 360;
  const rightFrac = (360 - 38) / 360;
  const norm = Math.max(0, Math.min(1, (relX - leftFrac) / (rightFrac - leftFrac)));
  return Math.round(norm * (currentSeries.days.length - 1));
}

let isScrubbing = false;

els.chartWrap.addEventListener('pointerdown', (e) => {
  if (!currentSeries || currentSeries.loggedWeightCount === 0) return;
  isScrubbing = true;
  els.chartWrap.setPointerCapture(e.pointerId);
  const idx = indexFromPointerEvent(e);
  if (idx !== null && idx !== scrubbedIndex) {
    scrubbedIndex = idx;
    renderWeightChart(currentSeries);
  }
});

els.chartWrap.addEventListener('pointermove', (e) => {
  if (!isScrubbing || !currentSeries) return;
  const idx = indexFromPointerEvent(e);
  if (idx !== null && idx !== scrubbedIndex) {
    scrubbedIndex = idx;
    renderWeightChart(currentSeries);
  }
});

function endScrub() {
  if (!isScrubbing) return;
  isScrubbing = false;
  scrubbedIndex = null;
  if (currentSeries) renderWeightChart(currentSeries);
}

els.chartWrap.addEventListener('pointerup', endScrub);
els.chartWrap.addEventListener('pointercancel', endScrub);

/* Lazy-Loaded Developer Mode (5 taps on Scale Logo or Version Footer) */
async function loadDevMode({ restored = false } = {}) {
  if (devModeInstance || devModeLoading) return;
  devModeLoading = true;
  try {
    const mod = await import('./dev-mode.js');
    devModeInstance = mod.mountDevMode({
      version: APP_VERSION,
      build: BUILD_TAG,
      getState: getDiagnosticsState,
      getSwRegistration: () => swRegistration,
      setUiTest: (on) => { uiTestActive = Boolean(on); },
      getUiTest: () => uiTestActive,
      onExit: () => {
        devModeInstance = null;
        uiTestActive = false;
      },
      onShowToast: (msg) => showToast(msg),
    }, { restored });
  } catch (err) {
    reportRuntimeError(err);
  } finally {
    devModeLoading = false;
  }
}

let unlockTapTimes = [];

function handleDevUnlockTap(sourceEl) {
  const now = Date.now();
  unlockTapTimes = unlockTapTimes.filter((t) => now - t < 2500);
  unlockTapTimes.push(now);
  const remaining = 5 - unlockTapTimes.length;
  if (remaining > 0 && remaining <= 3) {
    showToast(`${remaining} more tap${remaining === 1 ? '' : 's'} for Developer Mode`, { duration: 1200 });
  } else if (remaining <= 0) {
    unlockTapTimes = [];
    shakeElement(sourceEl);
    if (devModeInstance) {
      devModeInstance.destroy();
      showToast('Developer Mode off', { duration: 1600 });
    } else {
      loadDevMode();
    }
  }
}

els.brandTrigger.addEventListener('click', () => handleDevUnlockTap(els.brandTrigger));
els.settingsVersion?.addEventListener('click', () => handleDevUnlockTap(els.settingsVersion));

try {
  const rawDev = localStorage.getItem(DEV_STORAGE_KEY);
  if (rawDev) {
    const parsedDev = JSON.parse(rawDev);
    if (parsedDev && parsedDev.v === 2) {
      requestAnimationFrame(() => loadDevMode({ restored: true }));
    } else {
      localStorage.removeItem(DEV_STORAGE_KEY);
    }
  }
} catch {
  try { localStorage.removeItem(DEV_STORAGE_KEY); } catch {}
}

/* Lazy-Loaded ?debug Log Drawer */
if (new URLSearchParams(window.location.search).has('debug')) {
  import('./debug-log.js')
    .then((mod) => {
      debugLogInstance = mod.mountDebugLog({
        version: APP_VERSION,
        build: BUILD_TAG,
        getState: getDiagnosticsState,
      });
    })
    .catch(() => {});
}

/* Prevent iOS Double-Tap Zoom & Pinch Zoom */
document.addEventListener('dblclick', (e) => {
  if (!e.target.closest('input')) e.preventDefault();
}, { passive: false });

document.addEventListener('gesturestart', (e) => {
  e.preventDefault();
}, { passive: false });

/* Event Wiring */
els.rangeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    persisted.settings.rangeDays = Number(btn.dataset.range);
    saveState(persisted);
    renderAll();
  });
});

els.prevMonthBtn.addEventListener('click', () => {
  viewMonth -= 1;
  if (viewMonth < 0) {
    viewMonth = 11;
    viewYear -= 1;
  }
  renderCalendar();
});

els.nextMonthBtn.addEventListener('click', () => {
  const isCurrent = viewYear === today.getFullYear() && viewMonth === today.getMonth();
  if (isCurrent) return;
  viewMonth += 1;
  if (viewMonth > 11) {
    viewMonth = 0;
    viewYear += 1;
  }
  renderCalendar();
});

els.calendarGrid.addEventListener('click', (e) => {
  const cell = e.target.closest('.cal-cell');
  if (!cell || cell.disabled) return;
  const dateKey = cell.dataset.date;
  selectedDateKey = selectedDateKey === dateKey ? null : dateKey;
  renderAll();
});

els.inspectorEditBtn.addEventListener('click', () => {
  if (!selectedDateKey || demoMode) return;
  openLogSheet('calories', selectedDateKey);
});

els.inspectorCloseBtn.addEventListener('click', () => {
  selectedDateKey = null;
  renderAll();
});

els.dockWeightBtn.addEventListener('click', () => openLogSheet('weight', todayKey));
els.dockCalBtn.addEventListener('click', () => openLogSheet('calories', todayKey));

els.previewDemoBtn.addEventListener('click', () => {
  demoMode = true;
  demoEntries = generateDemoEntries(todayKey, persisted.settings.calorieTarget);
  selectedDateKey = null;
  renderAll();
});

els.demoExitBtn.addEventListener('click', () => {
  demoMode = false;
  selectedDateKey = null;
  renderAll();
});

els.settingsBtn.addEventListener('click', () => openSheet('settings'));
els.settingsCloseBtn.addEventListener('click', closeSheets);
els.logSheetClose.addEventListener('click', closeSheets);
els.backdrop.addEventListener('click', closeSheets);

els.tabWeight.addEventListener('click', () => setLogSheetMode('weight'));
els.tabCalories.addEventListener('click', () => setLogSheetMode('calories'));

els.sheetPrevDay.addEventListener('click', () => {
  logSheetDateKey = addDays(logSheetDateKey, -1);
  syncLogSheetFields();
});

els.sheetNextDay.addEventListener('click', () => {
  if (logSheetDateKey >= todayKey) return;
  logSheetDateKey = addDays(logSheetDateKey, 1);
  syncLogSheetFields();
});

document.querySelectorAll('[data-weight-delta]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const delta = Number(btn.dataset.weightDelta);
    const { unit } = persisted.settings;
    let current = Number(els.weightInput.value.trim().replace(',', '.'));
    if (!Number.isFinite(current) || els.weightInput.value.trim() === '') {
      const latestKg = getLatestLoggedWeightKg();
      current = latestKg !== null ? toDisplayWeight(latestKg, unit) : unit === 'lb' ? 165.0 : 74.0;
    }
    const next = Math.max(20, roundTo(current + delta, 1));
    els.weightInput.value = next.toFixed(1);
  });
});

document.querySelectorAll('[data-cal-delta]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const delta = Number(btn.dataset.calDelta);
    const current = Number(els.calInput.value.replace(/[^\d]/g, '')) || 0;
    const next = Math.max(0, current + delta);
    els.calInput.value = String(next);
    updateBudgetMeter();
  });
});

els.calInput.addEventListener('input', updateBudgetMeter);
els.weightInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') commitLogSheet();
});
els.calInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') commitLogSheet();
});

els.sheetSaveBtn.addEventListener('click', commitLogSheet);
els.sheetClearBtn.addEventListener('click', clearLogSheetField);

/* Settings Actions */
function setCalorieTarget(nextTarget) {
  const clamped = Math.max(800, Math.min(8000, Math.round(nextTarget)));
  persisted.settings.calorieTarget = clamped;
  if (demoMode) {
    demoEntries = generateDemoEntries(todayKey, clamped);
  }
  saveState(persisted);
  renderAll();
}

els.targetDec.addEventListener('click', () => setCalorieTarget(persisted.settings.calorieTarget - 50));
els.targetInc.addEventListener('click', () => setCalorieTarget(persisted.settings.calorieTarget + 50));
els.targetInput.addEventListener('change', () => {
  const val = Number(els.targetInput.value.replace(/[^\d]/g, ''));
  if (Number.isFinite(val) && val >= 800) {
    setCalorieTarget(val);
  } else {
    els.targetInput.value = String(persisted.settings.calorieTarget);
  }
});

els.unitBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    persisted.settings.unit = btn.dataset.unit;
    saveState(persisted);
    renderAll();
  });
});

els.lookBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    persisted.settings.look = btn.dataset.look;
    saveState(persisted);
    renderAll();
  });
});

els.toggleDemoBtn.addEventListener('click', () => {
  demoMode = !demoMode;
  if (demoMode) {
    demoEntries = generateDemoEntries(todayKey, persisted.settings.calorieTarget);
  }
  selectedDateKey = null;
  renderAll();
  closeSheets();
});

els.exportBtn.addEventListener('click', () => {
  if (guardDomainMutation('Export JSON backup')) return;
  const json = serializeState(persisted);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scale-backup-${todayKey}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

els.importBtn.addEventListener('click', () => {
  if (guardDomainMutation('Import JSON backup')) return;
  els.importFile.click();
});
els.importFile.addEventListener('change', async () => {
  const file = els.importFile.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const restored = parseImportedState(text);
    persisted.settings = restored.settings;
    persisted.entries = restored.entries;
    demoMode = false;
    saveState(persisted);
    renderAll();
    closeSheets();
  } catch {
    shakeElement(els.importBtn);
  } finally {
    els.importFile.value = '';
  }
});

els.resetAllBtn.addEventListener('click', () => {
  if (!resetArmed) {
    resetArmed = true;
    els.resetAllBtn.textContent = 'Tap again to confirm erase';
    return;
  }
  if (guardDomainMutation('Erase all logged data')) {
    resetArmed = false;
    els.resetAllBtn.textContent = 'Erase all logged data';
    return;
  }
  persisted.entries = {};
  demoMode = false;
  selectedDateKey = null;
  resetArmed = false;
  els.resetAllBtn.textContent = 'Erase all logged data';
  saveState(persisted);
  renderAll();
  closeSheets();
});

/* Zero-Touch Automatic Service Worker Updates */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        swRegistration = reg;
        const checkUpdate = () => reg.update().catch(() => {});

        if (reg.waiting || reg.installing) {
          debugLogInstance?.log('SW update already in progress');
        }
        reg.addEventListener('updatefound', () => {
          debugLogInstance?.log('SW updatefound');
        });

        checkUpdate();

        let resumeTimer = 0;
        document.addEventListener('visibilitychange', () => {
          clearTimeout(resumeTimer);
          if (document.visibilityState === 'visible') {
            resumeTimer = setTimeout(checkUpdate, 4000);
          } else if (pendingSwReload) {
            triggerPendingReload();
          }
        });

        setInterval(checkUpdate, 30 * 60 * 1000);
      })
      .catch(() => {});

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      pendingSwReload = true;
      if (!activeSheet) {
        triggerPendingReload();
      }
    });
  });
}

renderAll();
