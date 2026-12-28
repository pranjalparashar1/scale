import {
  DEFAULT_SETTINGS,
  addDays,
  buildCalendarMonth,
  buildStepsHills,
  CALENDAR_VIEWS,
  nextCalendarView,
  buildWeightSeries,
  computeBudgetMeter,
  calorieColour,
  computeCalorieBalanceBar,
  computeSleepBarHeight,
  sleepBarColour,
  formatAxisDate,
  yearIfOld,
  groupBars,
  getCalorieStatus,
  formatCalories,
  formatDateKey,
  formatRelativeDay,
  formatShortDate,
  formatReached,
  formatSleep,
  formatSleepShort,
  formatWeight,
  formatWeightValue,
  formatWeightEntry,
  HOLD_FIRST_REPEAT_MS,
  HOLD_TIERS,
  holdTier,
  isPulledShut,
  readPull,
  stepValue,
  getGraphWindow,
  getLatestReading,
  describeSleepTimes,
  describeWeighIn,
  clockMarkup,
  formatClock,
  detentValue,
  detentRaw,
  dialGain,
  DIAL_GLIDE_MS,
  getSleepTimes,
  MINUTES_PER_DAY,
  minutesAsleep,
  getStartingValue,
  mergeMissingEntries,
  mergeSettings,
  parseHeight,
  toFeet,
  HEIGHT_MAX_CM,
  HEIGHT_MIN_CM,
  parseLogInput,
  groupWhileTyping,
  PHOTO_KINDS,
  photoKey,
  readJpegCameraInfo,
  shouldMirrorSelfie,
  parseSavedState,
  clampSleepTarget,
  clampStepsTarget,
  formatStepsShort,
  STEPS_TARGET_MIN,
  STEPS_TARGET_MAX,
  SLEEP_TARGET_MIN,
  SLEEP_TARGET_MAX,
  splitWeightRuns,
  timeWeighIn,
  upsertEntry,
  rippleCrossMs,
} from './scale-core.js';
import { describeBurn, estimateBurn } from './burn.js';
import { listWalking } from './walking.js';
import { FOOD_KEY, mountFood } from './food.js';
import { fillFoodCalories, mergeFoodLog, parseFoodLog, sumItems } from './food-core.js';
import { KEYBOARD_BAR, mountDayMenu } from './day-menu.js';
import { mountLapse } from './lapse.js';
import { showConstellation } from './constellation.js';
import { createYearZoom, fillYear, firstYear } from './year-grid.js';
import { PHOTO_QUALITY, flipPhoto, listPhotoKeys, photoUrl, readPhoto, removePhoto, shrinkPhoto, writePhoto } from './photos.js';

const APP_VERSION = '1.235.19';
const APP_BUILD = '__BUILD__';
const BUILD_TAG = APP_BUILD.startsWith('__') ? 'dev' : APP_BUILD;
const STORAGE_KEY = 'scale.v1.state';
const BACKUP_KEY = 'scale.v1.backup';
const DAMAGED_KEY = 'scale.v1.damaged';
const UPDATING_KEY = 'scale.v1.updating';
const RELOAD_GUARD_KEY = 'scale.v1.reloadedAt';
const LAST_BACKUP_KEY = 'scale.v1.lastBackup';


let lastError = null;
const UNSAVED_TEXT = 'Couldn’t save. Check storage space.';
let uiTestActive = false;
let devModeInstance = null;
let devModeLoading = false;
let debugLogInstance = null;
let pendingSwReload = false;
let swallowClicksUntil = 0;
let food = null; // the food log on screen (food.js), mounted once everything it shares is set up
let dayMenu = null; // the menu of a day on the calendar (day-menu.js), the same

/* DOM refs */
const $ = (id) => document.getElementById(id);

const els = {
  toast: $('toast'),
  brandTrigger: $('brand-trigger'),
  settingsBtn: $('settings-btn'),
  heroWeight: $('hero-weight'),
  heroDate: $('hero-date'),
  heroMetrics: $('hero-metrics'),
  mainStage: $('main-stage'),
  pages: $('pages'),
  numberPage: $('number-page'),
  listPage: $('food-card'),
  logNumber: $('food-total-btn'),
  foodActions: $('food-actions'),
  calPage: $('cal-page'),
  dayMenu: $('day-menu'),
  dayOpenBtn: $('day-open-btn'),
  plusTodayBtn: $('plus-today-btn'),
  pageBtn: $('page-btn'),
  chartWrap: $('chart-wrap'),
  chartSvg: $('weight-chart'),
  chartEmpty: $('chart-empty'),
  emptyCopy: $('chart-empty-copy'),
  prevMonthBtn: $('prev-month-btn'),
  nextMonthBtn: $('next-month-btn'),
  monthTitle: $('month-title'),
  monthCount: $('month-count'),
  calendarGrid: $('calendar-grid'),
  calendarPanel: document.querySelector('.calendar-panel'),
  calMonth: $('cal-month'),
  yearGrid: $('year-grid'),
  graphRange: $('graph-range'),
  calViewBtn: $('cal-view-btn'),
  backdrop: $('sheet-backdrop'),
  logSheet: $('log-sheet'),
  sheetPrevDay: $('sheet-prev-day'),
  sheetNextDay: $('sheet-next-day'),
  sheetDateLabel: $('sheet-date-label'),
  modeSeg: document.querySelector('.seg-mode'),
  tabWeight: $('tab-weight'),
  tabCalories: $('tab-calories'),
  tabSleep: $('tab-sleep'),
  tabPhotos: $('tab-photos'),
  paneWeight: $('pane-weight'),
  paneCalories: $('pane-calories'),
  paneSleep: $('pane-sleep'),
  panePhotos: $('pane-photos'),
  photoSlots: { body: $('photo-slot-body'), face: $('photo-slot-face') },
  photoInput: $('photo-input'),
  photoViewer: $('photo-viewer'),
  photoViewerBg: $('photo-viewer-bg'),
  photoViewerImg: $('photo-viewer-img'),
  photoViewerTop: $('photo-viewer-top'),
  photoViewerBottom: $('photo-viewer-bottom'),
  photoViewerKind: $('photo-viewer-kind'),
  photoViewerDay: $('photo-viewer-day'),
  photoViewerClose: $('photo-viewer-close'),
  photoRetakeBtn: $('photo-retake-btn'),
  photoDeleteBtn: $('photo-delete-btn'),
  photoFlipBtn: $('photo-flip-btn'),
  backupStatus: $('backup-status'),
  backupBtn: $('backup-btn'),
  restoreBtn: $('restore-btn'),
  restoreInput: $('restore-input'),
  weighInLine: $('weigh-in-line'),
  weightInput: $('weight-input'),
  weightDial: $('weight-dial'),
  weightDialTrack: $('weight-dial-track'),
  weightDialHx: $('weight-dial-hx'),
  calInput: $('cal-input'),
  bedRing: $('bed-ring'),
  bedRingSvg: $('bed-ring-svg'),
  bedRingFace: $('bed-ring-face'),
  bedRingArc: $('bed-ring-arc'),
  bedRingBed: $('bed-ring-bed'),
  bedRingWake: $('bed-ring-wake'),
  bedRingTotal: $('bed-ring-total'),
  bedRingHx: $('bed-ring-hx'),
  bedTime: $('bed-time'),
  bedTimeDay: $('bed-time-day'),
  wakeTime: $('wake-time'),
  wakeTimeDay: $('wake-time-day'),
  budgetMeterLabel: $('budget-meter-label'),
  sheetClearBtn: $('sheet-clear-btn'),
  sheetSaveBtn: $('sheet-save-btn'),
  settingsSheet: $('settings-sheet'),
  settingsScroller: $('settings-scroller'),
  targetDec: $('target-dec'),
  targetInc: $('target-inc'),
  targetInput: $('target-input'),
  stepsTargetDec: $('steps-target-dec'),
  stepsTargetInc: $('steps-target-inc'),
  stepsTargetInput: $('steps-target-input'),
  sleepTargetDec: $('sleep-target-dec'),
  sleepTargetInc: $('sleep-target-inc'),
  sleepTargetValue: $('sleep-target-value'),
  burnRow: $('burn-row'),
  burnValue: $('burn-value'),
  burnStatus: $('burn-status'),
  heightField: $('height-field'),
  stepsOverlay: $('steps-overlay'),
  heightInputs: { cm: $('height-cm'), ft: $('height-ft'), inch: $('height-in') },
  heightUnit: $('height-unit'),
  settingsVersion: $('settings-version'),
};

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
  delete document.documentElement.dataset.toast;
  toastAction = null;
  els.toast.classList.remove('is-actionable');
  setTimeout(() => {
    if (!els.toast.classList.contains('is-visible')) {
      els.toast.hidden = true;
    }
  }, 220);
}

// A message, with no full stop where it has a button, and for one that can be acted on, a yellow button on the right. Tapping anywhere else on
// the tile only puts it away. isLow: under the calendar, for what a day's menu says.
function showToast(message, { duration = 2600, onClick = null, action = '', isLow = false } = {}) {
  if (!els.toast) return;
  clearTimeout(toastTimer);
  toastAction = onClick;
  const text = document.createElement('span');
  text.className = 'toast-text';
  text.textContent = onClick && action ? message.replace(/\.$/, '') : message;
  if (onClick && action) {
    const act = document.createElement('button');
    act.type = 'button';
    act.className = 'toast-action';
    act.dataset.part = 'Toast Button';
    act.textContent = action;
    els.toast.replaceChildren(text, act);
  } else {
    els.toast.replaceChildren(text);
  }
  els.toast.classList.toggle('is-actionable', Boolean(onClick));
  els.toast.classList.toggle('is-low', isLow);
  els.toast.hidden = false;
  document.documentElement.dataset.toast = '1';
  requestAnimationFrame(() => els.toast.classList.add('is-visible'));
  if (duration > 0) {
    toastTimer = setTimeout(hideToast, duration);
  }
}

// Says what a change did, with one tap to take it back, or that it couldn't be saved. Foods are added
// one after another, so theirs goes sooner. A new change replaces any undo still showing, also one that
// needs none itself (no message): the older undo would take the new change back with it.
// action: "Reopen" where it brings back a form that was left, and takes nothing away.
function offerUndo(message, undo, ms = 2000, { isSaved = true, isLow = false, action = 'Undo' } = {}) {
  if (!message && isSaved) {
    hideToast();
    return;
  }
  const duration = isSaved ? ms : 4000;
  undoUntil = performance.now() + duration;
  showToast(isSaved ? message : UNSAVED_TEXT, {
    duration,
    isLow,
    action,
    onClick: () => {
      undo();
      refreshLogSheet();
    },
  });
}

els.toast?.addEventListener('click', (e) => {
  const fn = e.target.closest('.toast-action') && toastAction;
  hideToast();
  if (fn) fn();
});

// Says that a change was thrown away with its sheet, with one tap to keep it after all
const UNSAVED_OFFER_MS = 6000;
function offerSave(message, save) {
  undoUntil = performance.now() + UNSAVED_OFFER_MS; // an update waits for it, as it does for Undo
  showToast(message, { duration: UNSAVED_OFFER_MS, action: 'Save', onClick: save });
}

