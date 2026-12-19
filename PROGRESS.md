# Scale — Project Progress & Handover

## Live & Repository
- **Live URL**: `https://pranjalparashar1.github.io/scale/`
- **Repository**: `https://github.com/pranjalparashar1/scale`
- **Hosting**: GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`)
- **Open PRs**: None

## Architecture
- `scale-core.js` — Pure zero-dependency ES module for date keys, time-aware 7-day EMA weight trend math, calorie adherence/weekly net balance, streaks, Monday-first monthly calendar grid generation, unit conversions (`kg`/`lb`), deterministic 40-day demo dataset, and JSON import/export validation.
- `app.js` — Lightweight DOM controller, pointer-tracked pressed states with drag-exit cancellation, interactive SVG weight curve with touch/pointer scrubbing, aligned calorie pulse strip, monthly accountability calendar with in-place day inspector, time-of-day quick-log dock & bottom sheet, 5-tap floating Debug Mode (`Elements`, `Hitboxes`, `UI Testing` dry-run mode, `Update`), and hardened `updateViaCache: 'none'` service worker auto-updates.
- `styles.css` — Zero-scroll fixed-viewport flex layout, double-tap zoom lock, three-look token matrix (`Classic`, `Night`, `Retro`), 120Hz GPU-composited transitions, standalone iOS PWA `100vh` safe-area layout, and Debug Mode overlays.
- `sw.js` — Network-first runtime + `reload` precache with `__BUILD__` commit SHA stamping in CI.
- `tests/scale-core.test.js` — Node built-in test runner (`node --test`) suite.

## Working Rules
- Branch from `origin/main`, open a PR with Before / After / How / Verified notes, wait for CI (`ci.yml`) to pass, squash-merge, and verify `pages.yml` deploys cleanly.
- Update this Changelog in every PR (newest first).

## Ordered Next Steps
1. Verify on-device feel on iPhone 17 Pro standalone Home Screen PWA: button drag-exit press cancellation and Debug Mode's `UI Testing` dry-run mode.
2. Address any visual or 44 pt tap-target refinements flagged via Debug Mode.

## Changelog
- **2026-12-19**: **Drag-exit press cancellation & Debug Mode UI Testing (Dry-Run)** — Replaced sticky CSS `:active` button rules with pointer-tracked `.is-pressed` hit-testing (`pointermove` bounds check with 8 px slop + `pointercancel`/`blur` cleanup) plus Web Animations spring release; added **UI Testing** toggle to Debug Mode that lets all ephemeral UI flows run normally while intercepting domain state mutations (`Save`, `Clear`, `Erase confirm`, `Import`, `Export`, `localStorage` writes) with a dry-run callout.
- **2026-12-19**: **Zero-scroll lock, no double-tap zoom, auto-update hardening, and 5-tap Debug Mode** — Locked viewport to a single non-scrolling screen (dynamic `1fr` calendar rows + in-place Day Inspector replacing the Stats Strip), disabled iOS double-tap/pinch zoom and blank-section scrolling, hardened SW registration with `updateViaCache: 'none'` and build SHA stamping in `app.js`, and added a draggable floating Debug Assistant triggered by 5 taps on the Scale logo (`Elements` tap-to-name inspector with Copy, `Hitboxes` visual bounds overlay, and `Update` check).
- **2026-12-19**: Shipped **Scale v1** — interactive SVG weight trend curve with aligned calorie pulse strip, tactile monthly calorie accountability calendar (on-target ink fill, hatched over-target tiles, missed-day dots, 7-day balance & streak strip), time-of-day morning weight / night calories quick-log dock and bottom sheet, three visual looks (`Classic`, `Night`, `Retro`), 40-day sample data preview mode, JSON backup import/export, hand-crafted two-color SVG/PNG PWA icons, and unit tests.
- **2026-12-19**: Bootstrapped repository structure, CI workflow (`ci.yml`), GitHub Pages deploy workflow (`pages.yml`), and `PROGRESS.md`.
