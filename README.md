# Scale

A lightweight, offline-first, single-screen PWA for daily weight trend and calorie accountability: log your morning weight and night calories in seconds, see your 7-day EMA weight trend alongside a daily calorie pulse strip, and track monthly adherence on a tactile calendar ledger.

## Features
- **Single-screen, zero-scroll layout**: Fits cleanly on mobile standalone screens with safe-area clearances and `>= 44×44 pt` touch targets.
- **Weight trend + calorie pulse strip**: Interactive scrubbable SVG curve with a time-aware 7-day EMA trend line and aligned daily calorie beads (`14D`, `30D`, `90D`).
- **Monthly calorie accountability calendar**: Multi-channel encoding (ink fill, diagonal hatch for over-target days, budget bar, missed-day dots), 7-day balance & streak strip, and in-place Day Inspector.
- **Three looks**: `Classic` (OLED dark + amber), `Night` (red OLED), and `Retro` (Swiss print), with Display P3 wide-gamut accents.
- **Offline-first & zero-touch updates**: Stale-while-revalidate service worker with automatic background updates and JSON backup export/import.
- **Built-in lazy Developer Mode**: Tap the Scale logo or Version Footer 5 times for `Elements`, `Hitboxes` (`<canvas>`), `UI Testing` (dry-run), `Frames`, and live state diagnostics (zero cost when off). Append `?debug` to the URL for a live log drawer.

## Development & Verification
```bash
node --check scale-core.js app.js dev-mode.js debug-log.js sw.js scripts/check-parts.mjs
node --test tests/*.test.js
node scripts/check-parts.mjs
```

See `CLAUDE.md`, `DESIGN.md`, `docs/Glossary.md`, `docs/Learnings.md`, and `PROGRESS.md` for architecture and engineering standards.