/* Global Error Net */
function reportRuntimeError(err) {
  lastError = String(err?.message || err || 'Unknown error');
  showToast('Scale ran into a problem.', {
    duration: 0,
    action: 'Reload',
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
// Writes a copy at launch. When storage is full there is no copy, which is no reason to open empty.
function keepCopy(key, text) {
  try {
    localStorage.setItem(key, text);
  } catch {
    // Ignore
  }
}

function loadState() {
  const fresh = { settings: { ...DEFAULT_SETTINGS }, entries: {} };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? parseSavedState(raw) : null;
    if (saved) {
      if (Object.keys(saved.entries).length > 0) keepCopy(BACKUP_KEY, JSON.stringify(saved));
      return saved;
    }

    // Missing or unreadable: keep the damaged text aside and fall back to the last good copy
    if (raw) keepCopy(DAMAGED_KEY, raw);
    const backup = parseSavedState(localStorage.getItem(BACKUP_KEY));
    if (backup) {
      keepCopy(STORAGE_KEY, JSON.stringify(backup));
      showToast('Your entries were restored from the last good copy.', { duration: 5000 });
      return backup;
    }
    return fresh;
  } catch {
    return fresh;
  }
}

let persistRequested = false;
let storagePersisted = null; // whether the browser agreed to keep Scale's data; shown in Developer Mode
let photoIndex = new Set(); // keys of saved check-in photos, such as 2026-12-22/body

// Asks the browser not to evict saved entries when the device runs low on space
function requestDurableStorage() {
  if (persistRequested) return;
  persistRequested = true;
  navigator.storage
    ?.persist?.()
    .then((kept) => { storagePersisted = kept; })
    .catch(() => {});
}

function saveState(state) {
  if (uiTestActive) return true;
  // Foods that didn't fit earlier go with it, or their calories would be stored without them
  if (food?.isUnsaved()) return food.save();
  return writeStorage(STORAGE_KEY, JSON.stringify(state));
}

function writeStorage(key, text) {
  try {
    localStorage.setItem(key, text);
    requestDurableStorage();
    return true;
  } catch {
    showToast(UNSAVED_TEXT, { duration: 4000 });
    return false;
  }
}

const persisted = loadState();

let today = new Date();
let todayKey = formatDateKey(today);

let viewYear = today.getFullYear();
let viewMonth = today.getMonth();
let selectedDateKey = null;
let scrubbedIndex = null;
let markerFadeTimer = 0;
let markerClearTimer = 0;
let spotlightTimer = 0;
let currentSeries = null;
let lastChartW = 0;
let lastChartH = 0;
let swRegistration = null;

// Sheet state
let activeSheet = null; // 'log' | 'settings' | 'food' | null
let logSheetMode = 'weight'; // 'weight' | 'calories' | 'sleep' | 'photos'
let logSheetDateKey = todayKey;
const draftModes = new Set(); // fields typed in but not saved yet
const suggestedInputs = new Set(); // inputs showing a starting value; the first key typed replaces it

if (els.settingsVersion) {
  els.settingsVersion.textContent = `Scale v${APP_VERSION} ${BUILD_TAG}`;
}

function getDiagnosticsState() {
  return {
    version: APP_VERSION,
    build: BUILD_TAG,
    calorieTarget: persisted.settings.calorieTarget,
    entryCount: Object.keys(persisted.entries).length,
    photoCount: photoIndex.size,
    storageKept: storagePersisted,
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
  return persisted.entries;
}

// The calories a day's steps add to its target or take off it (walking.js), and the target with them.
// Saving always makes new entries, so what was worked out holds for as long as they are the same ones
let walking = { changes: new Map() };
function getDayWalking(dateKey) {
  const { entries } = persisted;
  const { heightCm } = persisted.settings;
  if (walking.entries !== entries || walking.heightCm !== heightCm || walking.today !== todayKey) {
    walking = { entries, heightCm, today: todayKey, changes: listWalking(entries, heightCm, todayKey) };
  }
  return walking.changes.get(dateKey) ?? 0;
}

function getDayTarget(dateKey) {
  return persisted.settings.calorieTarget + getDayWalking(dateKey);
}

function guardDomainMutation(actionLabel) {
  if (!uiTestActive) return false;
  devModeInstance?.showBlocked(actionLabel);
  return true;
}

// The one day the whole screen is about: the day under the finger on the graph, else the
// day picked on the calendar, else null for today
function getActiveDateKey() {
  if (scrubbedIndex !== null) return currentSeries?.days[scrubbedIndex]?.dateKey ?? null;
  return selectedDateKey;
}

function releaseDay() {
  clearMarkerTimers();
  clearTimeout(spotlightTimer);
  selectedDateKey = null;
  scrubbedIndex = null;
  dayMenu?.close();
}

function clearMarkerTimers() {
  clearTimeout(markerFadeTimer);
  clearTimeout(markerClearTimer);
  markerFadeTimer = 0;
  markerClearTimer = 0;
}

// A sheet or the logbook is about the day in view, so the day waits for it to close
const isDayInUse = () => Boolean(activeSheet || isLogShown || food?.overSheet());

function scheduleMarkerFade() {
  clearMarkerTimers();
  if (scrubbedIndex === null) return;
  markerFadeTimer = setTimeout(() => {
    if (isDayInUse()) return;
    if (marker) marker.group.classList.add('is-fading');
    markerClearTimer = setTimeout(() => {
      scrubbedIndex = null;
      // Dragging the graph takes over from a day picked on the calendar, so nothing stays lit after it
      if (selectedDateKey) {
        selectedDateKey = null;
        renderAll();
      } else {
        renderActiveDay();
      }
    }, 420);
  }, 3000);
}

// A day picked on the calendar lets go by itself after 10 s, fading out as the graph's marker does.
const SPOTLIGHT_MS = 10000;

function scheduleSpotlightEnd() {
  clearTimeout(spotlightTimer);
  if (!selectedDateKey) return;
  spotlightTimer = setTimeout(() => {
    if (isDayInUse()) return;
    if (marker) marker.group.classList.add('is-fading');
    spotlightTimer = setTimeout(() => {
      selectedDateKey = null;
      renderAll();
    }, 420);
  }, SPOTLIGHT_MS);
}

// The day in view stays, for as long as something on screen is about it
function holdDay() {
  clearMarkerTimers();
  clearTimeout(spotlightTimer);
  marker?.group.classList.remove('is-fading');
}

// The time a day has left starts again when a sheet closes, or on going to the calendar
function scheduleDayEnd() {
  if (isLogShown) return;
  if (scrubbedIndex !== null) scheduleMarkerFade();
  else scheduleSpotlightEnd();
}

/* The three pages, one above the other: the calendar with the graph, where Scale opens in the morning, the
   number, where it opens otherwise (homePage in index.html), and the day's foods. The last two are the
   logbook. It shows the day in view, so the day stays for as long as it does */
const PAGES = ['calendar', 'number', 'list'];
let pageShown = 'number';
let isLogShown = true;
document.documentElement.dataset.page = pageShown;

function showPage(page, isSmooth = true) {
  els.pages.scrollTo({ top: PAGES.indexOf(page) * els.pages.clientHeight, behavior: isSmooth && !reduceMotion() ? 'smooth' : 'auto' });
}

// As soon as more than half of the other page shows
function syncPage() {
  const page = PAGES[Math.round(els.pages.scrollTop / els.pages.clientHeight)];
  if (!page || page === pageShown) return;
  pageShown = page;
  document.documentElement.dataset.page = page;
  els.calPage.inert = page !== 'calendar';
  els.numberPage.inert = page !== 'number';
  els.listPage.inert = page !== 'list';
  els.foodActions.inert = page === 'calendar';
  els.logNumber.disabled = page === 'calendar';
  els.logNumber.setAttribute('aria-disabled', String(page === 'list'));
  if (page !== 'list') {
    food.stopPicking();
    food.cancelOpened();
    food.stopComparing();
  }
  const isLog = page !== 'calendar';
  if (isLog === isLogShown) return;
  isLogShown = isLog;
  if (isLog) holdDay();
  else scheduleDayEnd();
}

els.pages.addEventListener('scroll', syncPage, { passive: true });
els.pageBtn.addEventListener('click', () => showPage('number'));
// For VoiceOver, which reads these two where others swipe
els.numberPage.addEventListener('click', (e) => {
  const { to } = e.target.closest('button')?.dataset ?? {};
  if (to) showPage(to);
});

// The logbook on another day
function showLogDay(dateKey) {
  releaseDay();
  selectedDateKey = dateKey === todayKey ? null : dateKey;
  viewYear = Number(dateKey.slice(0, 4));
  viewMonth = Number(dateKey.slice(5, 7)) - 1;
  renderAll();
}

function renderHeroReadout(series, activeIndex = null) {
  // One day at a time: the active day, else the latest day with a weigh-in
  const day =
    activeIndex !== null
      ? series.days[activeIndex]
      : getLatestReading(getActiveEntries(), series.isCurrent ? null : series.startKey, series.endDateKey);

  els.heroWeight.textContent = formatWeight(day?.weightKg);
  // Before any weigh-in in view there is nothing to show; the space stays so nothing moves later
  els.heroWeight.classList.toggle('is-blank', day === null);

  // The marker already names an active day, and today needs no date
  const showDate = activeIndex === null && day !== null && day.dateKey !== todayKey;
  els.heroDate.textContent = showDate ? formatRelativeDay(day.dateKey, todayKey) : '';
  els.heroDate.hidden = !showDate;
}

const CHART_PAD_L = 34;
const CHART_PAD_R = 8;

let marker = null; // parts of the marker in the graph now on screen

// Moves the marker to the active day and updates the reading. The graph itself is not redrawn.
function renderMarker() {
  const activeKey = getActiveDateKey();
  const idx = activeKey ? currentSeries.days.findIndex((d) => d.dateKey === activeKey) : -1;
  marker.group.classList.remove('is-fading');
  marker.group.style.display = idx === -1 ? 'none' : '';
  if (idx !== -1) {
    const x = marker.xFor(idx);
    const label = activeKey === todayKey ? 'Today' : formatShortDate(activeKey) + yearIfOld(activeKey, todayKey);
    const pillW = Math.max(52, label.length * 6.6 + 14);
    const pillX = Math.max(marker.minX, Math.min(marker.maxX - pillW, x - pillW / 2));
    marker.bar.style.transform = `translate(${x.toFixed(1)}px, 0)`;
    marker.pill.style.transform = `translate(${pillX.toFixed(1)}px, 0)`;
    marker.box.setAttribute('width', pillW.toFixed(1));
    marker.label.setAttribute('x', (pillW / 2).toFixed(1));
    marker.label.textContent = label;
  }
  renderHeroReadout(currentSeries, idx === -1 ? null : idx);
}

// The days' steps as hills on the floor of the weight, two thirds of its height, with a line at the target to read
// them by. They are in the bright gray of a day that reached it. Their scale starts at zero and is their own; the
// weight's numbers have nothing to do with it
function drawStepsHills(days, { W, xFor, top, floor }) {
  const runs = buildStepsHills(days);
  if (!runs.length) return '';
  const { stepsTarget } = persisted.settings;
  const most = Math.max(stepsTarget * 1.2, ...runs.flat().map((p) => p.steps)) * 1.04;
  const yFor = (steps) => floor - (steps / most) * (floor - top) * 0.66;
  const goal = yFor(stepsTarget).toFixed(1);
  const thick = days.length > 100 ? 0.7 : 1.4; // a year of days is a point each, and the weight must stay in front
  const shapes = runs.map((run) => {
    // A day with none beside it stands as a narrow hill of its own
    const [{ i, steps }] = run;
    const points = run.length > 1
      ? run.map((p) => [xFor(p.i), yFor(p.steps)])
      : [[xFor(i - 0.5), floor], [xFor(i), yFor(steps)], [xFor(i + 0.5), floor]];
    const line = `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
    return `<path d="${line}L${points.at(-1)[0].toFixed(1)} ${floor.toFixed(1)}L${points[0][0].toFixed(1)} ${floor.toFixed(1)}Z" fill="url(#steps-hill-grad)" />` +
      `<path d="${line}" fill="none" stroke="var(--steps-5)" stroke-width="${thick}" />`;
  });
  return '<g data-part="Steps Hills">' +
    `<linearGradient id="steps-hill-grad" gradientUnits="userSpaceOnUse" x1="0" y1="${yFor(most).toFixed(1)}" x2="0" y2="${floor.toFixed(1)}">` +
    '<stop offset="0%" stop-color="var(--steps-5)" stop-opacity="0.62" /><stop offset="100%" stop-color="var(--steps-5)" stop-opacity="0.2" /></linearGradient>' +
    shapes.join('') +
    `<line x1="${CHART_PAD_L}" y1="${goal}" x2="${(W - CHART_PAD_R).toFixed(1)}" y2="${goal}" stroke="rgba(255,255,255,0.3)" stroke-width="1" stroke-dasharray="2 4" />` +
    `<text x="${CHART_PAD_L + 3}" y="${(goal - 5).toFixed(1)}" fill="rgba(255,255,255,0.47)" font-size="11" font-weight="500">${formatStepsShort(stepsTarget)}</text></g>`;
}

function renderWeightChart(series, dropDateKey = null) {
  currentSeries = series;
  // Any redraw ends a drop in progress: its point would no longer be where it falls
  endDrop();
  const svg = els.chartSvg;
  // Match SVG coordinate space to the live hero container
  const rect = els.chartWrap.getBoundingClientRect();
  const W = Math.max(200, Math.round(rect.width || 360));
  const H = Math.max(90, Math.round(rect.height || 210));
  lastChartW = W;
  lastChartH = H;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const padL = CHART_PAD_L;
  const padR = CHART_PAD_R;
  // Three lanes share the same days: weight on top, sleep under it once logged, calories last
  const hasAnyWeight = series.loggedWeightCount > 0;
  const hasAnySleep = series.loggedSleepCount > 0;
  const compact = H < 170;
  const padT = compact ? 24 : 28;
  const calHalfH = compact ? 10 : 14;
  const calBaseY = H - calHalfH - 4;
  const sleepBaseY = calBaseY - calHalfH - (compact ? 3 : 4);
  const sleepLaneH = compact ? 24 : 54;
  const plotBottom = hasAnySleep
    ? sleepBaseY - sleepLaneH * 0.75 - (compact ? 6 : 20) // so the lowest weight and the sleep target read as two labels
    : calBaseY - calHalfH - 8;
  const plotW = W - padL - padR;
  const plotH = Math.max(20, plotBottom - padT);

  const hasAnyData = hasAnyWeight || hasAnySleep;
  els.chartEmpty.hidden = hasAnyData;
  if (!hasAnyData) {
    if (!series.isCurrent) {
      els.emptyCopy.textContent = 'No weight logged this month.';
    } else if (series.latestWeightKg !== null) {
      els.emptyCopy.textContent = `No weight logged in the last ${series.days.length} days.`;
    } else {
      els.emptyCopy.textContent = 'No weight logged yet.';
    }
  }

  const n = series.days.length;
  // A bar for each day, or for each few weeks once days are too narrow. Never more than two thirds of
  // the room it has, so they stay apart
  const { size: barDays, bars } = groupBars(series.days);
  const barW = n > 20 ? Math.min(5, Math.round(((plotW * barDays) / (n - 1)) * 6.5) / 10) : 9;
  const barRx = Math.min(3, barW * 0.42);
  const xFor = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const barX = (bar) => (xFor(bar.from) + xFor(bar.to)) / 2;
  const yFor = (kg) => {
    const ratio = (kg - series.minKg) / (series.maxKg - series.minKg || 1);
    return plotBottom - ratio * plotH;
  };
  const parts = [
    '<defs>',
    '  <linearGradient id="trend-area-grad" x1="0" y1="0" x2="0" y2="1">',
    '    <stop offset="0%" stop-color="#fff200" stop-opacity="0.16" />',
    '    <stop offset="100%" stop-color="#fff200" stop-opacity="0" />',
    '  </linearGradient>',
    '</defs>',
  ];

  // Subtle horizontal gridlines + faint left Y-axis weight labels
  if (hasAnyWeight) {
    // Label every step when there is room, otherwise only the two ends
    const roomy = plotH / (series.ticks.length - 1) >= 14;
    const ticks = series.ticks
      .filter((kg) => roomy || kg === series.minKg || kg === series.maxKg)
      .map((kg) => ({ kg, y: yFor(kg) }));
    parts.push('<g data-part="Weight Y-Axis">');
    for (const t of ticks) {
      const ty = t.y.toFixed(1);
      parts.push(
        `<line x1="${padL}" y1="${ty}" x2="${(W - padR).toFixed(1)}" y2="${ty}" stroke="rgba(255,255,255,0.055)" stroke-width="1" />`,
      );
      parts.push(
        `<text x="2" y="${(t.y + 3).toFixed(1)}" fill="rgba(255,255,255,0.47)" font-size="11" font-weight="500" style="font-variant-numeric:tabular-nums">${formatWeightValue(t.kg)}</text>`,
      );
    }
    parts.push('</g>');
  }

  // Sleep bars rise from zero, with a line at the sleep target. A night not logged stays empty. A short
  // night is grey to dark blue by how close it came; a night that met the target is the sleep blue.
  if (hasAnySleep) {
    // The label shares the narrow weight scale column, so 7h 30m is written 7h30 there
    const { sleepTargetHours } = persisted.settings;
    const eightY = (sleepBaseY - computeSleepBarHeight(sleepTargetHours, sleepLaneH)).toFixed(1);
    parts.push('<g data-part="Sleep Bars">');
    parts.push(
      `<line x1="${padL}" y1="${eightY}" x2="${(W - padR).toFixed(1)}" y2="${eightY}" stroke="rgba(255,255,255,0.16)" stroke-width="1" stroke-dasharray="2 4" />`,
    );
    parts.push(
      `<text x="2" y="${(Number(eightY) + (compact ? 9 : 3)).toFixed(1)}" fill="rgba(255,255,255,0.47)" font-size="11" font-weight="500">${formatSleepShort(sleepTargetHours)}</text>`,
      // A small moon in the sleep blue under the target says this lane is sleep
      `<path transform="translate(2 ${(Number(eightY) + (compact ? 13 : 7)).toFixed(1)}) scale(0.62)" d="M13 10.5A6 6 0 0 1 5.5 3a6 6 0 1 0 7.5 7.5z" fill="var(--sleep)" opacity="0.85" data-part="Sleep Lane Moon" />`,
    );
    bars.forEach((b) => {
      const barH = computeSleepBarHeight(b.sleepHours, sleepLaneH);
      if (barH === 0) return;
      const fill = sleepBarColour(b.sleepHours, sleepTargetHours) ?? 'var(--sleep)';
      parts.push(
        `<rect x="${(barX(b) - barW / 2).toFixed(1)}" y="${(sleepBaseY - barH).toFixed(1)}" width="${barW}" height="${barH}" rx="${barRx.toFixed(1)}" fill="${fill}" />`,
      );
    });
    parts.push('</g>');
  }

  // Collect actual logged weight points (straight line segments, no smoothing, no forecast)
  const pts = [];
  series.days.forEach((d, i) => {
    if (d.weightKg !== null) {
      pts.push({ x: xFor(i), y: yFor(d.weightKg), i });
    }
  });

  const hills = persisted.settings.stepsOverlay && hasAnyWeight ? drawStepsHills(series.days, { W, xFor, top: padT, floor: plotBottom }) : '';
  parts.push(hills);
  svg.setAttribute('aria-label', barDays === 1
    ? `Weight,${hills && ' steps,'} sleep and calories by day`
    : `Weight by day, average${hills && ' steps,'} sleep and calories`);

  const lineParts = [];
  // Subtle ambient glow under the straight-segment weight line
  if (pts.length > 1) {
    const lineD = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const first = pts[0];
    const last = pts[pts.length - 1];
    const areaD = `${lineD} L ${last.x.toFixed(1)} ${plotBottom.toFixed(1)} L ${first.x.toFixed(1)} ${plotBottom.toFixed(1)} Z`;
    lineParts.push(
      `<path d="${areaD}" fill="url(#trend-area-grad)" data-part="Weight Trend Glow" />`,
    );
    // Solid between days in a row, dotted across days with no weigh-in
    const { solid, gaps, alone } = splitWeightRuns(pts, barDays);
    const toPath = (runs) =>
      runs.map((run) => run.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')).join(' ');
    if (gaps.length > 0) {
      lineParts.push(
        `<path d="${toPath(gaps)}" fill="none" stroke="var(--accent)" stroke-opacity="0.6" stroke-width="1.6" stroke-dasharray="0.1 5" stroke-linecap="round" data-part="Weight Gap Line" />`,
      );
    }
    if (solid.length > 0) {
      lineParts.push(
        `<path d="${toPath(solid)}" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" data-part="Weight Entries Line" />`,
      );
    }
    for (const p of alone) {
      lineParts.push(
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.2" fill="var(--accent)" data-part="Lone Weigh-In Point" />`,
      );
    }
  } else if (pts.length === 1) {
    lineParts.push(
      `<circle cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="4" fill="var(--accent)" data-part="Lone Weigh-In Point" />`,
    );
  }

  parts.push(...lineParts);

  // A point dropping onto the line (see dropStone): until it lands, the line and glow between its
  // neighbours wait under a cover in the background colour, which fades when it lands
  const dropIdx = dropDateKey ? series.days.findIndex((d) => d.dateKey === dropDateKey && d.weightKg !== null) : -1;
  dropAt = null;
  if (dropIdx !== -1) {
    const at = pts.findIndex((p) => p.i === dropIdx);
    const left = at > 0 ? pts[at - 1].x : 0;
    const right = at < pts.length - 1 ? pts[at + 1].x : W;
    const box = `x="${left.toFixed(1)}" y="0" width="${(right - left).toFixed(1)}" height="${(plotBottom + 1).toFixed(1)}"`;
    // The steps stay: they are drawn on the cover too
    parts.push(
      `<clipPath id="drop-clip"><rect ${box} /></clipPath>`,
      `<g id="drop-cover"><rect ${box} fill="var(--bg)" />${hills && `<g clip-path="url(#drop-clip)">${hills}</g>`}</g>`,
    );
    dropAt = { x: pts[at].x, y: pts[at].y };
  }

  // Diverging Calorie Balance Mini-Chart (aligned 1:1 with weight days above)
  const maxAbsDelta = bars.reduce((acc, b) => {
    if (b.calories === null) return acc;
    return Math.max(acc, Math.abs(b.calories - b.calorieTarget));
  }, 400);
  parts.push('<g data-part="Calorie Pulse Strip">');
  parts.push(
    `<text x="2" y="${(calBaseY + 3).toFixed(1)}" fill="rgba(255,255,255,0.47)" font-size="11" font-weight="500">kcal</text>`,
  );
  parts.push(
    `<line x1="${padL}" y1="${calBaseY.toFixed(1)}" x2="${(W - padR).toFixed(1)}" y2="${calBaseY.toFixed(1)}" stroke="rgba(255,255,255,0.08)" stroke-width="1" />`,
  );
  bars.forEach((b) => {
    const x = barX(b);
    const bar = computeCalorieBalanceBar(b.calories, b.calorieTarget, maxAbsDelta, calHalfH);
    const fill = calorieColour(b.calories, b.calorieTarget);
    if (bar.kind === 'above') {
      parts.push(
        `<rect x="${(x - barW / 2).toFixed(1)}" y="${(calBaseY - bar.height).toFixed(1)}" width="${barW.toFixed(1)}" height="${bar.height.toFixed(1)}" rx="${barRx.toFixed(1)}" fill="${fill}" />`,
      );
    } else if (bar.kind === 'below') {
      parts.push(
        `<rect x="${(x - barW / 2).toFixed(1)}" y="${calBaseY.toFixed(1)}" width="${barW.toFixed(1)}" height="${bar.height.toFixed(1)}" rx="${barRx.toFixed(1)}" fill="${fill}" />`,
      );
    } else if (bar.kind === 'exact') {
      parts.push(
        `<rect x="${(x - barW / 2).toFixed(1)}" y="${(calBaseY - 1.5).toFixed(1)}" width="${barW.toFixed(1)}" height="3" rx="1.5" fill="${fill}" />`,
      );
    }
  });
  parts.push('</g>');

  // Vertical white bar + date pill, drawn once and only moved after that
  parts.push(
    '<g id="chart-marker-group" class="chart-marker-group">' +
      `<line x1="0" y1="${padT - 4}" x2="0" y2="${(hasAnySleep ? sleepBaseY : plotBottom + 2).toFixed(1)}" stroke="var(--text)" stroke-width="2.4" stroke-linecap="round" data-part="Today Marker Bar" />` +
      '<g data-part="Graph Date Pill">' +
      '<rect y="2" height="18" rx="9" fill="#1e1e1e" />' +
      '<text y="14.5" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="600"></text>' +
      '</g></g>',
  );

  svg.innerHTML = parts.join('');
  const group = svg.querySelector('#chart-marker-group');
  marker = {
    group,
    bar: group.querySelector('line'),
    pill: group.querySelector('g'),
    box: group.querySelector('rect'),
    label: group.querySelector('text'),
    xFor,
    minX: padL,
    maxX: W - padR,
  };
  renderMarker();
}

/* The stone: a saved weight falls onto its day in the graph, lands with two rings like a stone in
   water, and the line reaches it. Only transform and opacity move, on HTML layers over the graph. */
let dropAt = null; // where the dropping point lands, in the graph's px; set by renderWeightChart
let drop = null; // { layer, timer } while a drop plays

const DROP_DELAY_MS = 90; // the entry sheet has begun to slide away
const DROP_AFTER_MENU_MS = 260; // a day's menu, which can stand over the graph, has faded
const DROP_FALL_MS = 240;
const DROP_SEEN_MS = 700; // from landing until the rings have spread and gone

function endDrop() {
  if (!drop) return;
  clearTimeout(drop.timer);
  drop.layer.remove();
  drop = null;
}

function dropStone(delay = DROP_DELAY_MS) {
  endDrop();
  const { x, y } = dropAt;
  const layer = document.createElement('div');
  layer.className = 'chart-drop';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  layer.innerHTML = '<span class="drop-ring"></span><span class="drop-ring"></span><span class="drop-stone"><span class="drop-trail"></span></span>';
  els.chartWrap.appendChild(layer);
  const [ring1, ring2, stone] = layer.children;
  const trail = stone.firstElementChild;
  const cover = els.chartSvg.querySelector('#drop-cover');
  const land = delay + DROP_FALL_MS;
  const fall = y + 16; // from just above the top of the graph

  // Falls with growing speed, as a dropped thing does (an ease-in close to t²). Unseen until it does
  stone.animate(
    [{ transform: `translateY(${-fall}px)`, opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: 'translateY(0)', opacity: 1 }],
    { duration: DROP_FALL_MS, delay, easing: 'cubic-bezier(0.11, 0, 0.5, 0)', fill: 'backwards' },
  );
  trail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, delay: land, fill: 'forwards' });
  // Rests a moment on the line, then sinks into it
  stone.animate(
    [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.5)' }],
    { duration: 300, delay: land + 260, easing: 'ease-in', fill: 'forwards' },
  );
  ring1.animate(
    [{ opacity: 0.9, transform: 'scale(0.16)' }, { opacity: 0, transform: 'scale(1)' }],
    { duration: 560, delay: land, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' },
  );
  ring2.animate(
    [{ opacity: 0.55, transform: 'scale(0.16)' }, { opacity: 0, transform: 'scale(0.7)' }],
    { duration: 520, delay: land + 120, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' },
  );
  cover?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: land, easing: 'ease-out', fill: 'forwards' });

  // Once still, the graph is drawn again as usual (the same picture, without the cover)
  drop = {
    layer,
    timer: setTimeout(() => {
      endDrop();
      if (currentSeries) renderWeightChart(currentSeries);
    }, land + 640),
  };
}

/* The whole year on the calendar card: twelve small months, each day a square in the colours of
   the calendar's view. Tapping this month's name zooms out to it; tapping a month zooms into it. */
let yearShown = null; // the year on the card, or null while it shows a month
const yearZoom = createYearZoom({
  month: els.calMonth,
  days: els.calendarGrid,
  year: els.yearGrid,
  isYear: () => yearShown !== null,
  reduceMotion: () => reduceMotion(),
});

function renderYear() {
  const { sleepTargetHours, stepsTarget, calendarView } = persisted.settings;
  const yearCells = fillYear(els.yearGrid, {
    entries: getActiveEntries(),
    year: yearShown,
    viewed: yearShown === viewYear ? viewMonth : null,
    today: todayKey,
    calorieTarget: getDayTarget,
    sleepTargetHours,
    stepsTarget,
    view: calendarView,
  });
  const count = formatReached(yearCells, calendarView, persisted.settings);
  els.monthTitle.textContent = String(yearShown);
  renderMonthCount(count, calendarView);
  els.monthTitle.setAttribute('aria-label', `${[yearShown, count].filter(Boolean).join(', ')}, back to ${buildCalendarMonth({}, viewYear, viewMonth, todayKey).title}`);
  els.prevMonthBtn.disabled = yearShown <= firstYear(getActiveEntries(), viewYear);
  els.nextMonthBtn.disabled = yearShown >= today.getFullYear();
}

function openYear() {
  releaseDay();
  yearShown = viewYear;
  els.calendarPanel.classList.add('is-year');
  els.calMonth.inert = true;
  els.yearGrid.hidden = false;
  renderAll();
  yearZoom.play(viewMonth, true);
}

