# Scale — Project Progress & Handover

## Live & Repository
- **Live URL**: `https://pranjalparashar1.github.io/scale/`
- **Repository**: `https://github.com/pranjalparashar1/scale`
- **Hosting**: GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`)
- **Open PRs**: None

## Architecture
- `scale-core.js` — Pure zero-dependency ES module for date keys, time-aware 7-day EMA weight trend math, calorie adherence/weekly net balance, streaks, Monday-first monthly calendar grid generation, unit conversions (`kg`/`lb`), deterministic 40-day demo dataset, and JSON import/export validation.
- `app.js` — Lightweight DOM controller, interactive SVG weight curve with touch/pointer scrubbing, aligned calorie pulse strip, monthly accountability calendar with day inspector, time-of-day quick-log dock & bottom sheet, and automatic service worker update handling.
- `styles.css` — Three-look token matrix (`Classic`, `Night`, `Retro`), 120Hz GPU-composited transitions, standalone iOS PWA `100vh` safe-area layout, and reduced-motion support.
- `sw.js` — Network-first runtime + `reload` precache with `__BUILD__` commit SHA stamping in CI.
- `tests/scale-core.test.js` — Node built-in test runner (`node --test`) suite.

## Working Rules
- Branch from `origin/main`, open a PR with Before / After / How / Verified notes, wait for CI (`ci.yml`) to pass, squash-merge, and verify `pages.yml` deploys cleanly.
- Update this Changelog in every PR (newest first).

## Ordered Next Steps
1. Verify on-device feel on iPhone 17 Pro standalone Home Screen PWA (safe areas, touch scrubbing on weight curve, keypad ergonomics, and three visual looks).
2. Gather feedback on calorie accountability calendar density, target-adjustments, or optional weekly summary refinements.

## Changelog
- **2026-12-19**: Shipped **Scale v1** — interactive SVG weight trend curve with aligned calorie pulse strip, tactile monthly calorie accountability calendar (on-target ink fill, hatched over-target tiles, missed-day dots, 7-day balance & streak strip), time-of-day morning weight / night calories quick-log dock and bottom sheet, three visual looks (`Classic`, `Night`, `Retro`), 40-day sample data preview mode, JSON backup import/export, hand-crafted two-color SVG/PNG PWA icons, and unit tests.
- **2026-12-19**: Bootstrapped repository structure, CI workflow (`ci.yml`), GitHub Pages deploy workflow (`pages.yml`), and `PROGRESS.md`.
