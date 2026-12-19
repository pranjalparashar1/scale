# Scale — Project Progress & Handover

## Live & Repository
- **Live URL**: `https://pranjalparashar1.github.io/scale/`
- **Repository**: `https://github.com/pranjalparashar1/scale`
- **Hosting**: GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`)
- **Open PRs**: None

## Architecture
- `scale-core.js` — Pure zero-dependency ES module for date keys, 7-day rolling trend math, calorie adherence/weekly net balance, streaks, monthly calendar grid generation, unit conversions (`kg`/`lb`), demo dataset generation, and JSON import/export validation.
- `app.js` — Lightweight DOM controller, interactive SVG weight curve with pointer scrubbing, aligned calorie pulse strip, monthly accountability calendar, time-of-day quick-log dock & bottom sheet, and automatic service worker update handling.
- `styles.css` — Three-look token matrix (`Classic`, `Night`, `Retro`), 120Hz GPU-composited transitions, standalone iOS PWA `100vh` safe-area layout, and reduced-motion support.
- `sw.js` — Network-first runtime + `reload` precache with `__BUILD__` commit SHA stamping in CI.
- `tests/scale-core.test.js` — Node built-in test runner (`node --test`) suite.

## Working Rules
- Branch from `origin/main`, open a PR with Before / After / How / Verified notes, wait for CI (`ci.yml`) to pass, squash-merge, and verify `pages.yml` deploys cleanly.
- Update this Changelog in every PR (newest first).

## Ordered Next Steps
1. Build and ship Scale v1 (weight trend curve, calorie accountability calendar, morning/night quick-log dock, three-look theming, PWA icons & offline support).
2. Verify on-device feel on iPhone 17 Pro standalone Home Screen PWA (safe areas, touch scrubbing, keypad ergonomics).

## Changelog
- **2026-12-19**: Bootstrapped repository structure, CI workflow (`ci.yml`), GitHub Pages deploy workflow (`pages.yml`), and `PROGRESS.md`.