function closeYear(year, month) {
  const from = yearShown;
  const moved = year !== viewYear || month !== viewMonth;
  yearShown = null;
  viewYear = year;
  viewMonth = month;
  releaseDay();
  els.calendarPanel.classList.remove('is-year');
  els.calMonth.inert = false;
  renderAll();
  if (from === year) {
    // The month comes out of its place in the year
    yearZoom.play(month, false);
  } else {
    // Another year is on the card, so the month fades in where the year was
    yearZoom.end();
    if (!reduceMotion()) els.calMonth.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }
  if (moved && !reduceMotion()) {
    els.chartSvg.animate?.([{ opacity: 0.25 }, { opacity: 1 }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
}

function showYear(direction) {
  if (direction > 0 && yearShown >= today.getFullYear()) return;
  if (direction < 0 && yearShown <= firstYear(getActiveEntries(), viewYear)) return;
  yearShown += direction;
  renderYear();
  if (reduceMotion()) return;
  const offset = direction > 0 ? 18 : -18;
  const opts = { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
  els.yearGrid.animate?.([{ opacity: 0.25, transform: `translate3d(${offset}px, 0, 0)` }, { opacity: 1, transform: 'none' }], opts);
  els.monthTitle.animate?.([{ opacity: 0.35, transform: `translate3d(${offset / 2}px, 0, 0)` }, { opacity: 1, transform: 'none' }], opts);
}

// The year in its old colours, laid over the new one until the ripple reaches each month
function holdOldYear() {
  els.calMonth.parentElement.querySelector('.year-old')?.remove();
  const old = els.yearGrid.cloneNode(true);
  old.removeAttribute('id');
  old.removeAttribute('data-part');
  old.classList.add('year-old');
  old.setAttribute('aria-hidden', 'true');
  old.inert = true;
  els.yearGrid.after(old);
  return old;
}

// The Calories or Sleep ripple, month by month: each old month fades as the wave from the
// button reaches it, in the time rippleCrossMs gives for the months that change
function rippleYear(old) {
  const btn = els.calViewBtn.getBoundingClientRect();
  const bx = btn.left + btn.width / 2;
  const by = btn.top + btn.height / 2;
  const months = [...old.children].map((m) => {
    const r = m.lastElementChild.getBoundingClientRect();
    return { m, d: Math.hypot(r.left + r.width / 2 - bx, r.top + r.height / 2 - by) };
  });
  const nearest = Math.min(...months.map((x) => x.d));
  const farthest = Math.max(...months.map((x) => x.d));
  const daysOf = (grid, i) => grid.children[i].lastElementChild.innerHTML;
  const changed = months.filter((_, i) => daysOf(old, i) !== daysOf(els.yearGrid, i)).length;
  const crossMs = rippleCrossMs(changed);
  for (const { m, d } of months) {
    const fade = m.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: RIPPLE_FADE_MS,
      delay: ((d - nearest) / (farthest - nearest)) * crossMs,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    });
    if (d === farthest) fade.onfinish = () => old.remove();
  }
}

function createCalendarTile() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cal-cell';
  btn.dataset.part = 'Calendar Day Tile';
  const daySpan = document.createElement('span');
  daySpan.className = 'cal-day-num';
  btn.appendChild(daySpan);
  return btn;
}

// Calories view: the colour of the day's bar on the graph (see calorieColour). Sleep view: blue when the
// night reached the sleep target, red under half of it, and in between the colour of its bar on the
// graph. Steps view: one of five shades by how near the target (see stepsShade). A day not logged stays grey in all three.
function updateCalendarTile(btn, cell, view) {
  const isSleep = view === 'sleep';
  const isSteps = view === 'steps';
  const colour = isSteps ? cell.stepsColour : isSleep ? cell.sleepColour : cell.calorieColour;
  btn.dataset.date = cell.dateKey;
  btn.disabled = cell.isFuture || !cell.inMonth;
  btn.classList.toggle('is-outside', !cell.inMonth);
  btn.classList.toggle('is-future', cell.isFuture);
  btn.classList.toggle('is-today', cell.isToday);
  btn.classList.toggle('status-on', view === 'calories' && cell.status === 'on');
  btn.classList.toggle('status-sleep', isSleep && cell.sleepStatus === 'met');
  btn.classList.toggle('status-steps', isSteps && cell.stepsShade === 5);
  // A white number on the darker colours: off the target, either way, or few steps
  const isDark = isSteps ? cell.stepsShade < 5 : isSleep || cell.status !== 'on';
  btn.classList.toggle('status-off', Boolean(colour) && isDark);
  btn.classList.toggle('status-over', isSleep && cell.sleepStatus === 'missed' && !colour);
  btn.style.backgroundColor = colour ?? '';
  btn.firstElementChild.textContent = String(cell.dayNumber);
  let detail;
  if (isSteps) {
    detail = cell.steps !== null ? `${cell.steps.toLocaleString('en-US')} steps, ${cell.stepsShade === 5 ? 'target reached' : 'under target'}` : 'steps not logged';
  } else if (isSleep) {
    detail = cell.sleepHours !== null
      ? `${formatSleep(cell.sleepHours)} sleep, ${cell.sleepStatus === 'met' ? 'target reached' : 'under target'}`
      : 'sleep not logged';
  } else {
    detail = cell.calories !== null
      ? `${formatCalories(cell.calories)} kcal, ${cell.status} target`
      : 'not logged';
  }
  btn.setAttribute('aria-label', `${formatShortDate(cell.dateKey)}, ${detail}`);
}

// The days that reached the target, such as "3 of 14". It stands after the name and the year's arrows, so
// its width never moves them; the name's label says it too
function renderMonthCount(text, view) {
  els.monthCount.hidden = !text;
  els.monthCount.dataset.view = view;
  els.monthCount.lastElementChild.textContent = text.match(/^\d+ of \d+/)?.[0] ?? '';
}

const VIEW_NAMES = { calories: 'Calories', sleep: 'Sleep', steps: 'Steps' };

// The plus in the corner is there until today's weight and sleep are both in (see homePage in index.html)
function renderPlusToday() {
  const entry = getActiveEntries()[todayKey];
  els.plusTodayBtn.dataset.date = todayKey;
  els.plusTodayBtn.parentElement.classList.toggle('is-due', !(typeof entry?.weightKg === 'number' && typeof entry?.sleepHours === 'number'));
}

function renderCalendar() {
  const entries = getActiveEntries();
  const { sleepTargetHours, stepsTarget, calendarView } = persisted.settings;
  const cal = buildCalendarMonth(entries, viewYear, viewMonth, todayKey, getDayTarget, sleepTargetHours, stepsTarget);
  els.calViewBtn.dataset.view = calendarView;
  els.calViewBtn.setAttribute('aria-label', `Calendar shows ${VIEW_NAMES[calendarView]}. Tap for ${VIEW_NAMES[nextCalendarView(calendarView)]}`);
  els.calendarGrid.setAttribute('aria-label', `${VIEW_NAMES[calendarView]} by ${calendarView === 'sleep' ? 'night' : 'day'} this month`);

  // Drop the year for the current year; earlier years keep it
  const [monthName, yearText] = cal.title.split(' ');
  const isCurrentYear = viewYear === today.getFullYear();
  const longTitle = document.createElement('span');
  longTitle.className = 'month-long';
  longTitle.textContent = isCurrentYear ? monthName : cal.title;
  const shortTitle = document.createElement('span');
  shortTitle.className = 'month-short';
  shortTitle.textContent = isCurrentYear ? monthName.slice(0, 3) : `${monthName.slice(0, 3)} ${yearText}`;
  const count = formatReached(cal.cells, calendarView, persisted.settings);
  els.monthTitle.replaceChildren(longTitle, shortTitle);
  renderMonthCount(count, calendarView);
  const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();
  els.prevMonthBtn.disabled = false;
  els.nextMonthBtn.disabled = isCurrentMonth;
  // The name opens the whole year, on any month
  els.monthTitle.setAttribute('aria-label', `${[cal.title, count].filter(Boolean).join(', ')}, show the whole year`);
  if (yearShown !== null) renderYear();


  // The 42 tiles are built once; after that only what changed is touched, so a pressed tile can spring back
  if (els.calendarGrid.childElementCount !== cal.cells.length) {
    els.calendarGrid.replaceChildren(...cal.cells.map(createCalendarTile));
  }
  cal.cells.forEach((cell, i) => updateCalendarTile(els.calendarGrid.children[i], cell, calendarView));
  renderPlusToday();
  renderDayOpenBtn();
  renderSelection();
}

// Moves the selection ring without rebuilding the calendar
function renderSelection() {
  const activeKey = getActiveDateKey();
  els.calendarGrid.querySelector('.is-selected')?.classList.remove('is-selected');
  const tile = activeKey ? els.calendarGrid.querySelector(`[data-date="${activeKey}"]`) : null;
  tile?.classList.add('is-selected');
  els.calendarGrid.classList.toggle('is-spotlit', Boolean(tile));
}

// Everything on the main screen that follows the active day
function renderActiveDay() {
  if (marker) renderMarker();
  renderSelection();
  renderHeroMetrics();
  food?.renderCard();
}

// Quiet single-line readout of the picked day's calories, sleep and steps under the hero weight
function renderHeroMetrics() {
  const activeKey = getActiveDateKey();
  if (!activeKey) {
    els.heroMetrics.replaceChildren();
    return;
  }
  const entry = getActiveEntries()[activeKey];
  const parts = [];
  if (typeof entry?.calories === 'number') {
    const calSpan = document.createElement('span');
    calSpan.className = entry.calories > getDayTarget(activeKey) + 100 ? 'hero-metric-over' : 'hero-metric-ok';
    calSpan.textContent = `${formatCalories(entry.calories)} kcal`;
    parts.push(calSpan);
  }
  if (typeof entry?.sleepHours === 'number') {
    const sleepSpan = document.createElement('span');
    sleepSpan.className = 'hero-metric-sleep';
    sleepSpan.textContent = formatSleep(entry.sleepHours);
    parts.push(sleepSpan);
  }
  if (typeof entry?.steps === 'number') {
    const stepsSpan = document.createElement('span');
    stepsSpan.className = 'hero-metric-steps';
    stepsSpan.textContent = `${entry.steps.toLocaleString('en-US')} steps`;
    parts.push(stepsSpan);
  }
  els.heroMetrics.replaceChildren(...parts);
}

function renderAll(dropDateKey = null) {
  const { calorieTarget } = persisted.settings;

  els.targetInput.value = formatCalories(calorieTarget);
  els.stepsTargetInput.value = formatCalories(persisted.settings.stepsTarget);
  els.stepsTargetDec.disabled = persisted.settings.stepsTarget <= STEPS_TARGET_MIN;
  els.stepsTargetInc.disabled = persisted.settings.stepsTarget >= STEPS_TARGET_MAX;
  els.sleepTargetValue.textContent = formatSleep(persisted.settings.sleepTargetHours);
  els.sleepTargetDec.disabled = persisted.settings.sleepTargetHours <= SLEEP_TARGET_MIN;
  els.sleepTargetInc.disabled = persisted.settings.sleepTargetHours >= SLEEP_TARGET_MAX;
  if (!els.heightField.contains(document.activeElement)) renderHeight();
  els.stepsOverlay.checked = persisted.settings.stepsOverlay;

  const entries = getActiveEntries();
  const graphWindow = getGraphWindow({
    todayKey,
    viewYear,
    viewMonth,
    selectedKey: selectedDateKey,
    graphDays: persisted.settings.graphDays,
    firstKey: Object.keys(entries).sort()[0],
  });
  // Before anything is logged there is no graph to choose days for
  els.graphRange.hidden = Object.keys(entries).length === 0;
  if (graphWindow.monthName) graphRange.show(null, graphWindow.monthName);
  else graphRange.show(String(persisted.settings.graphDays));
  const series = buildWeightSeries(entries, graphWindow.endKey, graphWindow.days, getDayTarget);
  series.isCurrent = graphWindow.isCurrent;
  renderWeightChart(series, dropDateKey);
  renderCalendar();
  renderHeroMetrics();
  food?.render();
  if (activeSheet === 'settings') renderBurn();
  devModeInstance?.refresh();
}

// The calories burned a day are worked out only while Settings shows them
function renderBurn() {
  const burn = estimateBurn(persisted.entries, todayKey);
  const { value, status } = describeBurn(burn);
  els.burnValue.textContent = value;
  els.burnStatus.textContent = status;
  els.burnRow.classList.toggle('is-locked', !burn.ready);
}

/* Sheet Controls (Pre-Laid-Out Instant Open; attachSheetDrag below pulls them shut) */
// Hand the dim back from the scroll position to the stylesheet, starting any fade from where it is
function releaseDimFromScroll() {
  if (!els.backdrop.classList.contains('is-following')) return;
  els.backdrop.style.opacity = getComputedStyle(els.backdrop).opacity;
  els.backdrop.classList.add('is-dragging');
  els.backdrop.classList.remove('is-following');
  getComputedStyle(els.backdrop).opacity;
}

function clearSheetDragInline(sheetEl, backdrop = els.backdrop) {
  sheetEl.classList.remove('is-dragging');
  sheetEl.style.transform = '';
  backdrop.classList.remove('is-dragging');
  backdrop.style.opacity = '';
}

// A flicked sheet leaves on its own timing; every other open and close uses the stylesheet's
function clearFlingTiming() {
  for (const el of Object.values(sheetEls)) el.style.transition = '';
  els.backdrop.style.transition = '';
}

const sheetEls = { log: els.logSheet, settings: els.settingsSheet, food: $('food-sheet') };
// What moves when a sheet opens or closes: the sheet itself, or the scroller Settings sits in
const sheetMover = (which) => (which === 'settings' ? els.settingsScroller : sheetEls[which]);
/* The page and the sheets, each lying over the ones before it. Only the open one on top can be reached; the rest
   are inert, so that VoiceOver and the keyboard can't get behind a sheet. Called after a sheet's aria-hidden has changed */
const layers = [document.querySelector('.app-shell'), ...document.querySelectorAll('[aria-modal]')];
function reachTopLayer() {
  const top = layers.findLast((layer) => layer.getAttribute('aria-hidden') === 'false') ?? layers[0];
  for (const layer of layers) layer.inert = layer !== top;
}

let settingsTouched = false; // the finger has moved Settings since it opened

function openSheet(which) {
  activeSheet = which;
  const sheetEl = sheetEls[which];
  clearFlingTiming();

  for (const [other, otherEl] of Object.entries(sheetEls)) {
    if (other === which) continue;
    clearSheetDragInline(otherEl);
    sheetMover(other).classList.remove('is-open');
    otherEl.setAttribute('aria-hidden', 'true');
  }

  releaseDimFromScroll();
  if (which === 'settings') {
    renderBurn();
    // Rest on the open point before showing, and start below the screen by the sheet's height
    // (with no transition, then a style flush, so the slide starts from this height)
    const scroller = els.settingsScroller;
    scroller.classList.add('is-settled');
    scroller.style.setProperty('--sheet-travel', `${Math.ceil(els.settingsSheet.offsetHeight * 1.04)}px`);
    scroller.scrollTop = scroller.scrollHeight;
    getComputedStyle(scroller).transform;
    scroller.classList.remove('is-settled');
    settingsTouched = false;
  }

  clearSheetDragInline(sheetEl);
  sheetEl.setAttribute('aria-hidden', 'false');
  reachTopLayer();
  els.backdrop.setAttribute('aria-hidden', 'false');
  els.backdrop.classList.toggle('is-light', which === 'food');
  els.backdrop.classList.add('is-open');
  sheetMover(which).classList.add('is-open');
  food?.placeToast();
}

let reloadRetryTimer = 0;
let undoUntil = 0;

function triggerPendingReload() {
  if (!pendingSwReload) return;
  const undoShowing = performance.now() < undoUntil;
  if (activeSheet || food?.overSheet() || food?.isPicking() || food?.hasOpen() || food?.isComparing() || dayMenu.isOpen() || (!document.hidden && (!isLogShown || getActiveDateKey() || undoShowing))) {
    clearTimeout(reloadRetryTimer);
    reloadRetryTimer = setTimeout(triggerPendingReload, 3000);
    return;
  }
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
  disarmReset();
  swallowClicksUntil = performance.now() + 280;

  releaseDimFromScroll();
  els.backdrop.classList.remove('is-open');
  els.backdrop.setAttribute('aria-hidden', 'true');
  for (const [which, sheetEl] of Object.entries(sheetEls)) {
    clearSheetDragInline(sheetEl);
    sheetMover(which).classList.remove('is-open');
    sheetEl.setAttribute('aria-hidden', 'true');
    if (sheetEl.contains(document.activeElement)) document.activeElement.blur();
  }
  reachTopLayer();
  if (activeSheet === 'food') food.closed();
  activeSheet = null;
  food?.stopPicking();
  food?.stopScan();
  if (reduceMotion()) {
    food?.closeSet();
    food?.closeSub();
  }
  food?.placeToast();
  scheduleDayEnd();
  if (pendingSwReload) {
    setTimeout(triggerPendingReload, 300);
  }
}

/* Keep the sheet, and its Save button, above the on-screen keyboard */
let keyboardLift = 0;

// The height the sheets and the dim cover: the whole screen in a Home Screen app, even where iOS
// tells the page the screen is shorter by the status bar's height (see the end of styles.css)
function coverHeight() {
  return els.backdrop.clientHeight || document.documentElement.clientHeight;
}

function syncKeyboardLift() {
  const vv = window.visualViewport;
  const over = food?.overSheet() ?? null;
  const keyboardHeight = activeSheet || over ? coverHeight() - vv.height : 0;
  const covered = Math.max(0, keyboardHeight - vv.offsetTop);
  // Under 80 px is a browser toolbar moving, not a keyboard. Check total keyboard height so
  // iOS scrolling the visual viewport down (large vv.offsetTop) never zeroes out Add food's lift.
  const hasKeyboard = keyboardHeight > 80;
  // The Add food screen is nearly as tall as the phone, so it makes room within itself
  const isTyping = hasKeyboard && activeSheet === 'food' && !over;
  food?.setLift(isTyping ? Math.round(covered) : 0, isTyping ? Math.round(vv.offsetTop) : 0, isTyping);
  if (activeSheet === 'settings' && !over) {
    setKeyboardLift(hasKeyboard ? settingsLift() : 0);
    return;
  }
  const sheetEl = over ?? sheetEls[activeSheet ?? 'log'];
  const room = activeSheet === 'food' && !over ? 0 : coverHeight() - sheetEl.offsetHeight;
  setKeyboardLift(hasKeyboard ? Math.max(0, Math.round(Math.min(covered, room))) : 0);
}

function setKeyboardLift(px) {
  if (px === keyboardLift) return;
  keyboardLift = px;
  document.documentElement.style.setProperty('--keyboard-lift', `${px}px`);
}

// Settings is nearly as tall as the screen, so it stays where it is and rises only as far as the row being typed
// in needs. How far iOS has moved the page itself is taken off again (below 0), or the two add up and the card
// leaves the screen. Worked out from the layout, so a card still gliding gives the same answer.
function settingsLift() {
  const sheetEl = els.settingsSheet;
  const row = sheetEl.contains(document.activeElement) ? document.activeElement.closest('.setting-row') : null;
  if (!row) return keyboardLift; // the keyboard is on its way out
  const { height, offsetTop } = window.visualViewport;
  const rowBottom = coverHeight() - sheetEl.offsetHeight - sheetEl.scrollTop + row.offsetTop + row.offsetHeight;
  const rise = Math.max(0, rowBottom - (height - KEYBOARD_BAR));
  return Math.round(rise - offsetTop);
}

// Safari moves the page to put a tapped field in the middle of the screen, also one that is in sight already.
// Focused here, in the same tap, it leaves the page alone
els.settingsSheet.addEventListener('mousedown', (e) => {
  const field = e.target.closest('input.compact-num-input') ?? e.target.closest('.height-field label')?.querySelector('input');
  if (!field || field === document.activeElement) return;
  e.preventDefault();
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
});
els.settingsSheet.addEventListener('focusin', syncKeyboardLift); // from one row to another, with the keyboard up

/* Settings follows the finger by native scrolling, and from the first touch the dim follows how
   much of it shows (a scroll-driven animation in styles.css, so no script runs per frame) */
for (const type of ['touchstart', 'pointerdown', 'wheel']) {
  els.settingsScroller.addEventListener(type, () => {
    if (activeSheet !== 'settings') return;
    settingsTouched = true;
    els.backdrop.classList.add('is-following');
  }, { passive: true });
}

els.settingsScroller.addEventListener('scroll', () => {
  if (activeSheet !== 'settings' || !settingsTouched) return;
  const top = els.settingsScroller.scrollTop;
  if (top <= 1) {
    // Already off the screen: close without sliding it a second time
    els.settingsScroller.classList.add('is-settled');
    closeSheets();
  }
}, { passive: true });

// Tapping the dim above Settings closes it, as the dim does for the entry sheet
els.settingsScroller.firstElementChild.addEventListener('click', closeSheets);
$('settings-done-btn').addEventListener('click', closeSheets);
$('log-close-btn').addEventListener('click', () => dismissSheets());

window.visualViewport?.addEventListener('resize', syncKeyboardLift);
window.visualViewport?.addEventListener('scroll', syncKeyboardLift);

/* Pulling a sheet down closes it, wherever the finger lands: its header, a button, a number, a food.
   Whatever a control does with a finger comes first (isFingerTaken), and a list that is scrolled
   down scrolls. The rules for when a pull starts and when it closes are in scale-core.js. */
const FIELD_HOLD_MS = 250; // a finger resting this long in the field being typed in moves the cursor
const PULL_CLICK_MS = 60; // a mouse let go on the button it pulled by still sends a click

// A finger that is already turning the dial or the ring, holding a stepper, on a food, or going through photos
const isFingerTaken = () => Boolean(dialDrag || ringDrag || stepTouch?.isHeld || food.holdsFinger() || lapse.holdsFinger());

function attachSheetDrag(sheetEl, backdrop = els.backdrop, close = closeSheets) {
  let pull = null; // { x, y, t where the finger landed, isHeader, isField, isOn, from, base, dy, trail, height }

  function land(target, x, y, t) {
    pull = null;
    if (!sheetEl.classList.contains('is-open')) return false;
    const list = target.closest('.food-list, .food-options, .maker-list, .food-subview, .receipt-room, [data-type] .amount-sheet');
    if (list && list.scrollTop >= 1) return false;
    pull = {
      x,
      y,
      t,
      isHeader: Boolean(target.closest('.sheet-handle, .sheet-top, .add-food-head')) && !target.closest('button'),
      isField: target === document.activeElement && target.matches('input'),
      isOn: false,
      dy: 0,
      trail: [{ y, t }],
    };
    return true;
  }

  function begin(y) {
    // From where the finger is now, so nothing jumps, and from where the sheet is if it is still sliding up
    pull.from = y;
    pull.base = new DOMMatrix(getComputedStyle(sheetEl).transform).m42 + keyboardLift;
    pull.height = sheetEl.offsetHeight || 360;
    pull.isOn = true;
    clearActivePress();
    takeBackStep();
    sheetEl.classList.add('is-dragging');
    backdrop.classList.add('is-dragging');
  }

  // Returns whether the finger moves the sheet, so the browser does nothing else with it
  function move(x, y, t) {
    if (!pull) return false;
    if (!pull.isOn) {
      const [dx, dy] = [x - pull.x, y - pull.y];
      if (pull.isHeader) {
        if (Math.abs(dy) < 4) return false;
      } else {
        const reading = readPull(dx, dy);
        if (reading === 'wait' || isFingerTaken()) return false;
        if (reading === 'other' || (pull.isField && t - pull.t > FIELD_HOLD_MS)) {
          pull = null;
          return false;
        }
      }
      begin(y);
    }
    pull.trail = [...pull.trail.filter((p) => t - p.t < 80), { y, t }];

    // 1:1 downward tracking; tactile rubber-band resistance upward
    const moved = y - pull.from;
    pull.dy = moved >= 0 ? moved : -Math.min(18, Math.pow(Math.abs(moved), 0.72));
    const at = pull.base + pull.dy;
    sheetEl.style.transform = `translate3d(0, ${(at - keyboardLift).toFixed(1)}px, 0)`;
    const progress = Math.max(0, Math.min(1, at / pull.height));
    backdrop.style.opacity = String((1 - progress * 0.85).toFixed(3));
    return true;
  }

  function end(t, isCancelled = false) {
    const ended = pull;
    pull = null;
    if (!ended?.isOn) return;
    const { dy, base, height, trail } = ended;
    const [first, last] = [trail[0], trail.at(-1)];
    // A finger that has stopped before it lifts has no speed left
    const speed = last.t > first.t && t - last.t < 80 ? (last.y - first.y) / (last.t - first.t) : 0;
    const isShut = !isCancelled && isPulledShut({ dy, travel: last.y - ended.y, speed, height, room: coverHeight() - ended.y, isHeader: ended.isHeader });
    if (isShut && speed > 0.3) {
      // Carry on at the finger's speed: this curve starts at 2.25 times its average speed
      const remaining = Math.max(0, height * 1.04 - base - dy + keyboardLift);
      const ms = Math.round(Math.max(140, Math.min(280, (2.25 * remaining) / speed)));
      sheetEl.style.transition = `transform ${ms}ms cubic-bezier(0.32, 0.72, 0, 1), visibility 0s linear ${ms}ms`;
      backdrop.style.transition = `opacity ${ms}ms cubic-bezier(0.32, 0.72, 0, 1), visibility 0s linear ${ms}ms`;
    }
    clearSheetDragInline(sheetEl, backdrop);
    swallowClicksUntil = Math.max(swallowClicksUntil, performance.now() + PULL_CLICK_MS);
    if (isShut) close();
  }

  // A finger by its touch events: its pointer is cancelled if the browser starts to scroll the list,
  // which at the top of the list moves nothing
  let touchId = null;
  sheetEl.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.changedTouches[0];
    touchId = land(e.target, t.clientX, t.clientY, e.timeStamp) ? t.identifier : null;
  }, { passive: true });
  sheetEl.addEventListener('touchmove', (e) => {
    const t = [...e.changedTouches].find((c) => c.identifier === touchId);
    if (!t) return;
    if (move(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault();
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    sheetEl.addEventListener(type, (e) => {
      if (![...e.changedTouches].some((c) => c.identifier === touchId)) return;
      touchId = null;
      end(e.timeStamp, type === 'touchcancel');
    }, { passive: true });
  }

  let pointerId = null;
  sheetEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    pointerId = land(e.target, e.clientX, e.clientY, e.timeStamp) ? e.pointerId : null;
  });
  sheetEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return;
    // Not before the pull has begun, or a click would land on the sheet in place of its button
    if (move(e.clientX, e.clientY, e.timeStamp) && !e.target.hasPointerCapture(pointerId)) sheetEl.setPointerCapture(pointerId);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    sheetEl.addEventListener(type, (e) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      end(e.timeStamp, type === 'pointercancel');
    });
  }
}

