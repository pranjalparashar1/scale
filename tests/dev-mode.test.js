import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { computeMenuAnchor, scoreInspectCandidate } from '../dev-mode.js';

test('computeMenuAnchor opens below right-docked pill in upper half and stays inside safe bounds', () => {
  const res = computeMenuAnchor({
    dockX: 340,
    dockY: 80,
    dockSize: 44,
    menuW: 296,
    menuH: 240,
    vw: 393,
    vh: 852,
    safe: { top: 59, right: 0, bottom: 34, left: 0 },
  });
  assert.equal(res.openAbove, false);
  assert.equal(res.isRightSide, true);
  assert.ok(res.left >= 12 && res.left + 296 <= 393 - 12);
  assert.equal(res.top, 80 + 44 + 10);
  assert.ok(res.origin.endsWith(' 0px'));
});

test('computeMenuAnchor opens above left-docked pill in lower half and anchors origin at bottom', () => {
  const res = computeMenuAnchor({
    dockX: 10,
    dockY: 640,
    dockSize: 44,
    menuW: 296,
    menuH: 240,
    vw: 393,
    vh: 852,
    safe: { top: 59, right: 0, bottom: 34, left: 0 },
  });
  assert.equal(res.openAbove, true);
  assert.equal(res.isRightSide, false);
  assert.ok(res.left >= 12);
  assert.equal(res.top, 640 - 10 - 240);
  assert.ok(res.origin.endsWith(' 240px'));
});

test('computeMenuAnchor never overflows top or bottom safe areas on compact viewports', () => {
  const safe = { top: 47, right: 0, bottom: 34, left: 0 };
  for (const dockY of [50, 200, 350, 560]) {
    for (const dockX of [10, 320]) {
      const res = computeMenuAnchor({
        dockX,
        dockY,
        dockSize: 44,
        menuW: 296,
        menuH: 250,
        vw: 375,
        vh: 667,
        safe,
      });
      assert.ok(res.left >= 12, `left overflow at (${dockX},${dockY}): ${res.left}`);
      assert.ok(res.left + 296 <= 375 - 12, `right overflow at (${dockX},${dockY})`);
      assert.ok(res.top >= 55, `top safe-area overflow at (${dockX},${dockY}): ${res.top}`);
      assert.ok(res.top + 250 <= 667 - 46, `bottom safe-area overflow at (${dockX},${dockY}): ${res.top}`);
    }
  }
});

test('every DOM ID referenced by app.js exists in index.html', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const js = fs.readFileSync('app.js', 'utf8');
  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const jsIds = [...js.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
  const missing = jsIds.filter((id) => !htmlIds.has(id));
  assert.deepEqual(missing, [], `Missing DOM IDs in index.html: ${missing.join(', ')}`);
});

test('log sheet uses stacked fixed-height panes', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(css, /\.sheet-pane\s*\{[^}]*grid-area:\s*1\s*\/\s*1;/);
  assert.doesNotMatch(html, /data-cal-delta=/);
  assert.doesNotMatch(html, /id="export-btn"|id="import-btn"|id="toggle-demo-btn"|data-look=|data-unit=/);
  assert.match(html, /id="budget-meter-label"/);
  assert.doesNotMatch(html, /budget-meter-marker|budget-meter-track/);
});

test('styles.css uses vivid AMOLED green/red/yellow palette, borderless calendar/dock, square tiles, and no zebra stripes or bottom bars', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  const js = fs.readFileSync('app.js', 'utf8');
  assert.match(css, /--bg:\s*#000000;/);
  assert.match(css, /--accent:\s*#fff200;/);
  assert.match(css, /--ok:\s*#22c55e;/);
  assert.match(css, /--over:\s*#ff3b30;/);
  assert.match(css, /aspect-ratio:\s*1\s*\/\s*1;/);
  // Neither the calendar, the food card nor a sheet has a border of its own or one from .panel
  assert.doesNotMatch(css, /\.(panel|calendar-panel|food-card)\s*\{[^}]*border(-(top|right|bottom|left))?:/);
  assert.doesNotMatch(css, /\.sheet\s*\{[^}]*border(-(top|right|bottom|left))?:/);
  assert.doesNotMatch(css, /\.dock-btn\s*\{[^}]*(border|background):/);
  assert.doesNotMatch(css, /repeating-linear-gradient/);
  assert.doesNotMatch(css, /\.cal-bar\b/);
  assert.doesNotMatch(html, /seg-range|seg-detail|reset-all-btn|accountability-line|setting-hint|Morning · Weight|Night · Calories/);
  assert.doesNotMatch(js, /Daily Weigh-In Dot|✓/);
  assert.match(html, /id="dock-cal-val"/);
  assert.match(js, /Weight Y-Axis/);
  assert.match(js, /function commitLogSheet\(\)[\s\S]*?releaseDay\(\);/);
  assert.match(js, /new ResizeObserver/);
  assert.doesNotMatch(js + html, /·/);
  assert.match(js, /Graph Date Pill/);
  assert.match(css, /\.icon-btn\s*\{[^}]*border:\s*none;/);
  assert.match(css, /\.month-btn\s*\{[^}]*border:\s*none;/);
  assert.match(css, /\.compact-num-input\s*\{[^}]*border:\s*none;/);
  assert.match(css, /\.cal-header-slot\s*\{[^}]*height:\s*36px;/);
  assert.doesNotMatch(html, /class="stats-slot"|id="hero-sub"|id="inspector-close-btn"|class="section-title"/);
  assert.match(js, /scheduleMarkerFade/);
  assert.match(css, /--sleep:\s*#38bdf8;/);
  assert.match(html, /id="dock-sleep-btn"/);
  assert.doesNotMatch(html + js, /sleep-graph-toggle|showSleepOnGraph/);
});

test('scoreInspectCandidate lets small nearby SVG markers outrank large enclosing graph containers', () => {
  const smallDot = { left: 296, top: 140, right: 303, bottom: 147, width: 7, height: 7 };
  const bigGraph = { left: 16, top: 80, right: 376, bottom: 256, width: 360, height: 176 };
  const farDot = { left: 40, top: 100, right: 47, bottom: 107, width: 7, height: 7 };

  const dotScore = scoreInspectCandidate(smallDot, 308, 144);
  const graphScore = scoreInspectCandidate(bigGraph, 308, 144);
  const farScore = scoreInspectCandidate(farDot, 308, 144);

  assert.ok(dotScore < graphScore, `expected dot (${dotScore}) < graph (${graphScore})`);
  assert.equal(farScore, Infinity);
});
