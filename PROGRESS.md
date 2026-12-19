# Scale — Project Progress & Handover

## Current State (`v1.1.0`)
- **Live URL**: `https://pranjalparashar1.github.io/scale/`
- **Repository**: `https://github.com/pranjalparashar1/scale`
- **Hosting**: GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`)
- **Open PRs**: None

## Architecture
- `scale-core.js` — Pure zero-dependency ES module for date keys, time-aware 7-day EMA weight trend math, calorie adherence/weekly net balance, streaks, Monday-first monthly calendar grid generation, unit conversions (`kg`/`lb`), deterministic 40-day demo dataset, and JSON import/export validation.
- `app.js` — Lightweight DOM controller (`v1.1.0` + `__BUILD__`), pointer-tracked pressed states with 8 px drag-exit cancellation and Web Animations spring release, interactive SVG weight curve with pointer scrubbing, aligned calorie pulse strip, monthly accountability calendar with in-place day inspector, quick-log dock & bottom sheets, ~300 ms post-dismiss click swallow, keyboard-only focus rings, global error net + calm toast, hardened stale-while-revalidate SW auto-updates with opacity-only update curtain, and lazy loaders for `dev-mode.js` and `debug-log.js`.
- `dev-mode.js` — Lazy-loaded Developer Mode (zero runtime cost when off; 5 taps on Scale Logo or Version Footer; persists in `localStorage['scale.dev']`): draggable edge-snapping 44 pt dock button, `Elements` inspector (`data-part`, `W×H pt`, resolved CSS tokens, Copy), `Hitboxes` DPR-scaled `<canvas>` (`<43.5 pt` red tags + safe-area carbon bands), `UI Testing` dry-run mode, `Frames` 96×22 live frame-time graph, and live state readout.
- `debug-log.js` — Lazy-loaded `?debug` monospace log drawer + `window.SCALE` diagnostic handle.
- `styles.css` — Zero-scroll fixed-viewport layout (`overflow: clip`), `>= 44×44 pt` touch targets, `1.45×` top safe-area clearance in standalone mode, `max(20px, ...)` bottom dock clearance, Display P3 wide-gamut tokens, GPU-only `transform`/`opacity` motion, native `.hx` haptic switches, `@media (hover: hover)` hover scoping, and `html[data-kbd] :focus-visible` focus rings.
- `sw.js` — Stale-while-revalidate runtime + `cache: 'reload'` precache with `__BUILD__` commit SHA stamping in CI.
- `scripts/check-parts.mjs` — CI verifier for `docs/Glossary.md` ↔ `index.html` `data-part` alignment, `manifest.webmanifest`, and `sw.js` shell completeness.
- `CLAUDE.md`, `AGENTS.md`, `DESIGN.md`, `docs/Glossary.md`, `docs/Learnings.md` — Repo operating contract, visual design system, canonical UI glossary, and engineering learnings.

## Ordered Next Steps
1. Verify on-device feel on standalone Home Screen PWA: 44 pt touch targets, top safe-area clearance, native haptics on primary dock/sheet buttons, drag-exit press cancellation, and lazy-loaded Developer Mode (`Elements`, `Hitboxes`, `UI Testing`, `Frames`).
2. Iterate on any spacing or visual polish surfaced via `Hitboxes` or `Elements` on-device.

## Changelog
- **2026-12-19 (`v1.1.0`)**: **Applied full `BEST_PRINCIPLES.md` standard** — Added `CLAUDE.md`, `AGENTS.md`, `DESIGN.md`, `docs/Glossary.md`, `docs/Learnings.md`, and `scripts/check-parts.mjs`; upgraded all touch targets to `>= 44×44 pt`; switched to `overflow: clip`, standalone `1.45×` top safe-area clearance, and `max(20px, ...)` bottom dock clearance; added Display P3 wide-gamut tokens; restricted all transitions to GPU `transform`/`opacity` and removed idle `will-change`; scoped hover to `@media (hover: hover)` and focus rings to `html[data-kbd]`; added native `.hx` haptic switches + Android `vibrate(10)`; added ~300 ms post-dismiss click-swallow guard; added global error net + calm non-red toast + storage failure toast; upgraded SW to stale-while-revalidate with `hadController`, 4 s resume delay, reload loop guard, and opacity-only update curtain; moved Developer Mode into lazy-loaded `dev-mode.js` (draggable edge-snapping dock, `<canvas>` Hitboxes with `<43.5 pt` red tags + safe-area bands, token-resolving Elements inspector, UI Testing dry-run, 96×22 Frames graph, live state readout) and added `?debug` lazy `debug-log.js`; fixed pointer-press listener placement in `app.js`.
- **2026-12-19**: **Drag-exit press cancellation & Debug Mode UI Testing (Dry-Run)** — Replaced sticky CSS `:active` button rules with pointer-tracked `.is-pressed` hit-testing (`pointermove` bounds check with 8 px slop + `pointercancel`/`blur` cleanup) plus Web Animations spring release; added **UI Testing** toggle to Debug Mode.
- **2026-12-19**: **Zero-scroll lock, no double-tap zoom, auto-update hardening, and 5-tap Debug Mode** — Locked viewport to a single non-scrolling screen, disabled iOS double-tap/pinch zoom, hardened SW registration with `updateViaCache: 'none'` and build SHA stamping, and added 5-tap Debug Mode.
- **2026-12-19**: Shipped **Scale v1** — interactive SVG weight trend curve with aligned calorie pulse strip, tactile monthly calorie accountability calendar, quick-log dock & bottom sheet, three looks (`Classic`, `Night`, `Retro`), 40-day sample data preview, JSON backup import/export, and unit tests.
- **2026-12-19**: Bootstrapped repository structure, CI workflow (`ci.yml`), GitHub Pages deploy workflow (`pages.yml`), and `PROGRESS.md`.