attachSheetDrag(els.logSheet, els.backdrop, () => dismissSheets());
attachSheetDrag(sheetEls.food);

function updateBudgetMeter() {
  const target = getDayTarget(logSheetDateKey);
  const raw = els.calInput.value.replace(/[^\d]/g, '');
  const val = raw === '' ? null : Number(raw);
  const meter = computeBudgetMeter(val, target);
  els.budgetMeterLabel.textContent = meter.statusText;
  els.budgetMeterLabel.classList.toggle('is-ok', !meter.isEmpty && !meter.isOver);
  els.budgetMeterLabel.classList.toggle('is-over', meter.isOver);
  food?.renderCaloriesLine(logSheetDateKey, val);
}

function syncLogSheetFields() {
  const entry = persisted.entries[logSheetDateKey];

  els.sheetDateLabel.textContent = formatRelativeDay(logSheetDateKey, todayKey);
  els.sheetNextDay.disabled = logSheetDateKey >= todayKey;

  if (!draftModes.has('weight')) {
    const logged = typeof entry?.weightKg === 'number';
    const startKg = logged ? entry.weightKg : getStartingValue(persisted.entries, 'weightKg', logSheetDateKey);
    els.weightInput.value = startKg === null ? '' : formatWeightEntry(startKg);
    suggestedInputs.delete(els.weightInput);
    if (!logged && startKg !== null) suggestedInputs.add(els.weightInput);
  }
  // The dial holds at, and its dot marks, the weight the sheet opened on: the day's own or the last one
  dialAnchor = toHundredths(getStartingValue(persisted.entries, 'weightKg', logSheetDateKey));
  setDial(readWeightHundredths());
  els.weighInLine.textContent = describeWeighIn(persisted.entries, logSheetDateKey, todayKey);

  if (!draftModes.has('calories')) {
    els.calInput.value = typeof entry?.calories === 'number' ? formatCalories(entry.calories) : '';
  }
  updateBudgetMeter();

  if (!draftModes.has('sleep')) {
    const times = getSleepTimes(persisted.entries, logSheetDateKey, persisted.settings.sleepTargetHours);
    ringBed = times.bed;
    ringWake = times.wake;
  }
  renderRing();
  syncClearButton();
  renderPhotoSlots();
  fitInputs();
}

// After an undo, an entry sheet that is open shows what is stored now. Numbers typed but not saved stay.
function refreshLogSheet() {
  if (activeSheet === 'log') syncLogSheetFields();
}

const LOG_FIELDS = { weight: 'weightKg', calories: 'calories', sleep: 'sleepHours', steps: 'steps' };

// Foods are deleted one by one; clearing the calories clears what was typed beside them
function canClearField(dateKey, field) {
  const saved = persisted.entries[dateKey]?.[field];
  return typeof saved === 'number' && !(field === 'calories' && saved === foodCalories(dateKey));
}

// Reset is offered only when the tab in view has something saved for this day
function syncClearButton() {
  disarmReset();
  const canClear = canClearField(logSheetDateKey, LOG_FIELDS[logSheetMode]);
  els.sheetClearBtn.classList.toggle('is-hidden', !canClear);
  els.sheetClearBtn.disabled = !canClear;
}

// The kcal of the foods logged on a day, or null when there are none
function foodCalories(dateKey) {
  const items = food?.itemsOn(dateKey) ?? [];
  return items.length > 0 ? sumItems(items).kcal : null;
}

// Reset takes two taps: the first asks "Tap again to reset" for 3 seconds, the second clears
let resetArmedTimer = 0;

function disarmReset() {
  clearTimeout(resetArmedTimer);
  resetArmedTimer = 0;
  els.logSheet.classList.remove('is-reset-armed');
}

function onResetTap() {
  if (els.logSheet.classList.contains('is-reset-armed')) {
    disarmReset();
    clearLogSheetField();
    return;
  }
  els.logSheet.classList.add('is-reset-armed');
  resetArmedTimer = setTimeout(disarmReset, 3000);
}

const LOG_MODES = ['weight', 'calories', 'sleep', 'photos'];

function setLogSheetMode(mode) {
  logSheetMode = mode;
  const tabs = [els.tabWeight, els.tabCalories, els.tabSleep, els.tabPhotos];
  const panes = [els.paneWeight, els.paneCalories, els.paneSleep, els.panePhotos];
  const index = LOG_MODES.indexOf(mode);
  els.modeSeg.dataset.active = String(index);
  tabs.forEach((tab, i) => {
    tab.classList.toggle('is-active', i === index);
    tab.setAttribute('aria-selected', String(i === index));
  });
  panes.forEach((pane, i) => {
    pane.classList.toggle('is-hidden', i !== index);
    pane.setAttribute('aria-hidden', String(i !== index));
    pane.inert = i !== index;
  });
  // Photos save as soon as they are taken, so there is nothing left to save on that tab
  els.sheetSaveBtn.textContent = mode === 'photos' ? 'Done' : 'Save';
  if (mode === 'photos' && els.logSheet.contains(document.activeElement)) document.activeElement.blur();
  syncClearButton();
}

function openLogSheet(mode, dateKey = todayKey) {
  logSheetDateKey = dateKey;
  draftModes.clear();
  setLogSheetMode(mode);
  syncLogSheetFields();
  openSheet('log');
}

function shakeElement(el) {
  el.classList.remove('is-shaking');
  void el.offsetWidth;
  el.classList.add('is-shaking');
}

// Keeps the unit right beside the number, whatever its length
function fitInput(input) {
  // A comma is about a third as wide as a digit
  const digits = (input.value.length || input.placeholder.length) - 0.7 * (input.value.split(',').length - 1);
  input.style.width = `${Math.max(2, digits) + 0.6}ch`;
}

function fitInputs() {
  [els.weightInput, els.calInput].forEach(fitInput);
}

document.addEventListener('input', (e) => {
  if (e.target.classList?.contains('hero-input')) fitInput(e.target);
});

// The first key typed takes the place of the number already there, so nobody has to delete it first.
// The key is put in by hand: Safari's engine loses it if the value is only emptied here.
function typeOver(input, e) {
  if (!e.inputType?.startsWith('insert') || !e.data) return;
  e.preventDefault();
  input.value = e.data;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const logInputs = { weight: els.weightInput, calories: els.calInput };
// What shakes when a tab has nothing to save, or something it can't
const shakeTargets = { ...logInputs, sleep: els.bedRing };

for (const input of [els.calInput, els.targetInput, els.stepsTargetInput]) groupWhileTyping(input);

for (const [mode, input] of Object.entries(logInputs)) {
  input.addEventListener('beforeinput', (e) => {
    if (suggestedInputs.delete(input)) typeOver(input, e);
  });
  input.addEventListener('input', () => draftModes.add(mode));
}


// What was changed on the entry sheet but not saved, leaving out what can't be saved or is stored already
function readUnsavedPatch() {
  settleDial();
  const stored = persisted.entries[logSheetDateKey];
  let patch = {};
  for (const mode of draftModes) {
    const result = mode === 'sleep' ? readSleepRing() : parseLogInput(mode, logInputs[mode].value);
    if (result.status !== 'ok') continue;
    if (mode === 'calories' && result.patch.calories < (foodCalories(logSheetDateKey) ?? 0)) continue;
    if (Object.entries(result.patch).some(([field, value]) => stored?.[field] !== value)) patch = { ...patch, ...result.patch };
  }
  return patch;
}

// Pulled down, tapped away or closed from the keyboard: a sheet that goes without Save offers to keep what was changed
function dismissSheets() {
  const patch = activeSheet === 'log' ? readUnsavedPatch() : {};
  const dateKey = logSheetDateKey;
  closeSheets();
  if (Object.keys(patch).length === 0) return;
  offerSave(`${listFieldNames(Object.keys(patch))} not saved`, () => {
    if (!guardDomainMutation('Save entry')) saveLogPatch(dateKey, patch);
  });
}

function commitLogSheet() {
  settleDial();
  // Done on the Photos tab still saves anything typed on the other tabs
  if (logSheetMode === 'photos' && draftModes.size === 0) {
    closeSheets();
    return;
  }
  const saveAction = logSheetMode === 'weight' ? 'Save weight' : logSheetMode === 'calories' ? 'Save calories' : 'Save sleep';
  if (guardDomainMutation(saveAction)) {
    closeSheets();
    return;
  }

  // Save everything typed for this day, not only the tab in view
  const typedModes = [...draftModes].filter((mode) => mode !== logSheetMode);
  const modes = logSheetMode === 'photos' ? typedModes : [logSheetMode, ...typedModes];
  let patch = {};
  for (const mode of modes) {
    const result = mode === 'sleep' ? readSleepRing() : parseLogInput(mode, logInputs[mode].value);
    // The total typed includes the foods logged, so it can't be less than they add up to
    const foodsKcal = mode === 'calories' ? foodCalories(logSheetDateKey) : null;
    if (foodsKcal !== null && result.status === 'ok' && result.patch.calories < foodsKcal) {
      setLogSheetMode(mode);
      shakeElement(shakeTargets[mode]);
      food.renderCaloriesLine(logSheetDateKey, result.patch.calories, true);
      return;
    }
    if (result.status === 'ok') {
      patch = { ...patch, ...result.patch };
    } else if (result.status === 'invalid') {
      setLogSheetMode(mode);
      shakeElement(shakeTargets[mode]);
      return;
    }
  }
  if (Object.keys(patch).length === 0) {
    if (logSheetMode === 'photos') closeSheets();
    else shakeElement(shakeTargets[logSheetMode]);
    return;
  }
  saveLogPatch(logSheetDateKey, patch);
}

// Stores what was entered for a day, null for what was cleared. Returns what takes it back
function storeEntry(dateKey, patch) {
  if ('weightKg' in patch) patch.weighedAt = timeWeighIn(persisted.entries, dateKey, new Date());
  // What the day held before, field by field (null for nothing), so the save can be undone
  const before = Object.fromEntries(Object.keys(patch).map((field) => [field, persisted.entries[dateKey]?.[field] ?? null]));
  persisted.entries = upsertEntry(persisted.entries, dateKey, patch);
  return {
    isSaved: saveState(persisted),
    before,
    undo() {
      persisted.entries = upsertEntry(persisted.entries, dateKey, before);
      saveState(persisted);
      renderAll();
    },
  };
}

// The same, and shows it. Returns also what to say
function saveEntry(dateKey, patch) {
  const { isSaved, before, undo } = storeEntry(dateKey, patch);
  // A new or changed weight on a day the graph shows drops onto the line
  const dropping = typeof patch.weightKg === 'number' && patch.weightKg !== before.weightKg && !reduceMotion();
  renderAll(dropping ? dateKey : null);
  if (dropAt) dropStone();
  return { isSaved, undo, message: `${listFieldNames(Object.keys(patch))} saved` };
}

function saveLogPatch(dateKey, patch) {
  if (!isLogShown) releaseDay();
  closeSheets();
  const { message, undo, isSaved } = saveEntry(dateKey, patch);
  offerUndo(message, undo, 3000, { isSaved });
}

// "Weight", "Weight and calories", "Weight, calories and sleep", for the fields a save or clear touched
function listFieldNames(fields) {
  const names = [['weightKg', 'weight'], ['calories', 'calories'], ['sleepHours', 'sleep'], ['steps', 'steps']]
    .filter(([field]) => fields.includes(field))
    .map(([, name]) => name);
  const text = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? 'entry';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function clearLogSheetField() {
  const clearAction =
    logSheetMode === 'weight' ? 'Clear weight entry' : logSheetMode === 'calories' ? 'Clear calories entry' : 'Clear sleep entry';
  if (guardDomainMutation(clearAction)) {
    closeSheets();
    return;
  }
  const field = LOG_FIELDS[logSheetMode];
  const { isSaved, message, undo, hadValue } = clearEntry(logSheetDateKey, field);
  // A number typed on another tab is not saved yet, so the sheet stays open on it
  draftModes.delete(logSheetMode);
  const [unsaved] = draftModes;
  if (unsaved) {
    setLogSheetMode(unsaved);
    syncLogSheetFields();
  } else {
    if (!isLogShown) releaseDay();
    closeSheets();
  }
  renderAll();
  if (hadValue) offerUndo(message, undo, 3000, { isSaved });
}

// Takes a value off a day and shows it. Returns what to say, and what brings it back
function clearEntry(dateKey, field) {
  // The time of a weigh-in goes with its weight, a night's bed and wake times with its hours, and
  // they come back with them on undo
  const times = { weightKg: ['weighedAt'], sleepHours: ['sleepBed', 'sleepWake'] }[field] ?? [];
  const previous = Object.fromEntries([field, ...times].map((f) => [f, persisted.entries[dateKey]?.[f] ?? null]));
  // The calories of the day's foods stay
  persisted.entries = upsertEntry(persisted.entries, dateKey, { [field]: field === 'calories' ? foodCalories(dateKey) : null });
  const isSaved = saveState(persisted);
  renderAll();
  return {
    isSaved,
    hadValue: previous[field] !== null,
    message: `${listFieldNames([field])} cleared`,
    undo() {
      persisted.entries = upsertEntry(persisted.entries, dateKey, previous);
      saveState(persisted);
      renderAll();
    },
  };
}

/* Daily check-in photos: a tick on the tile once taken; the photo opens only when tapped */
const PHOTO_NAMES = { body: 'Body', face: 'Face' };
const PHOTO_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const CAMERA_ICON =
  '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>';
const TICK_ICON =
  '<span class="photo-tick"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';

const photoSaving = new Set(); // keys being shrunk and stored
let undoPhotoKey = null; // the photo deleted last, which Undo brings back
let photoPick = null; // { kind, dateKey } waiting for the picker

function renderPhotoSlots(freshKind = null) {
  for (const kind of PHOTO_KINDS) {
    const slot = els.photoSlots[kind];
    const state = photoState(kind, logSheetDateKey);
    if (slot.dataset.state !== state || kind === freshKind) {
      slot.dataset.state = state;
      slot.querySelector('.photo-glyph').innerHTML = state === 'done' ? TICK_ICON : CAMERA_ICON;
      const sub = slot.querySelector('.photo-slot-sub');
      sub.textContent = state === 'saving' ? 'Saving…' : '';
      sub.hidden = state !== 'saving';
    }
    slot.classList.toggle('is-new', kind === freshKind);
    slot.setAttribute(
      'aria-label',
      `${PHOTO_NAMES[kind]} photo. ${state === 'done' ? 'Taken. Tap to view.' : state === 'saving' ? 'Saving.' : 'Not taken. Tap to take.'}`,
    );
  }
  dayMenu?.renderPhotos();
}

function photoState(kind, dateKey) {
  const key = photoKey(dateKey, kind);
  return photoSaving.has(key) ? 'saving' : photoIndex.has(key) ? 'done' : 'empty';
}

function pickPhoto(kind, dateKey = logSheetDateKey) {
  if (guardDomainMutation(`Save ${kind} photo`)) return;
  photoPick = { kind, dateKey };
  els.photoInput.value = '';
  els.photoInput.click();
}

els.photoInput.addEventListener('change', async () => {
  const file = els.photoInput.files?.[0];
  const pick = photoPick;
  photoPick = null;
  els.photoInput.value = '';
  if (!file || !pick) return;
  const key = photoKey(pick.dateKey, pick.kind);
  // A new photo takes the place of one just deleted, so there is nothing left to bring back
  if (key === undoPhotoKey) hideToast();
  undoPhotoKey = null;
  photoSaving.add(key);
  renderPhotoSlots();
  try {
    // The EXIF block sits at the start of the file; a selfie taken just now is turned to match its preview
    const info = readJpegCameraInfo(await file.slice(0, 256 * 1024).arrayBuffer());
    const record = await shrinkPhoto(file, { mirror: shouldMirrorSelfie(info, new Date()) });
    const before = photoIndex.has(key) ? await readPhoto(key) : null;
    await writePhoto(key, record);
    photoIndex.add(key);
    requestDurableStorage();
    if (viewerKey === key) await showViewerRecord(record);
    photoSaving.delete(key);
    renderPhotoSlots(pick.dateKey === logSheetDateKey ? pick.kind : null);
    lapse.onPicked();
    if (before) offerOldPhoto(pick.kind, key, before);
  } catch (err) {
    photoSaving.delete(key);
    renderPhotoSlots();
    showPhotoProblem(err, 'That photo couldn’t be opened. Try another one.');
    lapse.onPickCancel();
  }
});
els.photoInput.addEventListener('cancel', () => lapse.onPickCancel());

function showPhotoProblem(err, otherwise = 'Couldn’t save the photo. Try again.') {
  const isFull = err?.name === 'QuotaExceededError';
  showToast(isFull ? 'Couldn’t save the photo. Check storage space.' : otherwise, { duration: 4000 });
}

// A photo for today comes from Scale's own camera, with an outline to stand or fit into. A past day's was taken
// before, so it comes from the iPhone's menu, as does every photo where Scale has no camera to use.
function takePhoto(kind, dateKey) {
  if (dateKey === todayKey && navigator.mediaDevices?.getUserMedia) lapse.openAlign(kind, dateKey);
  else pickPhoto(kind, dateKey);
}

for (const kind of PHOTO_KINDS) {
  els.photoSlots[kind].addEventListener('click', () => tapPhoto(kind, logSheetDateKey, els.photoSlots[kind]));
}

// Shows the photo, growing out of what was tapped, or takes it
function tapPhoto(kind, dateKey, tile) {
  const state = photoState(kind, dateKey);
  if (state === 'done') openPhotoViewer(kind, dateKey, tile);
  else if (state === 'empty') takePhoto(kind, dateKey);
}

listPhotoKeys()
  .then((keys) => {
    photoIndex = new Set(keys);
    renderPhotoSlots();
  })
  .catch(() => {});
navigator.storage
  ?.persisted?.()
  .then((kept) => { storagePersisted = kept; })
  .catch(() => {});

/* Photo Viewer: grows out of its tile, follows the finger down, and settles back into the tile */
let viewerKind = null;
let viewerKey = null;
let viewerTile = null; // what it grew out of: a tile on the Photos tab or a button in a day's menu
let viewerUrl = null;
let viewerSize = null;
let viewerFit = null;
let viewerDrag = null;

function placeViewerImage() {
  const vw = document.documentElement.clientWidth;
  const vh = els.photoViewer.clientHeight || document.documentElement.clientHeight;
  const k = Math.min(vw / viewerSize.width, vh / viewerSize.height);
  const w = viewerSize.width * k;
  const h = viewerSize.height * k;
  viewerFit = { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
  Object.assign(els.photoViewerImg.style, { width: `${w}px`, height: `${h}px`, left: `${viewerFit.x}px`, top: `${viewerFit.y}px` });
}

async function showViewerRecord(record) {
  const url = photoUrl(record);
  els.photoViewerImg.src = url;
  if (viewerUrl) URL.revokeObjectURL(viewerUrl);
  viewerUrl = url;
  viewerSize = { width: record.width, height: record.height };
  placeViewerImage();
  await els.photoViewerImg.decode().catch(() => {});
}

// Where the photo sits when shrunk into its tile, as a transform from its full-screen place
function tileTransform() {
  const t = viewerTile.getBoundingClientRect();
  const s = Math.min(t.width / viewerFit.w, t.height / viewerFit.h);
  const dx = t.left + t.width / 2 - (viewerFit.x + (viewerFit.w * s) / 2);
  const dy = t.top + t.height / 2 - (viewerFit.y + (viewerFit.h * s) / 2);
  return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
}

function nameViewerDay() {
  if (viewerKey) els.photoViewerDay.textContent = formatRelativeDay(viewerKey.split('/')[0], todayKey);
}

function setViewerBars(visible) {
  els.photoViewerTop.classList.toggle('is-visible', visible);
  els.photoViewerBottom.classList.toggle('is-visible', visible);
}

// Keeps where an animation left off as inline style, then stops it, so a finger can take over
function holdViewerAnimations() {
  for (const el of [els.photoViewerImg, els.photoViewerBg]) {
    for (const anim of el.getAnimations()) {
      try {
        anim.commitStyles();
      } catch {
        // Ignore: the element is hidden
      }
      anim.cancel();
    }
  }
}

async function openPhotoViewer(kind, dateKey, tile) {
  if (viewerKind) return;
  const key = photoKey(dateKey, kind);
  viewerTile = tile;
  viewerKind = kind;
  viewerKey = key;
  let record = null;
  try {
    record = await readPhoto(key);
  } catch {
    record = null;
  }
  if (viewerKey !== key) return;
  if (!record) {
    viewerKind = null;
    viewerKey = null;
    photoIndex.delete(key);
    renderPhotoSlots();
    return;
  }
  els.photoViewerKind.textContent = PHOTO_NAMES[kind];
  nameViewerDay();
  holdViewerAnimations();
  els.photoViewerImg.style.transform = '';
  els.photoViewerImg.style.opacity = '';
  els.photoViewerBg.style.opacity = '';
  await showViewerRecord(record);
  if (viewerKey !== key) return;

  els.photoViewer.setAttribute('aria-hidden', 'false');
  reachTopLayer();
  els.photoViewer.classList.add('is-open');
  const quick = reduceMotion();
  const from = tileTransform();
  els.photoViewerImg.animate(
    [
      { transform: from, opacity: 0 },
      { transform: from, opacity: 1, offset: 0.15 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: quick ? 1 : 420, easing: PHOTO_EASE, fill: 'forwards' },
  );
  els.photoViewerBg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: quick ? 1 : 300, easing: 'ease', fill: 'forwards' });
  setTimeout(() => {
    if (viewerKey === key && !viewerDrag) setViewerBars(true);
  }, quick ? 0 : 220);
}

function closePhotoViewer(from = null) {
  if (!viewerKind) return;
  const key = viewerKey;
  viewerKind = null;
  viewerKey = null;
  viewerDrag = null;
  swallowClicksUntil = performance.now() + 280;
  setViewerBars(false);
  holdViewerAnimations();
  const start = from?.transform || 'none';
  const startBg = from?.bg ?? 1;
  const quick = reduceMotion();
  const duration = quick ? 1 : 340;
  const isInMenu = els.dayMenu.contains(viewerTile);
  const tileShowing = (isInMenu ? dayMenu.isOpen() : activeSheet === 'log' && logSheetMode === 'photos') && photoIndex.has(key);
  if (tileShowing) {
    const to = tileTransform();
    els.photoViewerImg.animate(
      [
        { transform: start, opacity: 1 },
        { transform: to, opacity: 1, offset: 0.8 },
        { transform: to, opacity: 0 },
      ],
      { duration, easing: PHOTO_EASE, fill: 'forwards' },
    );
  } else {
    // Deleted: there is no tile to return to, so it fades where it is
    els.photoViewerImg.animate(
      [
        { transform: start, opacity: 1 },
        { transform: start, opacity: 0 },
      ],
      { duration: quick ? 1 : 220, easing: 'ease', fill: 'forwards' },
    );
  }
  const fade = els.photoViewerBg.animate([{ opacity: startBg }, { opacity: 0 }], { duration, easing: 'ease', fill: 'forwards' });
  fade.onfinish = () => {
    if (viewerKind) return;
    els.photoViewer.classList.remove('is-open');
    els.photoViewer.setAttribute('aria-hidden', 'true');
    reachTopLayer();
    holdViewerAnimations();
    els.photoViewerImg.style.transform = '';
    els.photoViewerImg.style.opacity = '';
    els.photoViewerBg.style.opacity = '';
    els.photoViewerImg.removeAttribute('src');
    if (viewerUrl) URL.revokeObjectURL(viewerUrl);
    viewerUrl = null;
  };
}

els.photoViewer.addEventListener('pointerdown', (e) => {
  if (!viewerKind || e.target.closest('button')) return;
  holdViewerAnimations();
  viewerDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), vy: 0, dx: 0, dy: 0, moved: false };
  els.photoViewer.setPointerCapture(e.pointerId);
});

els.photoViewer.addEventListener('pointermove', (e) => {
  const drag = viewerDrag;
  if (!drag || e.pointerId !== drag.id) return;
  const now = performance.now();
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.vy = (dy - drag.dy) / Math.max(1, now - drag.t);
  drag.t = now;
  drag.dx = dx;
  drag.dy = dy;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  if (!drag.moved) {
    drag.moved = true;
    setViewerBars(false);
  }
  // Follows the finger and shrinks a little on the way down, like Photos
  const down = Math.max(0, dy);
  const s = Math.max(0.7, 1 - down / 900);
  const cx = (viewerFit.w * (1 - s)) / 2;
  const cy = (viewerFit.h * (1 - s)) / 2;
  els.photoViewerImg.style.transform = `translate3d(${(dx + cx).toFixed(1)}px, ${(dy + cy).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
  els.photoViewerImg.style.opacity = '1';
  els.photoViewerBg.style.opacity = String(Math.max(0, 1 - down / 380).toFixed(3));
});

function endViewerDrag(e) {
  const drag = viewerDrag;
  if (!drag || e.pointerId !== drag.id) return;
  viewerDrag = null;
  if (!drag.moved) {
    // A tap shows or hides the buttons
    setViewerBars(!els.photoViewerTop.classList.contains('is-visible'));
    return;
  }
  const transform = els.photoViewerImg.style.transform || 'none';
  const bg = Number(els.photoViewerBg.style.opacity || 1);
  if (e.type === 'pointerup' && (drag.dy > 110 || (drag.dy > 20 && drag.vy > 0.5))) {
    closePhotoViewer({ transform, bg });
    return;
  }
  els.photoViewerImg.style.transform = 'none';
  els.photoViewerBg.style.opacity = '1';
  const quick = reduceMotion();
  els.photoViewerImg.animate([{ transform }, { transform: 'none' }], { duration: quick ? 1 : 320, easing: PHOTO_EASE });
  els.photoViewerBg.animate([{ opacity: bg }, { opacity: 1 }], { duration: quick ? 1 : 320, easing: 'ease' });
  setViewerBars(true);
}

els.photoViewer.addEventListener('pointerup', endViewerDrag);
els.photoViewer.addEventListener('pointercancel', endViewerDrag);
window.addEventListener('resize', () => {
  if (viewerKind && viewerSize && !viewerDrag) placeViewerImage();
});

els.photoViewerClose.addEventListener('click', () => closePhotoViewer());
els.photoRetakeBtn.addEventListener('click', () => {
  // The day of the photo on screen: the sheet behind it may have moved to a new day at midnight
  if (!viewerKind) return;
  const [kind, dateKey] = [viewerKind, viewerKey.split('/')[0]];
  if (dateKey === todayKey && navigator.mediaDevices?.getUserMedia) closePhotoViewer();
  takePhoto(kind, dateKey);
});

let flipping = null; // while a photo is turned and stored, what ends when that is done
els.photoFlipBtn.addEventListener('click', async () => {
  const key = viewerKey;
  if (!key || flipping || guardDomainMutation('Flip photo')) return;
  let done;
  flipping = new Promise((resolve) => { done = resolve; });
  try {
    const record = await readPhoto(key);
    if (!record) return;
    const flipped = await flipPhoto(record);
    await writePhoto(key, flipped);
    if (viewerKey !== key) return;
    await showViewerRecord(flipped);
    // The new photo starts as its own mirror image and turns over into place
    if (!reduceMotion()) {
      els.photoViewerImg.animate(
        [{ transform: `translate3d(${viewerFit.w.toFixed(1)}px, 0, 0) scaleX(-1)` }, { transform: 'none' }],
        { duration: 360, easing: PHOTO_EASE },
      );
    }
  } catch {
    showToast('Couldn’t flip the photo. Try again.', { duration: 3000 });
  } finally {
    flipping = null;
    done();
  }
});

els.photoDeleteBtn.addEventListener('click', async () => {
  const kind = viewerKind;
  const key = viewerKey;
  if (!kind || guardDomainMutation(`Delete ${kind} photo`)) return;
  let record = null;
  try {
    await flipping; // or the turned photo would be stored after this one is gone
    record = await readPhoto(key);
    await removePhoto(key);
  } catch {
    showToast('Couldn’t delete the photo. Try again.', { duration: 3000 });
    return;
  }
  photoIndex.delete(key);
  renderPhotoSlots();
  closePhotoViewer();
  if (!record) return;
  undoUntil = performance.now() + 6000;
  undoPhotoKey = key;
  showToast(`${PHOTO_NAMES[kind]} photo deleted`, {
    duration: 6000,
    action: 'Undo',
    onClick: async () => {
      if (photoIndex.has(key) || photoSaving.has(key)) return;
      try {
        await writePhoto(key, record);
        photoIndex.add(key);
        renderPhotoSlots();
      } catch {
        showToast('Couldn’t bring the photo back.', { duration: 3000 });
      }
    },
  });
});

/* Backup: one file with every number and photo, saved through the share sheet and read back by any later Scale */
let backupBusy = false;

function renderBackupStatus() {
  let at = 0;
  try {
    at = Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0;
  } catch {
    at = 0;
  }
  if (!at) {
    els.backupStatus.textContent = '';
    els.backupStatus.hidden = true;
    return;
  }
  const day = new Date(at);
  const sameYear = day.getFullYear() === today.getFullYear();
  const label = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
  els.backupStatus.hidden = false;
  els.backupStatus.textContent = `Last saved on ${label}.`;
}

function setBackupBusy(busy, button, idleText) {
  backupBusy = busy;
  button.disabled = busy;
  button.textContent = busy ? 'Working…' : idleText;
}

// If the phone's photo storage fails, the numbers are still worth a file: hasPhotos is false then
async function makeBackupFile() {
  const { buildBackup } = await import('./backup.js');
  let photos = [];
  let hasPhotos = true;
  try {
    for (const key of (await listPhotoKeys()).sort()) {
      const record = await readPhoto(key);
      if (record) photos.push({ key, record });
    }
  } catch {
    photos = [];
    hasPhotos = false;
  }
  const parts = buildBackup({ state: persisted, food: food.getLog(), outlines: lapse.outlines(), photos, appVersion: APP_VERSION });
  return { file: new File(parts, `Scale backup ${todayKey}${hasPhotos ? '' : ' without photos'}.zip`, { type: 'application/zip' }), hasPhotos };
}

// Through the phone's share sheet, or as a download where there is none.
// Throws AbortError if the share sheet is dismissed, NotAllowedError if the tap is too long ago
async function handOver(file, title) {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
  } else {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

// readyText is for a file that took longer to make than the tap counts: a fresh tap opens the share sheet
async function shareFile(file, readyText) {
  const title = file.name.replace(/\.\w+$/, '');
  try {
    await handOver(file, title);
  } catch (err) {
    if (err?.name === 'AbortError') return;
    if (err?.name !== 'NotAllowedError') throw err;
    showToast(readyText, { duration: 0, action: 'Save', onClick: () => handOver(file, title).catch(() => {}) });
  }
}

async function handOverBackup({ file, hasPhotos }) {
  await handOver(file, 'Scale backup');
  // The day of the last backup stays that of the last whole one
  if (!hasPhotos) {
    showToast('Saved without your photos. Scale couldn’t open them.', { duration: 6000 });
    return;
  }
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
  renderBackupStatus();
}

els.backupBtn.addEventListener('click', async () => {
  if (backupBusy) return;
  setBackupBusy(true, els.backupBtn, 'Save');
  let backup = null;
  try {
    backup = await makeBackupFile();
    await handOverBackup(backup);
  } catch (err) {
    if (err?.name === 'NotAllowedError' && backup) {
      // Making a large file can outlast the tap; a fresh tap opens the share sheet
      showToast('Your backup is ready', {
        duration: 0,
        action: 'Save',
        onClick: () => handOverBackup(backup).catch(() => {}),
      });
    } else if (err?.name !== 'AbortError') {
      showToast('Couldn’t make the backup. Try again.', { duration: 4000 });
    }
  } finally {
    setBackupBusy(false, els.backupBtn, 'Save');
  }
});

function countText(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

els.restoreBtn.addEventListener('click', () => {
  if (backupBusy || guardDomainMutation('Restore from backup')) return;
  els.restoreInput.value = '';
  els.restoreInput.click();
});

// Stores the days and the foods together, or throws and leaves both as they were when there is no room
function storeBoth(state, log) {
  const before = [STORAGE_KEY, FOOD_KEY].map((key) => [key, localStorage.getItem(key)]);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(FOOD_KEY, JSON.stringify(log));
  } catch (err) {
    for (const [key, text] of before) {
      if (text === null) localStorage.removeItem(key);
      else localStorage.setItem(key, text);
    }
    throw err;
  }
}

els.restoreInput.addEventListener('change', async () => {
  const file = els.restoreInput.files?.[0];
  els.restoreInput.value = '';
  if (!file || backupBusy) return;
  setBackupBusy(true, els.restoreBtn, 'Restore');
  try {
    const { readBackup } = await import('./backup.js');
    const backup = await readBackup(await file.arrayBuffer());
    const settings = mergeSettings(persisted.settings, backup.state.settings, Object.keys(persisted.entries).length === 0);
    const { entries, daysAdded } = mergeMissingEntries(persisted.entries, backup.state.entries);
    // Foods on days this phone has none for; a day with no calories here takes its foods' total
    const restoredFood = mergeFoodLog(food.getLog(), backup.food);
    const restored = { ...persisted, settings, entries: fillFoodCalories(entries, restoredFood.log) };
    storeBoth(restored, restoredFood.log);
    Object.assign(persisted, restored);
    food.setLog(restoredFood.log);
    // The days are stored by now, so a problem with the photos doesn't undo them, but it is said
    let photosAdded = 0;
    let photoProblem = '';
    try {
      const have = backup.photos.length > 0 ? new Set(await listPhotoKeys()) : null;
      for (const { key, record } of backup.photos) {
        if (have.has(key)) continue;
        await writePhoto(key, record);
        photoIndex.add(key);
        photosAdded += 1;
      }
    } catch (err) {
      photoProblem = err?.name === 'QuotaExceededError' ? 'There isn’t room for all the photos.' : 'The photos couldn’t be saved on this phone.';
    }
    if (!photoProblem && backup.photosLost > 0) {
      photoProblem = `${countText(backup.photosLost, 'photo')} in that file ${backup.photosLost === 1 ? 'is' : 'are'} damaged.`;
    }
    const outlinesAdded = lapse.addOutlines(backup.outlines);
    requestDurableStorage();
    renderAll();
    renderPhotoSlots();
    requestAnimationFrame(syncChartSize);
    const foodDays = restoredFood.daysAdded;
    const added = [
      daysAdded && countText(daysAdded, 'day'),
      foodDays && `food on ${countText(foodDays, 'day')}`,
      photosAdded && countText(photosAdded, 'photo'),
      outlinesAdded && countText(outlinesAdded, 'photo outline'),
    ].filter(Boolean);
    const list = added.length > 2 ? `${added.slice(0, -1).join(', ')} and ${added.at(-1)}` : added.join(' and ');
    const restoredText = added.length ? `Restored ${list}.` : photoProblem ? '' : 'This phone already has everything in that backup.';
    showToast([restoredText, photoProblem].filter(Boolean).join(' '), { duration: photoProblem ? 8000 : 4000 });
  } catch (err) {
    const message =
      err?.reason === 'not-backup'
        ? 'That file isn’t a Scale backup.'
        : err?.reason === 'newer'
          ? 'That backup is from a newer Scale. Update Scale, then try again.'
          : err?.name === 'QuotaExceededError'
            ? 'There isn’t room on this phone for all of that backup.'
            : err?.reason === 'damaged'
              ? 'That backup is damaged, so nothing was restored.'
              : 'That backup couldn’t be read.';
    showToast(message, { duration: 4000 });
    renderAll();
    renderPhotoSlots();
  } finally {
    setBackupBusy(false, els.restoreBtn, 'Restore');
  }
});

renderBackupStatus();

/* Keyboard-only focus rings */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
    document.documentElement.dataset.kbd = '1';
  }
  if (e.key === 'Escape' && viewerKind) closePhotoViewer();
  else if (e.key === 'Escape' && lapse.isOpen()) {
    if (!lapse.hasMenuOpen()) lapse.close();
  }
  else if (e.key === 'Escape' && food?.overSheet()) food.dismissOver();
  else if (e.key === 'Escape' && food?.hasSub()) food.closeSub();
  else if (e.key === 'Escape' && activeSheet) dismissSheets();
  else if (e.key === 'Escape' && food?.hasOpen()) food.cancelOpened();
  else if (e.key === 'Escape' && food?.isComparing()) food.stopComparing();
});

document.addEventListener('pointerdown', () => {
  delete document.documentElement.dataset.kbd;
}, { passive: true });

/* Clicks that do nothing: right after a sheet closes, and from a finger that dragged away */
document.addEventListener('click', (e) => {
  if (performance.now() < swallowClicksUntil || (landed?.dragged && e.detail !== 0)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

/* Pointer-tracked pressed state. A finger that drags away lets the button go, and lifting it then
   does nothing: iOS and this app's own large buttons would still click. TAP_PX is about the movement
   at which an iPhone list stops reading a touch as a tap. */
let activePress = null;
let landed = null; // where the last finger came down, and whether it has dragged since
const PRESS_SLOP = 8;
const TAP_PX = 10;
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
  landed = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
  const btn = e.target.closest?.('button:not(:disabled)');
  if (!btn || btn.closest('#scale-dev-root') || btn.closest('#scale-debug-log')) return;
  clearActivePress();
  btn.classList.add('is-pressed');
  activePress = { el: btn, pointerId: e.pointerId };
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' && e.pointerId === landed?.id && Math.hypot(e.clientX - landed.x, e.clientY - landed.y) > TAP_PX) {
    landed.dragged = true;
    clearActivePress();
  }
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
  const btn = e.target.closest?.('.dock-btn, .primary-btn, .reset-btn, .icon-btn');
  if (!btn || btn.closest('#scale-dev-root') || btn.closest('#scale-debug-log')) return;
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
  const padLeft = CHART_PAD_L / rect.width;
  const padRight = CHART_PAD_R / rect.width;
  const relX = (e.clientX - rect.left) / rect.width;
  const norm = Math.max(0, Math.min(1, (relX - padLeft) / Math.max(0.01, 1 - padLeft - padRight)));
  return Math.round(norm * (currentSeries.days.length - 1));
}

let isScrubbing = false;
let scrubMoved = false;
let scrubStartIdx = null;
let scrubPrevIdx = null;

els.chartWrap.addEventListener('pointerdown', (e) => {
  const hasChartPoints = currentSeries && currentSeries.days.some((d) => d.weightKg !== null || d.sleepHours !== null || d.calories !== null);
  if (hasChartPoints && !isScrubbing) beginScrub(e);
});

function beginScrub(e) {
  clearMarkerTimers();
  clearTimeout(spotlightTimer);
  isScrubbing = true;
  scrubMoved = false;
  const activeKey = getActiveDateKey();
  scrubPrevIdx = activeKey ? currentSeries.days.findIndex((d) => d.dateKey === activeKey) : null;
  els.chartWrap.setPointerCapture(e.pointerId);
  const idx = indexFromPointerEvent(e);
  scrubStartIdx = idx;
  if (idx !== null) {
    scrubbedIndex = idx;
    renderActiveDay();
  }
}

els.chartWrap.addEventListener('pointermove', (e) => {
  if (!isScrubbing || !currentSeries) return;
  const idx = indexFromPointerEvent(e);
  if (idx !== null && idx !== scrubStartIdx) {
    scrubMoved = true;
  }
  if (idx !== null && idx !== scrubbedIndex) {
    scrubbedIndex = idx;
    renderActiveDay();
  }
});

function endScrub() {
  if (!isScrubbing) return;
  isScrubbing = false;
  if (!scrubMoved && scrubStartIdx !== null && scrubStartIdx === scrubPrevIdx) {
    releaseDay();
    renderAll();
    return;
  }
  scheduleMarkerFade();
}

els.chartWrap.addEventListener('pointerup', endScrub);
els.chartWrap.addEventListener('pointercancel', endScrub);

/* Lazy-Loaded Developer Mode (5 taps on Scale Logo or Version Footer) */
async function loadDevMode() {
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
    });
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

// Dev Mode is session-only: it closes when the app is left
window.addEventListener('pagehide', () => {
  if (devModeInstance) devModeInstance.destroy();
});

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
function animateMonthTransition(direction) {
  if (reduceMotion() || !direction) return;
  const offset = direction > 0 ? 18 : -18;
  const opts = { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
  els.calendarGrid.animate?.(
    [
      { opacity: 0.25, transform: `translate3d(${offset}px, 0, 0)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ],
    opts,
  );
  els.chartSvg.animate?.(
    [
      { opacity: 0.25, transform: `translate3d(${offset}px, 0, 0)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ],
    opts,
  );
  els.monthTitle.animate?.(
    [
      { opacity: 0.35, transform: `translate3d(${Math.round(offset * 0.5)}px, 0, 0)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ],
    opts,
  );
}

function showMonth(direction) {
  const isCurrent = viewYear === today.getFullYear() && viewMonth === today.getMonth();
  if (direction > 0 && isCurrent) return;
  const next = new Date(viewYear, viewMonth + direction, 1, 12);
  viewYear = next.getFullYear();
  viewMonth = next.getMonth();
  releaseDay();
  renderAll();
  animateMonthTransition(direction);
}

els.monthTitle.addEventListener('click', () => {
  if (yearShown !== null) closeYear(viewYear, viewMonth);
  else openYear();
});
els.prevMonthBtn.addEventListener('click', () => (yearShown !== null ? showYear(-1) : showMonth(-1)));
els.nextMonthBtn.addEventListener('click', () => (yearShown !== null ? showYear(1) : showMonth(1)));

els.yearGrid.addEventListener('click', (e) => {
  const month = e.target.closest('.year-month');
  // It still shows while it zooms away, and by then no year is open
  if (!month || month.disabled || yearShown === null) return;
  closeYear(yearShown, Number(month.dataset.month));
});

/* A touch outside an open menu only closes it: whatever is under the finger gets no tap, hold or swipe,
   and nothing scrolls. Every menu reports here as it opens and closes, and the press is caught on the
   window, before anything on the page hears of it. A touch that was already down, such as the hold that
   opened the menu, carries on. */
const openMenus = new Map(); // each open menu's element, with what closes it
const AWAY_CLICK_MS = 400; // a mouse's click follows its press; no later one is stopped
const OVER_DAY_MENU = '#toast, #photo-viewer, #lapse-sheet, #lapse-backdrop, #plus-today'; // what a photo in a day's menu brings up over it, and its save button
let isAwayPress = false;
let awayTimer = 0;

function endAwayPress() {
  clearTimeout(awayTimer);
  isAwayPress = false;
  if (!openMenus.size) window.removeEventListener('touchstart', stopAwayTouch, true);
}

function stopAwayTouch(e) {
  if (!isAwayPress) return;
  e.stopImmediatePropagation();
  if (e.cancelable) e.preventDefault(); // no scroll and no click after it
}

function setMenuOpen(root, close) {
  if (close) {
    openMenus.set(root, close);
    // Only while a menu is open, as a touch has to wait for a listener that can stop it
    window.addEventListener('touchstart', stopAwayTouch, { capture: true, passive: false });
  } else {
    openMenus.delete(root);
    if (!isAwayPress) endAwayPress();
  }
}

window.addEventListener('pointerdown', (e) => {
  if (e.isPrimary) endAwayPress();
  for (const [root, close] of [...openMenus]) {
    if (root.contains(e.target)) continue;
    if (root === els.dayMenu && e.target.closest(OVER_DAY_MENU)) continue;
    // Not for a second finger: the first one's movements must still be heard
    if (e.isPrimary) isAwayPress = true;
    close();
  }
  if (!isAwayPress) return;
  e.stopImmediatePropagation();
  e.preventDefault();
}, { capture: true });
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, () => {
    if (!isAwayPress) return;
    clearTimeout(awayTimer);
    awayTimer = setTimeout(endAwayPress, AWAY_CLICK_MS);
  }, { capture: true, passive: true });
}
window.addEventListener('click', (e) => {
  if (!isAwayPress || e.detail === 0) return; // 0: from the keyboard
  e.stopImmediatePropagation();
  e.preventDefault();
}, { capture: true });

/* A night that met the sleep target: the calendar turns to sleep, if it showed something else, and its good
   nights become a constellation (constellation.js). after: ms until then, while a weight saved with it drops
   onto the graph. Any touch ends it. */
const STARS_AFTER_RIPPLE_MS = 700;
let endStars = null; // ends the constellation, or the wait for it
let afterStarsDo = null; // what is said once it is over: it would lie over the last week

function celebrateNight(dateKey, after) {
  if (reduceMotion() || document.hidden || yearShown !== null || !els.calendarGrid.querySelector(`[data-date="${dateKey}"]:not(.is-outside)`)) return;
  const onEnd = () => {
    endStars = null;
    const say = afterStarsDo;
    afterStarsDo = null;
    say?.();
  };
  const waiting = new AbortController();
  let timer = 0;
  const begin = () => {
    waiting.abort();
    endStars = showConstellation({
      grid: els.calendarGrid,
      count: els.monthCount,
      room: els.calViewBtn.getBoundingClientRect().left - els.monthCount.getBoundingClientRect().left - 14,
      isMet: (tile) => tile.classList.contains('status-sleep'),
      date: dateKey,
      onEnd,
    });
    if (!endStars) onEnd();
  };
  const turn = () => {
    if (persisted.settings.calendarView === 'sleep') {
      begin();
      return;
    }
    switchCalendarView('sleep');
    timer = setTimeout(begin, STARS_AFTER_RIPPLE_MS);
  };
  endStars = () => {
    waiting.abort();
    clearTimeout(timer);
    onEnd();
  };
  window.addEventListener('pointerdown', endStars, { capture: true, passive: true, signal: waiting.signal });
  if (after) timer = setTimeout(turn, after);
  else turn();
}

function afterStars(say) {
  if (endStars) afterStarsDo = say;
  else say();
}

/* Holding a day opens a menu that grows out of it, with that day's weight, sleep, steps and photos to
   set and take (day-menu.js). A tap only picks the day, to read it. Nothing else on the page moves, so the day stays under the finger. The day
   is picked, and stands a little raised for as long as the menu is open. */
const DAY_HOLD_MS = 360;
function pickDay(dateKey) {
  selectedDateKey = dateKey;
  if (dateKey) els.dayOpenBtn.dataset.date = dateKey;
  clearMarkerTimers();
  scrubbedIndex = null;
  scheduleSpotlightEnd();
  renderAll();
}

// cell: the day's tile, or the plus in the corner; draft: what the menu was closed with, to go on from
function openDayMenu(cell, draft) {
  dayMenu.close(); // it lets go of the day it was about, so before the next is picked
  endStars?.();
  pickDay(cell.dataset.date);
  holdDay();
  hideToast(); // it could lie over the menu and take its taps
  clearActivePress();
  dayMenu.open(cell, draft);
}

// Brings back a day's menu that was closed without its button, with what was set in it
function reopenDayMenu(dateKey, draft, isFromCorner) {
  if (isLogShown) {
    showPage('calendar', false);
    requestAnimationFrame(() => reopenDayMenu(dateKey, draft, isFromCorner)); // a page that moves closes the menu
    return;
  }
  if (yearShown !== null) closeYear(viewYear, viewMonth);
  const tile = () => els.calendarGrid.querySelector(`[data-date="${dateKey}"]:not(.is-outside)`);
  if (!isFromCorner && !tile()) {
    [viewYear, viewMonth] = [Number(dateKey.slice(0, 4)), Number(dateKey.slice(5, 7)) - 1];
    renderAll();
  }
  openDayMenu(isFromCorner ? els.plusTodayBtn : tile(), draft);
}

dayMenu = mountDayMenu(els.dayMenu, els.calPage, els.plusTodayBtn.parentElement, {
  todayKey: () => todayKey,
  entries: getActiveEntries,
  targets: () => ({ sleepTarget: persisted.settings.sleepTargetHours }),
  // Stores a day as the menu has set it; the page shows it once the menu has closed. Returns what takes it
  // back, or null if the phone didn't store it, and then the day is as it was
  save(dateKey, patch) {
    if (guardDomainMutation('Save entry')) return null;
    const { entries } = persisted;
    const stored = storeEntry(dateKey, patch);
    if (stored.isSaved) return stored;
    persisted.entries = entries;
    showToast(UNSAVED_TEXT, { duration: 4000 });
    return null;
  },
  offerUndo: (message, undo) => afterStars(() => offerUndo(message, undo, 3000, { isLow: true })),
  // The menu closed without its button, perhaps by mistake
  offerBack: (dateKey, draft, isFromCorner) => offerUndo('Changes not saved', () => reopenDayMenu(dateKey, draft, isFromCorner), 3000, { isLow: true, action: 'Reopen' }),
  say: (message) => afterStars(() => showToast(message, { duration: 4000, isLow: true })),
  // What the open weight says over its ruler: when the last weigh-in was
  weighInLine: (dateKey) => describeWeighIn(persisted.entries, dateKey, todayKey),
  photoState,
  tapPhoto,
  openLapse: () => lapse.openLapse(),
  attachDrag,
  attachSteps,
  endSteps: endTargetHold,
  setMenuOpen,
  swallowClicks: () => { swallowClicksUntil = performance.now() + 280; },
  reduceMotion,
  // Back to the calendar as it was before the day was held, with no day lit, and with what was saved: the patch,
  // or null. A new weight drops onto the graph. metOn: the day whose night newly met the sleep target, or null
  closed({ dateKey, saved, metOn }) {
    const isPicked = !isLogShown && selectedDateKey !== null;
    if (isPicked) releaseDay();
    const dropping = isPicked && typeof saved?.weightKg === 'number' && !reduceMotion();
    if (isPicked || saved) renderAll(dropping ? dateKey : null);
    const isDropping = dropping && dropAt !== null;
    if (isDropping) dropStone(DROP_AFTER_MENU_MS);
    if (isPicked && metOn) celebrateNight(metOn, isDropping ? DROP_AFTER_MENU_MS + DROP_FALL_MS + DROP_SEEN_MS : 0);
  },
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !viewerKind && !lapse.isOpen()) dayMenu.close();
}, { capture: true });
// While something is typed iOS may move the page a little to show it, which is no reason to close
els.pages.addEventListener('scroll', () => {
  if (!dayMenu.isTyping()) dayMenu.close();
}, { passive: true });
for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, () => dayMenu.makeRoom());

// Tapping a part of the screen that does nothing else lets go of the picked day, like tapping away
els.mainStage.addEventListener('click', (e) => {
  if (isLogShown || !getActiveDateKey()) return;
  if (e.target.closest('button:not(:disabled), input, select, label, #chart-wrap, #cal-month')) return;
  releaseDay();
  renderAll();
});

// Each tile's colour as a solid paint, so the old colour can sit over the new one during the ripple
function solidTileColour(tile) {
  const bg = getComputedStyle(tile).backgroundColor;
  return bg.startsWith('rgba') ? '#191919' : bg;
}

// What a tile looks like before the change: its colour and its day number's colour and weight,
// so the old tile, number included, can sit over the new one until the wave reaches it
function readTileFace(tile) {
  const num = getComputedStyle(tile.firstElementChild);
  return { colour: solidTileColour(tile), numColour: num.color, numWeight: num.fontWeight };
}

// The new colours ripple out from the dropdown: a wave leaves the button and crosses the month,
// nudging each tile outward as it passes, and each changed tile's old colour fades as the wave
// reaches it. The wave front is a circle centred on the button. The nearest day changes in the
// first frame, with no wait, the farthest after rippleCrossMs, and the days between by their
// distance from the button. Transform and opacity only.
const RIPPLE_NUDGE_PX = 3;
const RIPPLE_FADE_MS = 140;

function rippleCalendar(oldFaces) {
  const button = els.calViewBtn.getBoundingClientRect();
  const originX = button.left + button.width / 2;
  const originY = button.top + button.height / 2;
  const tiles = [...els.calendarGrid.children];
  const offsets = tiles.map((tile) => {
    const rect = tile.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - originX;
    const dy = rect.top + rect.height / 2 - originY;
    return { dx, dy, distance: Math.hypot(dx, dy) || 1 };
  });
  const distances = offsets.filter((_, i) => !tiles[i].classList.contains('is-outside')).map((o) => o.distance);
  const nearest = Math.min(...distances);
  const farthest = Math.max(...distances);
  // Every tile's new look is read before any cover is added: reading one after adding another
  // made the browser restyle the calendar once per changed day
  const newFaces = tiles.map(readTileFace);
  const isChanged = tiles.map((tile, i) => !tile.classList.contains('is-outside')
    && (newFaces[i].colour !== oldFaces[i].colour || newFaces[i].numColour !== oldFaces[i].numColour));
  const crossMs = rippleCrossMs(isChanged.filter(Boolean).length);
  tiles.forEach((tile, i) => {
    if (tile.classList.contains('is-outside')) return;
    const { dx, dy, distance } = offsets[i];
    const delay = ((distance - nearest) / (farthest - nearest)) * crossMs;
    const nx = ((dx / distance) * RIPPLE_NUDGE_PX).toFixed(2);
    const ny = ((dy / distance) * RIPPLE_NUDGE_PX).toFixed(2);
    tile.animate(
      [
        { transform: 'none' },
        { transform: `translate3d(${nx}px, ${ny}px, 0) scale(1.04)`, offset: 0.35 },
        { transform: 'none' },
      ],
      { duration: 340, delay, easing: 'ease-in-out' },
    );
    if (!isChanged[i]) return;
    const old = oldFaces[i];
    const paint = document.createElement('span');
    paint.className = 'cal-ripple';
    paint.style.background = old.colour;
    paint.style.color = old.numColour;
    paint.style.fontWeight = old.numWeight;
    paint.textContent = tile.firstElementChild.textContent;
    tile.appendChild(paint);
    paint.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: RIPPLE_FADE_MS,
      delay,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'both',
    }).onfinish = () => paint.remove();
  });
}

/* A dropdown (.drop in styles.css): the button says what is shown now, the list holds the choices. It
   closes on a choice, a touch elsewhere (which does nothing else), a scroll or Escape. onPick gets a choice that changes what is
   shown. A button without words (no .drop-label) has a menu of things to do instead: nothing is ticked,
   and onPick gets every choice. onToggle hears of the menu opening and closing. */
function attachDropdown(root, { name, onPick, onToggle, labelFor }) {
  const button = root.querySelector('.drop-btn');
  const label = root.querySelector('.drop-label');
  const list = root.querySelector('.drop-list');
  const options = [...list.querySelectorAll('.drop-option')];
  let shown = null;
  let isOpen = false;

  // text: what the button says, for something shown that isn't one of the choices (then value is null)
  function show(value, text = labelFor?.(value) ?? options.find((o) => o.dataset.value === value)?.textContent.trim()) {
    if (!text || (value === shown && text === label.textContent)) return;
    shown = value;
    label.textContent = text;
    const spoken = options.find((o) => o.dataset.value === value)?.textContent.trim() || text;
    button.setAttribute('aria-label', `${name} ${spoken}`);
  }

  function setOpen(open) {
    if (isOpen === open) return;
    isOpen = open;
    if (open) hideToast(); // it would lie over a menu at the bottom and take its taps
    // Only here, so the list stays as it is while it closes
    if (open && label) {
      for (const option of options) {
        const isCurrent = option.dataset.value === shown;
        option.classList.toggle('is-current', isCurrent);
        option.setAttribute('aria-pressed', String(isCurrent));
      }
    }
    root.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    list.inert = !open;
    setMenuOpen(root, open ? () => setOpen(false) : null);
    onToggle?.(open);
  }

  function pick(option) {
    const hadFocus = list.contains(document.activeElement);
    if (!label) {
      setOpen(false);
      if (hadFocus) button.focus({ preventScroll: true });
      onPick(option.dataset.value);
      return;
    }
    const isNew = option.dataset.value !== shown;
    show(option.dataset.value);
    setOpen(false);
    if (hadFocus) button.focus({ preventScroll: true });
    if (!isNew) return;
    const isAbove = option.getBoundingClientRect().top < button.getBoundingClientRect().top;
    onPick(shown);
    if (reduceMotion()) return;
    // The new word rolls into the button from the side the menu is on
    label.animate?.(
      [
        { opacity: 0, transform: `translate3d(0, ${isAbove ? -110 : 110}%, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 260, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.15)' },
    );
  }

  button.addEventListener('click', () => setOpen(!isOpen));
  list.addEventListener('click', (e) => {
    const option = e.target.closest('.drop-option');
    if (option) pick(option);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen) return;
    e.stopPropagation(); // the sheet under it stays open
    setOpen(false);
    button.focus();
  }, { capture: true });
  els.mainStage.addEventListener('scroll', () => setOpen(false), { capture: true, passive: true });
  // For a menu that holds something other than choices, such as the days of a month
  function close() {
    const hadFocus = list.contains(document.activeElement);
    setOpen(false);
    if (hadFocus) button.focus({ preventScroll: true });
  }
  return { show, close };
}

// More days close up towards today, fewer spread out from it
function animateGraphRange(isMore) {
  if (reduceMotion()) return;
  els.chartSvg.animate?.(
    [
      { opacity: 0.25, transform: `scaleX(${isMore ? 1.1 : 0.92})` },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  );
}

const GRAPH_RANGE_SHORT = { '14': '2w', '30': '1m', '90': '90d', '365': '1y', all: 'All' };

/* How many days the graph shows, up to today. On an earlier month, and while a day picked on the
   calendar is outside those days, the button names the month instead; a choice comes back to today. */
const graphRange = attachDropdown(els.graphRange, {
  name: 'Graph shows',
  labelFor: (value) => (value === 'month' ? buildCalendarMonth({}, today.getFullYear(), today.getMonth(), todayKey).title.split(' ')[0] : GRAPH_RANGE_SHORT[value]),
  onPick(next) {
    const daysBefore = currentSeries.days.length;
    const isPastMonth = !currentSeries.isCurrent;
    persisted.settings.graphDays = next === 'all' || next === 'month' ? next : Number(next);
    saveState(persisted);
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    releaseDay();
    renderAll();
    // The year card keeps its year; only the graph moves
    if (isPastMonth && yearShown === null) animateMonthTransition(1);
    else animateGraphRange(currentSeries.days.length > daysBefore);
  },
});

function switchCalendarView(next) {
  const animate = !reduceMotion() && Boolean(els.calViewBtn.animate);
  els.calendarGrid.querySelectorAll('.cal-ripple').forEach((paint) => paint.remove());
  const inYear = yearShown !== null;
  const oldFaces = animate && !inYear ? [...els.calendarGrid.children].map(readTileFace) : null;
  const oldYear = animate && inYear ? holdOldYear() : null;
  persisted.settings.calendarView = next;
  saveState(persisted);
  renderCalendar();
  scheduleSpotlightEnd();
  if (!animate) return;
  // All three are drawn as one disc, so the new one turns into place
  els.calViewBtn.querySelector(`[data-shows="${next}"]`).animate(
    [{ transform: 'rotate(-80deg) scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 320, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
  );
  if (oldYear) rippleYear(oldYear);
  else rippleCalendar(oldFaces);
}

// From a keyboard or VoiceOver. A finger or mouse lands on the switch over the button (see startViewTouch),
// but Chromium still sends a still finger's click here, as the switch is gone by then
els.calViewBtn.addEventListener('click', () => {
  if (performance.now() - viewTouchedAt > 400) switchCalendarView(nextCalendarView(persisted.settings.calendarView));
});

els.settingsBtn.addEventListener('click', () => openSheet('settings'));
els.backdrop.addEventListener('click', dismissSheets);

els.tabWeight.addEventListener('click', () => setLogSheetMode('weight'));
els.tabCalories.addEventListener('click', () => setLogSheetMode('calories'));
els.tabSleep.addEventListener('click', () => setLogSheetMode('sleep'));
els.tabPhotos.addEventListener('click', () => setLogSheetMode('photos'));

els.sheetPrevDay.addEventListener('click', () => {
  logSheetDateKey = addDays(logSheetDateKey, -1);
  syncLogSheetFields();
});

els.sheetNextDay.addEventListener('click', () => {
  if (logSheetDateKey >= todayKey) return;
  logSheetDateKey = addDays(logSheetDateKey, 1);
  syncLogSheetFields();
});

els.calInput.addEventListener('input', updateBudgetMeter);
els.weightInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') commitLogSheet();
});
els.calInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') commitLogSheet();
});

/* Haptics the way Owl does them (Owl 2.2.2 to 2.7.4, its Learnings 38, 45, 57 and 58). A web page
   on an iPhone can't ask for a vibration, but the phone ticks when a finger drags a real iOS switch
   (`<input type="checkbox" switch>`, iOS 17.4+) past its middle. So an invisible switch lies over
   the control: the finger lands on it, and on each touchmove the switch is moved so the finger
   stays on the side it is on (no tick) or crosses to the other side when a tick is wanted. WebKit
   follows a finger on a switch only from 200 ms after it lands (`switchHeldDelay` in
   `CheckboxSwitch.cpp`), so nothing ticks before that. A switch swallows the touch (no native
   scrolling under it), so the control under it must move by script. When the finger lifts, the
   switch is taken out of the layout before WebKit sees the touchend, so it never clicks: a click
   would tick once more and its held-timer could catch the next tap. */
const HX_W = 80;
const HX_H = 40;
const HX_FAR = 400; // past any start WebKit can measure from, so every steered flip crosses
const HX_HELD_MS = 200;
const HX_GAP_MS = 45; // one flip at most every 45 ms: a fast drag purrs instead of piling up flips
const HX_STALE_MS = 140; // a tick that could not land within this is let go

function hapticSwitch(hx) {
  const host = hx.parentElement;
  let on = false;
  let landedAt = 0;
  let lastFlip = 0;
  let wanted = 0;
  let isOwed = false;
  return {
    land() {
      landedAt = performance.now();
      on = hx.checked;
      wanted = 0;
      isOwed = false;
    },
    // Owed: for something that happens once under a finger that may be quite still. It waits for the
    // finger's next movement however long that takes, or else for the finger to lift (see attachDrag)
    tick(owed = false) {
      if (!wanted) wanted = performance.now();
      isOwed ||= owed;
    },
    isOwed: () => isOwed,
    // Called from the touchmove itself, before WebKit reads the switch's box for that move
    steer(x, y) {
      const now = performance.now();
      if (wanted && !isOwed && now - wanted > HX_STALE_MS) wanted = 0;
      if (wanted && now - landedAt >= HX_HELD_MS && now - lastFlip >= HX_GAP_MS) {
        wanted = 0;
        isOwed = false;
        lastFlip = now;
        on = !on;
      }
      const box = host.getBoundingClientRect();
      // Off: the finger is far left of the switch; on: far right of it
      const left = x - box.left + (on ? -HX_FAR - HX_W : HX_FAR);
      const top = y - box.top - HX_H / 2;
      hx.style.cssText = `inset:auto;left:${left}px;top:${top}px;width:${HX_W}px;height:${HX_H}px`;
      void hx.offsetLeft;
    },
    // Out of the layout at once, so WebKit's touchend finds no switch and its timer finds no box
    lift() {
      hx.style.cssText = 'display:none';
      void hx.offsetLeft;
      setTimeout(() => {
        if (hx.style.display === 'none') hx.removeAttribute('style');
      }, HX_HELD_MS + 50);
    },
  };
}

/* A drag that starts on a haptic switch: touch events for a finger (the switch needs them), pointer
   events for a mouse or pen. Each callback gets the point, and start and move the event's time;
   move and end can call haptics.tick(). */
function attachDrag(host, hx, { start, move, end }) {
  const haptics = hapticSwitch(hx);
  let touchId = null;
  let pointerId = null;
  hx.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  host.addEventListener('touchstart', (e) => {
    if (touchId !== null || e.touches.length !== 1) return;
    const t = e.changedTouches[0];
    if (start(t.clientX, t.clientY, haptics, e.timeStamp) === false) return;
    touchId = t.identifier;
    haptics.land();
  }, { passive: true });
  host.addEventListener('touchmove', (e) => {
    const t = [...e.changedTouches].find((c) => c.identifier === touchId);
    if (!t) return;
    move(t.clientX, t.clientY, haptics, e.timeStamp);
    haptics.steer(t.clientX, t.clientY);
  }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) {
    host.addEventListener(type, (e) => {
      if (![...e.changedTouches].some((c) => c.identifier === touchId)) return;
      touchId = null;
      end(type === 'touchcancel', haptics);
      // Left where it is, the switch takes the lifting finger as a tap and ticks, like any iOS switch
      if (haptics.isOwed() && type === 'touchend') setTimeout(() => hx.removeAttribute('style'));
      else haptics.lift();
    }, { passive: true });
  }
  host.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || pointerId !== null) return;
    if (start(e.clientX, e.clientY, haptics, e.timeStamp) === false) return;
    e.preventDefault();
    pointerId = e.pointerId;
    host.setPointerCapture(e.pointerId);
  });
  host.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointerId) move(e.clientX, e.clientY, haptics, e.timeStamp);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    host.addEventListener(type, (e) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      end(type === 'pointercancel', haptics);
    });
  }
}

/* A finger on the month lands on an invisible iOS switch, so the phone can tick when the menu opens and
   at each choice the finger then slides over (see hapticSwitch). The switch takes the touch from the
   browser, so what the finger does is all read here: a tap, a hold, sliding from the hold to a choice
   and letting go on it, as in the iPhone's own menus, or a swipe up to the number. */
const PAGE_FLICK = 0.3; // px a ms: a swipe this fast changes the page however short it is
let dayTouch = null;
let dayTouchedAt = -Infinity;
let snapTimer = 0;

const findAt = (x, y, selector) => document.elementsFromPoint(x, y).find((el) => el.matches(selector));

function startDayTouch(x, y, haptics, cell) {
  const touch = { x, y, cell, option: null, isHeld: false, isDragged: false, page: null, timer: 0 };
  dayTouch = touch;
  if (!cell) return;
  cell.classList.add('is-pressed');
  touch.timer = setTimeout(() => {
    touch.isHeld = true;
    cell.classList.remove('is-pressed');
    openDayMenu(cell);
    haptics.tick(true);
  }, DAY_HOLD_MS);
}

function moveDayTouch(x, y, haptics, t) {
  const touch = dayTouch;
  if (touch.isHeld) {
    const option = findAt(x, y, '.day-menu.is-open :is(.day-row-open:not(:disabled), .day-photo)') ?? null;
    if (option === touch.option) return;
    touch.option?.classList.remove('is-pressed');
    option?.classList.add('is-pressed');
    touch.option = option;
    if (option) haptics.tick();
    return;
  }
  if (!touch.isDragged) {
    const [dx, dy] = [Math.abs(x - touch.x), Math.abs(y - touch.y)];
    if (Math.hypot(dx, dy) <= TAP_PX) return;
    touch.isDragged = true;
    clearTimeout(touch.timer);
    touch.cell?.classList.remove('is-pressed');
    if (dy <= dx) return;
    // From where the finger is now, so the page doesn't jump
    touch.page = { y, top: els.pages.scrollTop, trail: [] };
    clearTimeout(snapTimer);
    els.pages.style.scrollSnapType = 'none';
  }
  if (!touch.page) return;
  touch.page.trail = [...touch.page.trail.filter((p) => t - p.t < 80), { y, t }];
  els.pages.scrollTop = Math.min(els.pages.clientHeight, touch.page.top + touch.page.y - y); // one page at most
}

function endDayTouch(isCancelled, haptics) {
  const touch = dayTouch;
  dayTouch = null;
  dayTouchedAt = performance.now();
  clearTimeout(touch.timer);
  touch.cell?.classList.remove('is-pressed');
  touch.option?.classList.remove('is-pressed');
  if (touch.isHeld) {
    if (touch.option && !isCancelled) touch.option.click();
    swallowClicksUntil = performance.now() + 280; // the browser's own, on what now lies under the finger
  } else if (touch.page) {
    settlePage(touch.page.trail);
  } else if (!touch.isDragged && !isCancelled) {
    tapDay(touch.cell);
  }
}

// On to the page the finger was going to, or the one that shows most. The snap waits for the glide to end
function settlePage(trail) {
  const [first, last] = [trail[0], trail.at(-1)];
  const isMoving = last.t > first.t && performance.now() - last.t < 80;
  const speed = isMoving ? (first.y - last.y) / (last.t - first.t) : 0;
  showPage(Math.abs(speed) <= PAGE_FLICK ? pageShown : speed > 0 ? 'number' : 'calendar');
  snapTimer = setTimeout(restoreSnap, 1000);
}

function restoreSnap() {
  if (dayTouch?.page) return;
  clearTimeout(snapTimer);
  els.pages.style.scrollSnapType = '';
}
els.pages.addEventListener('scrollend', restoreSnap);

// Tapping a day only lights it, so its numbers can be read; holding it opens its menu. Tapping the lit day
// again, or beside the days, lets it go. The plus in the corner is there to log, so a tap on it opens the menu
function tapDay(cell) {
  const activeKey = getActiveDateKey();
  if (cell === els.plusTodayBtn) {
    swallowClicksUntil = performance.now() + 280; // the menu may lie under this finger by now
    openDayMenu(cell);
  } else if (cell && cell.dataset.date !== activeKey) {
    pickDay(cell.dataset.date);
  } else if (activeKey) {
    pickDay(null);
  }
}

attachDrag(els.calMonth, $('cal-hx'), {
  start: (x, y, haptics) => startDayTouch(x, y, haptics, findAt(x, y, '.cal-cell:not(:disabled)')),
  move: moveDayTouch,
  end: endDayTouch,
});
// The plus under a switch of its own: a tap or a hold opens today's menu, and a swipe up turns the page.
// While a day's menu is open it is the tick that saves
let savePress = null; // the finger on the tick: whether it is still over it
attachDrag(els.plusTodayBtn.parentElement, $('plus-today-hx'), {
  start(x, y, haptics) {
    savePress = null;
    if (dayMenu.isOpen()) {
      savePress = { isOver: true };
      els.plusTodayBtn.classList.add('is-pressed');
    } else {
      startDayTouch(x, y, haptics, els.plusTodayBtn);
    }
  },
  move(x, y, haptics, t) {
    if (!savePress) {
      moveDayTouch(x, y, haptics, t);
      return;
    }
    savePress.isOver = isInsideWithSlop(els.plusTodayBtn.getBoundingClientRect(), x, y);
    els.plusTodayBtn.classList.toggle('is-pressed', savePress.isOver);
  },
  end(isCancelled, haptics) {
    if (!savePress) {
      endDayTouch(isCancelled, haptics);
      return;
    }
    const { isOver } = savePress;
    savePress = null;
    dayTouchedAt = performance.now();
    swallowClicksUntil = performance.now() + 280; // the browser's own, on what now lies under the finger
    els.plusTodayBtn.classList.remove('is-pressed');
    if (isOver && !isCancelled && dayMenu.saveAll()) haptics.tick(true);
  },
});
for (const el of [els.calMonth, els.plusTodayBtn.parentElement]) el.addEventListener('contextmenu', (e) => e.preventDefault());

/* The calendar's button lies under a switch too. A tap goes on to the next view. Pressed a moment, or
   slid sideways, it spreads to the left into all three: the one under the finger fills with its colour,
   and is what the calendar shows when the finger lifts. Lifted away from them, nothing changes. A swipe
   up from here still turns the page, as one on the month does. */
const VIEW_HOLD_MS = 130;
const VIEW_SLIDE_PX = 6;
const VIEW_AWAY_PX = 60; // above or below the three, where a lifting finger picks none
const viewSlide = document.createElement('div');
viewSlide.className = 'view-slide';
viewSlide.dataset.part = 'View Slide';
viewSlide.setAttribute('aria-hidden', 'true');
viewSlide.append(...CALENDAR_VIEWS.map((view) => {
  const disc = document.createElement('span');
  disc.dataset.view = view;
  disc.append(els.calViewBtn.querySelector(`[data-shows="${view}"]`).cloneNode(true));
  return disc;
}));
els.calViewBtn.after(viewSlide);
let viewTouch = null; // null too once the touch turned out to be a swipe of the page
let viewTouchedAt = -Infinity;

function pointAtView(view) {
  viewTouch.view = view;
  for (const disc of viewSlide.children) disc.classList.toggle('is-at', disc.dataset.view === view);
}

function openViewSlide() {
  clearTimeout(viewTouch.timer);
  viewTouch.isOpen = true;
  pointAtView(persisted.settings.calendarView);
  viewSlide.classList.add('is-open');
}

function startViewTouch(x, y, haptics) {
  els.calViewBtn.classList.add('is-pressed');
  viewTouch = { x, y, view: null, isOpen: false, isMoved: false };
  viewTouch.timer = setTimeout(() => {
    openViewSlide();
    haptics.tick();
  }, VIEW_HOLD_MS);
}

function moveViewTouch(x, y, haptics, t) {
  if (!viewTouch) {
    moveDayTouch(x, y, haptics, t);
    return;
  }
  const [dx, dy] = [Math.abs(x - viewTouch.x), Math.abs(y - viewTouch.y)];
  if (!viewTouch.isOpen && dy > dx && dy > TAP_PX) {
    clearTimeout(viewTouch.timer);
    dayTouch = { x: viewTouch.x, y: viewTouch.y, cell: els.calViewBtn, option: null, isHeld: false, isDragged: false, page: null, timer: 0 };
    viewTouch = null;
    moveDayTouch(x, y, haptics, t);
    return;
  }
  if (dx > VIEW_SLIDE_PX) viewTouch.isMoved = true;
  if (!viewTouch.isMoved && dy <= VIEW_AWAY_PX) return;
  if (!viewTouch.isOpen) openViewSlide();
  let view = null;
  if (dy <= VIEW_AWAY_PX) {
    // Where the three rest, not where they are, as they are still spreading
    const last = viewSlide.lastElementChild;
    const middle = viewSlide.offsetParent.getBoundingClientRect().left + viewSlide.offsetLeft + last.offsetLeft + last.offsetWidth / 2;
    const step = last.offsetLeft - viewSlide.children[1].offsetLeft;
    const back = Math.round((middle - x) / step);
    view = CALENDAR_VIEWS.at(-1 - Math.min(CALENDAR_VIEWS.length - 1, Math.max(0, back)));
  }
  if (view === viewTouch.view) return;
  pointAtView(view);
  if (view) haptics.tick();
}

function endViewTouch(isCancelled, haptics) {
  viewTouchedAt = performance.now();
  if (!viewTouch) {
    endDayTouch(isCancelled, haptics);
    return;
  }
  const { timer, isOpen, view } = viewTouch;
  clearTimeout(timer);
  viewTouch = null;
  viewSlide.classList.remove('is-open');
  els.calViewBtn.classList.remove('is-pressed');
  if (isCancelled) return;
  const shown = persisted.settings.calendarView;
  if (!isOpen) {
    switchCalendarView(nextCalendarView(shown));
    haptics.tick(true);
  } else if (view && view !== shown) {
    switchCalendarView(view);
  }
}

attachDrag(els.calViewBtn.parentElement, $('cal-view-hx'), { start: startViewTouch, move: moveViewTouch, end: endViewTouch });

// A keyboard or VoiceOver can't hold a day, and reads its numbers from its label, so there it opens the menu
// at once. A finger's tap was read above, but Chromium still sends its click to the day
els.calendarGrid.addEventListener('click', (e) => {
  const cell = e.target.closest('.cal-cell:not(:disabled)');
  if (!cell || performance.now() - dayTouchedAt <= 400) return;
  openDayMenuSpoken(cell);
});

els.plusTodayBtn.addEventListener('click', () => {
  if (performance.now() - dayTouchedAt <= 400) return;
  if (dayMenu.isOpen()) dayMenu.saveAll();
  else openDayMenuSpoken(els.plusTodayBtn);
});

function openDayMenuSpoken(cell) {
  openDayMenu(cell);
  els.dayMenu.querySelector('.day-row-open').focus({ preventScroll: true });
}

// Should VoiceOver's double tap reach the month as a finger's tap, it only picks the day. This button,
// never seen, then opens the menu of the day picked last, also once that day has let go
function renderDayOpenBtn() {
  const { date } = els.dayOpenBtn.dataset;
  const cell = date && els.calendarGrid.querySelector(`.cal-cell:not(:disabled)[data-date="${date}"]`);
  els.dayOpenBtn.hidden = !cell;
  if (cell) els.dayOpenBtn.textContent = `Log or change ${formatShortDate(date)}`;
}

els.dayOpenBtn.addEventListener('click', () => {
  openDayMenuSpoken(els.calendarGrid.querySelector(`[data-date="${els.dayOpenBtn.dataset.date}"]`));
});

/* The weight dial: a ruler under the number, dragged sideways. Each tick is 0.01 kg. The finger
   moves it by script (a haptic switch lies over it, so it can't scroll natively); let go, it
   glides on at the finger's speed and slows onto a tick, moved by transform only. It holds 10 kg
   at a time around the weight in view and moves that window when the weight nears either end. */
const DIAL_TICK_PX = 8;
const DIAL_TICKS = 1001; // 10 kg in hundredths, plus the last tick
const DIAL_EDGE = 150; // ticks from either end where the window moves
const DIAL_MIN = 2000; // hundredths of a kg, the range a typed weight accepts
const DIAL_MAX = 40000;
const DIAL_START = 7400; // where the dial rests when no weight was ever logged
const DIAL_DETENT = 3; // hundredths (24 px of finger) either side of the anchor where the value holds
const DIAL_PULL = 4; // a flick that would come to rest this close to the anchor rests on it

let dialBase = null; // hundredths of a kg at the first tick, always a whole tenth
let dialShown = null; // hundredths under the needle now
let dialAnchor = null; // hundredths of the weight the sheet opened on, where the dial holds
let dialPos = 0; // hundredths under the needle, not rounded while moving
let dialGlide = 0; // the glide's animation frame
let dialRest = 0; // hundredths the glide will come to rest on
let dialDrag = null; // { x, t, speed, raw, samples: [{ t, pos }], from: where it landed and what the dial showed, until it is sure to be a turn }

function toHundredths(kg) {
  return typeof kg === 'number' && Number.isFinite(kg) ? Math.round(kg * 100) : null;
}

function readWeightHundredths() {
  const text = els.weightInput.value.trim();
  const kg = Number(text.replace(',', '.'));
  if (text === '' || !Number.isFinite(kg)) return null;
  const h = Math.round(kg * 100);
  return h >= DIAL_MIN && h <= DIAL_MAX ? h : null;
}

// Labels every tenth and moves the dot, for the window that starts at dialBase
function labelDial() {
  const stops = els.weightDialTrack.children;
  if (stops.length === 0) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < DIAL_TICKS; i += 1) {
      const stop = document.createElement('span');
      stop.className = 'dial-stop';
      frag.appendChild(stop);
    }
    els.weightDialTrack.appendChild(frag);
  }
  for (let i = 0; i < DIAL_TICKS; i += 10) stops[i].dataset.label = ((dialBase + i) / 100).toFixed(1);
  els.weightDialTrack.querySelector('.is-anchor')?.classList.remove('is-anchor');
  const anchor = dialAnchor === null ? -1 : dialAnchor - dialBase;
  if (anchor >= 0 && anchor < DIAL_TICKS) stops[anchor].classList.add('is-anchor');
}

// Draws the ruler at dialPos, moving the 10 kg window first if dialPos is near either end
function placeDial() {
  const idx = dialPos - (dialBase ?? 0);
  if (dialBase === null || idx < DIAL_EDGE || idx > DIAL_TICKS - 1 - DIAL_EDGE || els.weightDialTrack.childElementCount === 0) {
    const centred = Math.round((dialPos - (DIAL_TICKS - 1) / 2) / 10) * 10;
    const base = Math.max(DIAL_MIN, Math.min(DIAL_MAX - (DIAL_TICKS - 1), centred));
    if (base !== dialBase || els.weightDialTrack.childElementCount === 0) {
      dialBase = base;
      labelDial();
    }
  }
  els.weightDialTrack.style.transform = `translate3d(${(-(dialPos - dialBase) * DIAL_TICK_PX).toFixed(2)}px, 0, 0)`;
}

function stopDialGlide() {
  cancelAnimationFrame(dialGlide);
  dialGlide = 0;
}

// Ends a glide where it was going to rest, for a Save tapped before it got there
function settleDial() {
  if (!dialGlide) return;
  stopDialGlide();
  moveDial(dialRest);
}

// Rests the dial on a weight in hundredths (null: nothing typed), without writing the number
function setDial(h) {
  stopDialGlide();
  const value = h ?? DIAL_START;
  dialPos = value;
  placeDial();
  labelDial(); // the dot moves when the sheet's day changes, even if the window doesn't
  dialShown = value;
  els.weightDial.setAttribute('aria-valuenow', (value / 100).toFixed(2));
  els.weightDial.setAttribute('aria-valuetext', h === null ? 'No weight' : formatWeight(value / 100));
}

// The number follows the dial; a value typed in already (such as 77.9 for 77.90) is left as typed
function showDialValue(h) {
  dialShown = h;
  els.weightDial.setAttribute('aria-valuenow', (h / 100).toFixed(2));
  els.weightDial.setAttribute('aria-valuetext', formatWeight(h / 100));
  if (readWeightHundredths() === h) return;
  els.weightInput.value = formatWeightEntry(h / 100);
  suggestedInputs.delete(els.weightInput);
  draftModes.add('weight');
  fitInput(els.weightInput);
}

// Moves the ruler to a position in hundredths and shows the tick under the needle; true if that tick changed
function moveDial(pos) {
  dialPos = Math.max(DIAL_MIN, Math.min(DIAL_MAX, pos));
  placeDial();
  const h = Math.round(dialPos);
  if (h === dialShown) return false;
  showDialValue(h);
  return true;
}

// Let go: carries on at the finger's speed and slows to rest exactly on a tick
function glideDial(velocity) {
  stopDialGlide();
  const from = dialPos;
  let to = Math.max(DIAL_MIN, Math.min(DIAL_MAX, Math.round(from + velocity * DIAL_GLIDE_MS)));
  // It comes back to the weight it opened on, if a flick nearly does
  if (dialAnchor !== null && Math.abs(velocity) > 0.02 && Math.abs(to - dialAnchor) <= DIAL_PULL) to = dialAnchor;
  if (to === from) return;
  // An ease-out cubic starts at 3 x its average speed: timed so it starts at the finger's speed
  const speed = Math.abs(velocity);
  const ms = Math.max(140, Math.min(1000, speed > 0.001 ? (3 * Math.abs(to - from)) / speed : 140));
  const t0 = performance.now();
  dialRest = to;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    moveDial(from + (to - from) * (1 - (1 - t) ** 3));
    dialGlide = t < 1 ? requestAnimationFrame(step) : 0;
  };
  dialGlide = requestAnimationFrame(step);
}

// The finger went down, not sideways: it pulls the sheet, so the weight is what it was
function letDialGo() {
  const { text, isDraft, isSuggested } = dialDrag.from;
  dialDrag = null;
  els.weightInput.value = text;
  if (!isDraft) draftModes.delete('weight');
  if (isSuggested) suggestedInputs.add(els.weightInput);
  fitInput(els.weightInput);
  setDial(readWeightHundredths());
}

attachDrag(els.weightDial.parentElement, els.weightDialHx, {
  start(x, y) {
    if (dialBase === null) return false;
    stopDialGlide();
    const raw = detentRaw(Math.round(dialPos) === dialAnchor ? dialAnchor : dialPos, dialAnchor, DIAL_DETENT);
    const t = performance.now();
    const from = { x, y, text: els.weightInput.value, isDraft: draftModes.has('weight'), isSuggested: suggestedInputs.has(els.weightInput) };
    dialDrag = { x, t, speed: 0, raw, samples: [{ t, pos: dialPos }], from };
    return true;
  },
  move(x, y, haptics) {
    if (!dialDrag) return;
    const { from } = dialDrag;
    if (from && readPull(x - from.x, y - from.y) !== 'wait') {
      if (y - from.y > 2 * Math.abs(x - from.x)) {
        letDialGo();
        return;
      }
      dialDrag.from = null;
    }
    const now = performance.now();
    const dx = x - dialDrag.x;
    // The finger's speed, smoothed over a few moves so one jumpy event doesn't fling the weight
    dialDrag.speed += (Math.abs(dx) / Math.max(1, now - dialDrag.t) - dialDrag.speed) * 0.5;
    dialDrag.x = x;
    dialDrag.t = now;
    dialDrag.raw = Math.max(DIAL_MIN, Math.min(DIAL_MAX, dialDrag.raw - (dx / DIAL_TICK_PX) * dialGain(dialDrag.speed)));
    if (moveDial(detentValue(dialDrag.raw, dialAnchor, DIAL_DETENT))) haptics.tick();
    dialDrag.samples.push({ t: now, pos: dialPos });
    while (dialDrag.samples.length > 2 && now - dialDrag.samples[0].t > 80) dialDrag.samples.shift();
  },
  end(cancelled) {
    if (!dialDrag) return;
    const { samples } = dialDrag;
    dialDrag = null;
    const a = samples[0];
    const b = samples[samples.length - 1];
    // A finger held still before letting go has no speed left
    const fresh = performance.now() - b.t < 60;
    const velocity = !cancelled && fresh && b.t > a.t ? (b.pos - a.pos) / (b.t - a.t) : 0;
    glideDial(velocity);
  },
});

// Arrow keys move one tick, Page Up and Page Down a tenth
els.weightDial.addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
  if (!step) return;
  e.preventDefault();
  const from = readWeightHundredths() ?? dialShown ?? DIAL_START;
  const next = Math.max(DIAL_MIN, Math.min(DIAL_MAX, from + step));
  showDialValue(next);
  setDial(next);
});

// A typed weight moves the dial to it
els.weightInput.addEventListener('input', () => {
  const h = readWeightHundredths();
  if (h !== null && h !== dialShown) setDial(h);
});

/* The bedtime ring: bed and wake times on a 24-hour clock, midnight at the top. Drag the moon or
   the sun, or the arc between them to move both; the hours slept are what lies between. */
const RING_R = 56; // radius of the track, in px (the ring's viewBox is its size in px)
const RING_STEP = 5; // minutes
const RING_GRAB_PX = 26; // a touch this close to a handle's centre takes the handle

let ringBed = 23 * 60;
let ringWake = 7 * 60;
let ringDrag = null; // { part: 'bed' | 'wake' | 'both', lastMin, bed, wake }

const wrapMinutes = (m) => ((m % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
const snapMinutes = (m) => wrapMinutes(Math.round(m / RING_STEP) * RING_STEP);

function ringPoint(minutes, r = RING_R) {
  const a = (minutes / MINUTES_PER_DAY) * 2 * Math.PI;
  return { x: r * Math.sin(a), y: -r * Math.cos(a) };
}

// Hour marks, drawn once: longer at 0, 6, 12 and 18
(() => {
  const ns = 'http://www.w3.org/2000/svg';
  for (let h = 0; h < 24; h += 1) {
    if (h === 0 || h === 12) continue;
    const quarter = h % 6 === 0;
    const a = ringPoint(h * 60, 42);
    const b = ringPoint(h * 60, quarter ? 35 : 39);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', a.x.toFixed(2));
    line.setAttribute('y1', a.y.toFixed(2));
    line.setAttribute('x2', b.x.toFixed(2));
    line.setAttribute('y2', b.y.toFixed(2));
    if (quarter) line.setAttribute('class', 'is-quarter');
    els.bedRingFace.appendChild(line);
  }
})();

function renderRing() {
  const asleep = minutesAsleep(ringBed, ringWake);
  // The arc starts at the moon and runs clockwise to the sun
  els.bedRingArc.setAttribute('stroke-dasharray', `${asleep} ${MINUTES_PER_DAY}`);
  els.bedRingArc.setAttribute('transform', `rotate(${(ringBed / 4 - 90).toFixed(2)})`);
  for (const [handle, minutes] of [[els.bedRingBed, ringBed], [els.bedRingWake, ringWake]]) {
    const p = ringPoint(minutes);
    handle.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
    handle.setAttribute('aria-valuetext', formatClock(minutes));
  }
  els.bedRingTotal.textContent = formatSleep(asleep / 60);
  els.bedTime.innerHTML = clockMarkup(ringBed);
  els.wakeTime.innerHTML = clockMarkup(ringWake);
  const days = describeSleepTimes(ringBed, ringWake, logSheetDateKey, todayKey);
  els.bedTimeDay.textContent = days.bedDay;
  els.wakeTimeDay.textContent = days.wakeDay;
}

function readSleepRing() {
  const asleep = minutesAsleep(ringBed, ringWake);
  if (asleep === 0) return { status: 'invalid' };
  return { status: 'ok', patch: { sleepHours: Math.round((asleep / 60) * 100) / 100, sleepBed: ringBed, sleepWake: ringWake } };
}

// The clock time under a point on the screen, in minutes (not yet rounded)
function ringMinutesAt(e) {
  const box = els.bedRingSvg.getBoundingClientRect();
  const x = e.clientX - (box.left + box.width / 2);
  const y = e.clientY - (box.top + box.height / 2);
  return { minutes: wrapMinutes((Math.atan2(x, -y) / (2 * Math.PI)) * MINUTES_PER_DAY), x, y };
}

function moveRing(part, deltaMinutes) {
  if (part !== 'wake') ringBed = wrapMinutes(ringBed + deltaMinutes);
  if (part !== 'bed') ringWake = wrapMinutes(ringWake + deltaMinutes);
  draftModes.add('sleep');
  renderRing();
}

// A haptic switch lies over the ring, so the phone ticks at each 5 minute step (see hapticSwitch)
attachDrag(els.bedRing, els.bedRingHx, {
  start(x, y) {
    const at = ringMinutesAt({ clientX: x, clientY: y });
    const near = (minutes) => {
      const p = ringPoint(minutes);
      return Math.hypot(at.x - p.x, at.y - p.y);
    };
    const dBed = near(ringBed);
    const dWake = near(ringWake);
    let part = null;
    if (Math.min(dBed, dWake) <= RING_GRAB_PX) part = dBed <= dWake ? 'bed' : 'wake';
    else if (Math.abs(Math.hypot(at.x, at.y) - RING_R) <= 18 && minutesAsleep(ringBed, at.minutes) <= minutesAsleep(ringBed, ringWake)) part = 'both';
    if (!part) return false;
    // Each part moves by how far the finger turns, so a handle never jumps to the finger, and the
    // raw turn is kept so slow drags still pass each 5 minute step
    ringDrag = { part, lastMin: at.minutes, bed: ringBed, wake: ringWake };
    els.bedRing.classList.add('is-dragging');
    return true;
  },
  move(x, y, haptics) {
    if (!ringDrag) return;
    const { minutes } = ringMinutesAt({ clientX: x, clientY: y });
    // The shortest way round from the last point, so crossing midnight carries on smoothly
    const turn = wrapMinutes(minutes - ringDrag.lastMin + MINUTES_PER_DAY / 2) - MINUTES_PER_DAY / 2;
    ringDrag.lastMin = minutes;
    if (ringDrag.part !== 'wake') ringDrag.bed += turn;
    if (ringDrag.part !== 'bed') ringDrag.wake += turn;
    const bed = snapMinutes(ringDrag.bed);
    const wake = snapMinutes(ringDrag.wake);
    if (bed === ringBed && wake === ringWake) return;
    ringBed = bed;
    ringWake = wake;
    draftModes.add('sleep');
    renderRing();
    haptics.tick();
  },
  end() {
    if (!ringDrag) return;
    ringDrag = null;
    els.bedRing.classList.remove('is-dragging');
  },
});

// Arrow keys move a handle 5 minutes, Page Up and Page Down an hour
for (const [handle, part] of [[els.bedRingBed, 'bed'], [els.bedRingWake, 'wake']]) {
  handle.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60 }[e.key];
    if (!step) return;
    e.preventDefault();
    moveRing(part, step);
  });
}

/* − and + beside the number: hold to step faster and faster, like delete on the iPhone keyboard */
// Calories step in whole kcal
const STEPPERS = {
  calories: {
    sizes: [10, 100, 500],
    min: 0,
    max: 25000,
    read: () => {
      const raw = els.calInput.value.replace(/[^\d]/g, '');
      return raw === '' ? null : Number(raw);
    },
    write: (kcal) => {
      els.calInput.value = formatCalories(kcal);
      updateBudgetMeter();
    },
    input: els.calInput,
  },
};

// Returns false when the value can go no further, so a held button stops
function stepField(name, dir, tier) {
  const s = STEPPERS[name];
  const current = s.read();
  if (current === null && s.start === undefined && dir < 0) return false;
  const from = current ?? s.start ?? s.min;
  const next = stepValue(from, dir, s.sizes[tier], tier > 0, s.min, s.max);
  if (next === current) return false;
  s.write(next);
  suggestedInputs.delete(s.input);
  draftModes.add(name);
  fitInputs();
  return true;
}

let activeHold = null;
let stepTouch = null; // the finger on a stepper: { pointerId, isHeld: it has begun to repeat, undo }

// The press turned out to pull the sheet, so its one step is taken back
function takeBackStep() {
  stopHold();
  stepTouch?.undo();
  stepTouch = null;
}

function stopHold() {
  if (!activeHold) return;
  clearTimeout(activeHold.timer);
  activeHold = null;
}

document.querySelectorAll('.step-btn').forEach((btn) => {
  const name = btn.dataset.step;
  const dir = Number(btn.dataset.dir);
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // Keeps the keyboard up and the field focused while stepping
    e.preventDefault();
    stopHold();
    stepTouch = null;
    const startedAt = performance.now();
    const { input } = STEPPERS[name];
    const text = input.value;
    const wasDraft = draftModes.has(name);
    if (!stepField(name, dir, 0)) return;
    const press = {
      pointerId: e.pointerId,
      isHeld: false,
      undo() {
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (!wasDraft) draftModes.delete(name);
      },
    };
    stepTouch = press;
    const hold = { pointerId: e.pointerId, btn, timer: 0 };
    const repeat = () => {
      press.isHeld = true;
      const tier = holdTier(performance.now() - startedAt);
      if (activeHold !== hold || !stepField(name, dir, tier)) return stopHold();
      hold.timer = setTimeout(repeat, HOLD_TIERS[tier].everyMs);
    };
    hold.timer = setTimeout(repeat, HOLD_FIRST_REPEAT_MS);
    activeHold = hold;
  });
  // A touch is handled from pointerdown alone: no click after it, no blur of the field, no iOS hold menu
  btn.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  // Keyboard presses arrive as a click with no pointer behind them
  btn.addEventListener('click', (e) => {
    if (e.detail === 0) stepField(name, dir, 0);
  });
});

function endStep() {
  stepTouch = null;
  stopHold();
}

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === stepTouch?.pointerId) endStep();
});
window.addEventListener('pointercancel', endStep);
window.addEventListener('pointermove', (e) => {
  // Sliding off the button lets go, as it does for any iOS button
  if (!activeHold || e.pointerId !== activeHold.pointerId) return;
  if (!isInsideWithSlop(activeHold.btn.getBoundingClientRect(), e.clientX, e.clientY)) stopHold();
}, { passive: true });
window.addEventListener('blur', endStep);
document.addEventListener('visibilitychange', endStep);

els.sheetSaveBtn.addEventListener('click', commitLogSheet);
els.sheetClearBtn.addEventListener('click', onResetTap);
// Touching anything else in the sheet takes the question back
els.logSheet.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#sheet-clear-btn')) disarmReset();
});

/* The food log: the logbook, the Add food screen and the sheet for one food (food.js) */
food = mountFood({
  persisted,
  todayKey: () => todayKey,
  activeDay: () => getActiveDateKey() || todayKey,
  dayTarget: getDayTarget,
  dayWalking: getDayWalking,
  activeSheet: () => activeSheet,
  isListShown: () => pageShown === 'list',
  // A day's calories count its foods, so the two are stored together or not at all
  saveWithFoods(log) {
    if (uiTestActive) return true;
    try {
      storeBoth(persisted, log);
      requestDurableStorage();
      return true;
    } catch {
      showToast(UNSAVED_TEXT, { duration: 4000 });
      return false;
    }
  },
  write: writeStorage,
  keepCopy,
  guard: guardDomainMutation,
  renderAll,
  offerUndo,
  offerSave,
  showToast,
  hideToast,
  shareFile,
  openSheet,
  closeSheets,
  openCalories: (day) => openLogSheet('calories', day),
  // On its own page the number opens the foods it stands for. Over them it is their heading, and does nothing
  tapNumber() {
    if (pageShown === 'number') showPage('list');
  },
  attachDrag,
  attachDropdown,
  attachSheetDrag,
  reduceMotion,
  isToast: (el) => els.toast.contains(el),
  shake: shakeElement,
  typeOver,
  clearPress: clearActivePress,
  syncKeyboard: syncKeyboardLift,
  reachTopLayer,
  swallowClicks: (ms = 280) => { swallowClicksUntil = performance.now() + ms; },
  // A sheet of its own has closed: the time the day in view has left starts again, and a waiting update may load
  settle: () => {
    scheduleDayEnd();
    if (pendingSwReload) setTimeout(triggerPendingReload, 300);
  },
  showDay: showLogDay,
});

// Keeps a photo from Scale's own camera
async function saveCameraPhoto(kind, dateKey, record) {
  if (guardDomainMutation(`Save ${kind} photo`)) return true;
  const key = photoKey(dateKey, kind);
  if (key === undoPhotoKey) hideToast();
  undoPhotoKey = null;
  let before = null;
  try {
    if (photoIndex.has(key)) before = await readPhoto(key);
    await writePhoto(key, record);
  } catch (err) {
    showPhotoProblem(err);
    return false;
  }
  photoIndex.add(key);
  requestDurableStorage();
  renderPhotoSlots(dateKey === logSheetDateKey ? kind : null);
  if (before) offerOldPhoto(kind, key, before);
  return true;
}

// Says a photo took another's place, with a tap to bring that one back
function offerOldPhoto(kind, key, before) {
  undoUntil = performance.now() + 6000;
  showToast(`${PHOTO_NAMES[kind]} photo replaced`, {
    duration: 6000,
    action: 'Undo',
    onClick: async () => {
      try {
        await writePhoto(key, before);
        if (viewerKey === key) await showViewerRecord(before);
        lapse.refresh();
      } catch (err) {
        showPhotoProblem(err);
      }
    },
  });
}

/* The photo card: a new photo taken in an outline, and all of them as a time-lapse (lapse.js) */
const lapse = mountLapse({
  reachTopLayer,
  todayKey: () => todayKey,
  entries: getActiveEntries,
  photoKeys: () => photoIndex,
  photoQuality: PHOTO_QUALITY,
  readPhoto,
  savePhoto: saveCameraPhoto,
  pickPhoto,
  read: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write: writeStorage,
  attachDropdown,
  attachSheetDrag,
  reduceMotion,
  hideToast,
  say: (message) => showToast(message, { duration: 4000 }),
  swallowClicks: () => { swallowClicksUntil = performance.now() + 280; },
});
$('lapse-btn').addEventListener('click', lapse.openLapse);

/* Settings Actions */
// Keeps a typed target on the keyboard's tick or when the field is left; one outside the limits is put back, with a word on them.
// Not only on `change`: a field whose text a script has touched, as the commas do, may send none
function keepTypedTarget(input, name, { min, max, unit }, set) {
  const keep = () => {
    const kept = formatCalories(persisted.settings[name]);
    if (input.value === kept) return;
    const digits = input.value.replace(/\D/g, '');
    if (digits !== '' && Number(digits) >= min && Number(digits) <= max) {
      set(Number(digits));
      return;
    }
    input.value = kept;
    if (digits !== '') showToast(`Enter ${formatCalories(min)} to ${formatCalories(max)} ${unit}.`, { duration: 4000 });
  };
  input.addEventListener('change', keep);
  input.addEventListener('blur', keep);
  return keep;
}

// − and + of a target in Settings, and of the steps in a day's menu. A tap is one step; held, they go on faster and
// faster, as on the entry sheet. Nothing changes before that, so a swipe that starts on a button only moves the card.
// While held only the number runs (show): it is kept (set), and the page behind drawn again, once the finger lifts.
// read: the number to go on from, or null while there is none; begin: called before the first step
let targetHold = null; // { pointerId, btn, timer, value: null until it begins to repeat, set }

function endTargetHold() {
  if (!targetHold) return;
  const { timer, value, set } = targetHold;
  clearTimeout(timer);
  targetHold = null;
  if (value !== null) set(value);
}

function attachSteps(buttons, { sizes, min, max, tiers = HOLD_TIERS }, { begin, read, show, set }) {
  buttons.forEach((btn, n) => {
    const dir = n === 0 ? -1 : 1;
    let hasRepeated = false;
    btn.addEventListener('click', () => {
      begin?.();
      const from = read();
      if (from !== null || dir > 0) set(stepValue(from ?? min, dir, sizes[0], false, min, max));
    });
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      endTargetHold();
      hasRepeated = false;
      const startedAt = performance.now();
      const hold = { pointerId: e.pointerId, btn, timer: 0, value: null, set };
      const repeat = () => {
        if (hold.value === null) begin?.();
        hasRepeated = true;
        const tier = holdTier(performance.now() - startedAt, tiers);
        const from = hold.value ?? read();
        if (from === null && dir < 0) return;
        hold.value = stepValue(from ?? min, dir, sizes[tier], tier > 0, min, max);
        show(hold.value);
        if (hold.value !== from) hold.timer = setTimeout(repeat, tiers[tier].everyMs);
      };
      hold.timer = setTimeout(repeat, HOLD_FIRST_REPEAT_MS);
      targetHold = hold;
    });
    // Once it has repeated, that finger doesn't pull the card any more, also after it slid off the button
    btn.addEventListener('touchmove', (e) => {
      if (hasRepeated && e.cancelable) e.preventDefault();
    }, { passive: false });
  });
}

function attachTargetSteps(input, name, buttons, limits, keepTyped, set) {
  attachSteps(buttons, limits, {
    begin: keepTyped, // a number still being typed comes first
    read: () => persisted.settings[name],
    show: (value) => { input.value = formatCalories(value); },
    set,
  });
}

window.addEventListener('pointerup', (e) => {
  if (e.pointerId !== targetHold?.pointerId) return;
  if (targetHold.value !== null) swallowClicksUntil = performance.now() + 280; // the hold was the press
  endTargetHold();
});
window.addEventListener('pointercancel', endTargetHold);
window.addEventListener('pointermove', (e) => {
  if (e.pointerId !== targetHold?.pointerId) return;
  if (!isInsideWithSlop(targetHold.btn.getBoundingClientRect(), e.clientX, e.clientY)) endTargetHold();
}, { passive: true });
window.addEventListener('blur', endTargetHold);
document.addEventListener('visibilitychange', endTargetHold);

const CALORIE_TARGET_MIN = 800;
const CALORIE_TARGET_MAX = 8000;

function setCalorieTarget(nextTarget) {
  if (guardDomainMutation('Change calorie target')) {
    renderAll(); // shows the target it keeps
    return;
  }
  const clamped = Math.max(CALORIE_TARGET_MIN, Math.min(CALORIE_TARGET_MAX, Math.round(nextTarget)));
  persisted.settings.calorieTarget = clamped;
  saveState(persisted);
  renderAll();
}

attachTargetSteps(
  els.targetInput,
  'calorieTarget',
  [els.targetDec, els.targetInc],
  { sizes: [50, 100, 100], min: CALORIE_TARGET_MIN, max: CALORIE_TARGET_MAX },
  keepTypedTarget(els.targetInput, 'calorieTarget', { min: CALORIE_TARGET_MIN, max: CALORIE_TARGET_MAX, unit: 'kcal' }, setCalorieTarget),
  setCalorieTarget,
);

function setStepsTarget(next) {
  if (!guardDomainMutation('Change steps target')) {
    persisted.settings.stepsTarget = clampStepsTarget(next);
    saveState(persisted);
  }
  renderAll(); // also shows the target it keeps
}

attachTargetSteps(
  els.stepsTargetInput,
  'stepsTarget',
  [els.stepsTargetDec, els.stepsTargetInc],
  { sizes: [500, 1000, 1000], min: STEPS_TARGET_MIN, max: STEPS_TARGET_MAX },
  keepTypedTarget(els.stepsTargetInput, 'stepsTarget', { min: STEPS_TARGET_MIN, max: STEPS_TARGET_MAX, unit: 'steps' }, setStepsTarget),
  setStepsTarget,
);

function setSleepTarget(nextHours) {
  if (guardDomainMutation('Change sleep target')) return;
  persisted.settings.sleepTargetHours = clampSleepTarget(nextHours);
  saveState(persisted);
  renderAll();
}

els.sleepTargetDec.addEventListener('click', () => setSleepTarget(persisted.settings.sleepTargetHours - 0.25));
els.sleepTargetInc.addEventListener('click', () => setSleepTarget(persisted.settings.sleepTargetHours + 0.25));

/* The height is kept in centimetres. Changing the unit only shows it another way, so 180 cm is still
   180 cm after a look at it in feet */
function readHeight() {
  const { cm, ft, inch } = els.heightInputs;
  return { cm: cm.value, ft: ft.value, inch: inch.value };
}

function writtenHeight() {
  const { heightCm, heightUnit } = persisted.settings;
  if (heightCm === null) return { cm: '', ft: '', inch: '' };
  if (heightUnit === 'cm') return { cm: String(Math.round(heightCm)), ft: '', inch: '' };
  const { ft, inch } = toFeet(heightCm);
  return { cm: '', ft: String(ft), inch: String(inch) };
}

// The mark stands right after the digits, one or two
function fitInches() {
  const { inch } = els.heightInputs;
  inch.style.setProperty('--digits', Math.max(1, inch.value.length));
}

function renderHeight() {
  const { heightUnit } = persisted.settings;
  for (const [name, text] of Object.entries(writtenHeight())) els.heightInputs[name].value = text;
  fitInches();
  els.heightField.dataset.shows = heightUnit;
  els.heightUnit.dataset.active = heightUnit === 'ft' ? '1' : '0';
  for (const btn of els.heightUnit.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('is-active', btn.dataset.in === heightUnit);
    btn.setAttribute('aria-checked', String(btn.dataset.in === heightUnit));
  }
}

// Stores what was typed. Emptied, the height is forgotten; one that can't be right is put back
function keepHeight() {
  const typed = readHeight();
  const written = writtenHeight();
  if (Object.keys(typed).every((name) => typed[name] === written[name])) return;
  const { heightUnit } = persisted.settings;
  const read = parseHeight(heightUnit, typed);
  if (read.status === 'invalid') {
    showToast(heightUnit === 'ft' ? 'Enter 3 ft to 8 ft 2 in, with up to 11 inches.' : `Enter ${HEIGHT_MIN_CM} to ${HEIGHT_MAX_CM} cm.`, { duration: 4000 });
  } else if (!guardDomainMutation('Change height')) {
    persisted.settings.heightCm = read.heightCm ?? null;
    saveState(persisted);
    renderAll(); // the calories from walking
  }
  renderHeight();
}

for (const input of Object.values(els.heightInputs)) {
  let isFresh = false; // the first digit typed takes the place of the number there, and the first delete takes it all
  input.addEventListener('focus', () => { isFresh = true; });
  input.addEventListener('beforeinput', (e) => {
    if (isFresh) typeOver(input, e);
    if (isFresh && e.inputType === 'deleteContentBackward') input.value = '';
    isFresh = false;
    fitInches();
  });
  input.addEventListener('input', () => {
    fitInches();
    // A height has one digit of feet, so the inches are next
    if (input === els.heightInputs.ft && /^\d$/.test(input.value)) els.heightInputs.inch.focus({ preventScroll: true });
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
  });
}
els.heightField.addEventListener('focusout', (e) => {
  if (!els.heightField.contains(e.relatedTarget)) keepHeight();
});

els.heightUnit.addEventListener('click', (e) => {
  const unit = e.target.closest('.seg-btn')?.dataset.in;
  if (!unit || unit === persisted.settings.heightUnit) return;
  keepHeight(); // the iPhone may leave the field open when a button is tapped
  if (guardDomainMutation('Change the unit of height')) return;
  persisted.settings.heightUnit = unit;
  saveState(persisted);
  renderHeight();
});

els.stepsOverlay.addEventListener('change', () => {
  if (guardDomainMutation('Show or hide steps over weight')) {
    els.stepsOverlay.checked = persisted.settings.stepsOverlay;
    return;
  }
  persisted.settings.stepsOverlay = els.stepsOverlay.checked;
  saveState(persisted);
  if (currentSeries) renderWeightChart(currentSeries);
});

function syncChartSize() {
  if (!currentSeries) return;
  const rect = els.chartWrap.getBoundingClientRect();
  const W = Math.max(200, Math.round(rect.width || 0));
  const H = Math.max(90, Math.round(rect.height || 0));
  if (W !== lastChartW || H !== lastChartH) {
    renderWeightChart(currentSeries);
  }
}

// Redraws the graph whenever its box changes size: rotation, the window, or the layout around it
new ResizeObserver(syncChartSize).observe(els.chartWrap);

/* A Home Screen app can stay open for days, so "today" has to move with the clock */
function syncToday() {
  const now = new Date();
  const nextKey = formatDateKey(now);
  if (nextKey === todayKey) return;
  const previousKey = todayKey;
  today = now;
  todayKey = nextKey;
  viewYear = today.getFullYear();
  viewMonth = today.getMonth();
  const openDay = food.openDay();
  releaseDay();
  // A logged food that is open stays so, on its own day, and so does Add food
  if (openDay && openDay !== todayKey) selectedDateKey = openDay;
  if (activeSheet === 'log') {
    // An untouched sheet moves to the new day; typed values stay with the day they were typed for
    if (logSheetDateKey === previousKey && draftModes.size === 0) logSheetDateKey = todayKey;
    syncLogSheetFields();
  }
  nameViewerDay();
  lapse.syncToday();
  food.syncToday();
  renderAll();
}

/* A day picked long ago should not quietly receive the next entry, and after a while away Scale is
   on the page it opens on again (homePage in index.html), and also after any time away that 5 in the
   morning fell in. Add food, if it was left open, is on the meal of the hour again, and after a night on the new day */
const RELEASE_AFTER_MS = 10 * 60 * 1000;
let hiddenAt = 0;

function hasMorningCome(since) {
  const five = new Date().setHours(5, 0, 0, 0);
  return since < five && Date.now() >= five;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
  } else if (Date.now() - hiddenAt > RELEASE_AFTER_MS || hasMorningCome(hiddenAt)) {
    syncToday();
    if (hasMorningCome(hiddenAt)) food.startDay();
    food.syncMeal();
    if (activeSheet || food.overSheet() || food.hasOpen()) return;
    showPage(window.homePage(), false);
    if (!getActiveDateKey()) return;
    releaseDay();
    renderAll();
  }
});

setInterval(syncToday, 30 * 1000);
window.addEventListener('pageshow', syncToday);
window.addEventListener('focus', syncToday);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncToday();
});

/* Another open copy of Scale saved something: adopt it instead of overwriting it later */
window.addEventListener('storage', (e) => {
  if (e.key === FOOD_KEY && e.newValue) {
    const log = parseFoodLog(e.newValue);
    if (!log) return;
    food.closeOver();
    food.cancelOpened();
    food.setLog(log);
    renderAll();
    return;
  }
  if (e.key !== STORAGE_KEY || !e.newValue) return;
  const incoming = parseSavedState(e.newValue);
  if (!incoming) return;
  Object.assign(persisted, incoming);
  refreshLogSheet();
  renderAll();
});

/* Zero-Touch Automatic Service Worker Updates */
if ('serviceWorker' in navigator) {
  // Listen before anything can change hands; the first install is not an update
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    pendingSwReload = true;
    triggerPendingReload();
  });
  // Tells a new worker this page is alive and will reload itself when it is safe
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'scale-ping') e.ports[0]?.postMessage('ok');
  });

  window.addEventListener('load', () => {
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

        // No check here: the script in index.html already asks for one at launch, and it stays
        // there so a build whose app.js fails to load can still be replaced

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
  });
}

renderAll();
syncPage(); // index.html may have opened it on the calendar
