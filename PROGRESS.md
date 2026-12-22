# Scale: progress and next steps

This file is the shared memory for whoever works on Scale. Read it from top to bottom before changing anything. Every change adds a dated line under "Changelog" and updates "Current state" and "Next steps" in the same commit. GitHub is the source of truth, so check this file against it.

## What this project is
A single-screen, offline web app the owner installs on an iPhone Home Screen to log morning weight, daily calories and sleep. Everything is stored on the phone; there is no account and no server.

## Current state
- **Version**: `v1.20.0`
- **Live URL**: `https://pranjalparashar1.github.io/scale/`
- **Hosting**: GitHub Pages, deployed by `.github/workflows/pages.yml` on every push to `main`
- **Screen**: top bar with logo, name and Settings, hero weight, straight-line weight graph with sleep bars and calorie balance bars underneath, monthly calorie calendar, three-button log dock. The graph shows the last 14 days, or the whole month when the calendar is on an earlier one
- **Settings**: daily calorie target, daily sleep target (`sleepTargetHours`, quarter hours from 4 to 12, default 8), version label

## Architecture
- `scale-core.js`: pure rules with no DOM, storage or clock. Date keys, reading and checking saved data, reading typed values, graph series, calendar month, calorie balance.
- `app.js`: rendering, sheets, gestures, saving, day rollover, safe-moment update reloads.
- `sw.js`: cache-first worker. Installs a complete build or nothing, deletes only `scale-` caches, reloads a page itself only when that page is visible and does not answer a ping.
- `dev-mode.js`, `debug-log.js`: loaded only when asked for (5 taps on the logo or version label; `?debug`). Developer Mode lasts one session.
- `scripts/check-parts.mjs`: CI check that every control is named in `docs/Glossary.md` and the worker's file list is complete.

### Storage keys
`scale.v1.state` (settings and entries), `scale.v1.backup` (last good copy, refreshed at each launch), `scale.v1.damaged` (unreadable data set aside), `scale.v1.updating` and `scale.v1.reloadedAt` (update reload). StandBy shares the `github.io` origin, so every key and cache must start with `scale`.

## Next steps
1. **Owner:** on the iPhone, check that Settings now closes smoothly, both with the cross and with a flick down, and that tapping beside the calendar lets go of a picked day. Try the sleep target in Settings. Also check that Save stays above the keyboard, that sleep in hours and minutes types well, and that dragging along the graph feels smooth.

## Open decisions
- **Backup file.** Export and import were removed from Settings in v1.3.0. The copy kept since v1.12.1 covers damaged data, not a lost phone or a deleted app.

## Working rules
- Merging: standing authority for the assistant, given by the owner on 2026-12-22: "you have the authority to merge all PRs". CI must be green first, and the live site checked after.
- Version numbers: the assistant picks the next one; never ask the owner. Continue from the version under "Current state".
  - Something new or visibly different: raise the middle number and reset the last (1.13.0 to 1.14.0).
  - A fix or small polish: raise the last number (1.13.0 to 1.13.1).
  - A rebuild of the whole app: raise the first number, only when the owner asks for one.
  - Docs, tests or CI only: no new number.
  - One change, one version. Start the commit and pull request title with it (`v1.13.1: ...`).
  - Write it in five places: `APP_VERSION` in `app.js`, the version label in `index.html`, `package.json`, "Current state" here, and a new Changelog line. `tests/version.test.js` fails if they differ. The build code beside the version is stamped by the deploy.
- Undoing a version: one change is one pull request, so revert that pull request's commit on a new branch and give the result the next number. Never reset `main`. The version lines and Changelog will conflict: keep the newest and add a line saying what was undone. Undoing an older version can also conflict in `app.js` or `scale-core.js` where a later one touched the same lines: keep the later change and take out only the undone one. Every version has a tag (`v1.13.1`), added by `.github/workflows/tag.yml`.
- Removed on the owner's direction, so do not add back unasked: looks and lb units, sample data, range switcher, calendar swipe, EMA trend and forecast, stats strip, hero subtitle, sleep beside the weight, erase-all, hints in Settings, middle dots, borders on the calendar and dock.
- Keep the app name and logo at the top of the screen. v1.18.0 took them out and the owner asked for them back.
- Chromium and Playwright run in cloud sessions. They cannot show iPhone keyboard, haptics or 120 Hz feel.

## Changelog
Newest first.

- **2026-12-22 (`v1.20.0`)**: Settings has a daily sleep target, set with − and + in 15 minute steps from 4h to 12h. It starts at 8h. The dotted line across the sleep bars now sits at the target and is labelled with it (7h30 in that narrow column). At the owner's request; the calendar's sleep view comes next and will colour each night by it.
- **2026-12-22 (`v1.19.3`)**: Tapping a part of the screen that does nothing else, such as the space around the calendar, its weekday letters or the space beside the weight, lets go of the picked day, as tapping the day again already did. Tiles, arrows, the dock and the graph keep their own actions. At the owner's request.
- **2026-12-22 (`v1.19.2`)**: Closing a sheet is smoother. It used to cover three quarters of its way in the first 50 ms and then creep off the bottom while the dim lagged behind. It now takes 280 ms on an even ease, and the dim lifts at the same pace. A flick down carries on at the finger's speed. The owner had found Settings janky going down; the entry sheet closes the same way. Opening is unchanged.
- **2026-12-22 (`v1.19.1`)**: The hours of sleep no longer sit next to the weight, at the owner's request. Sleep still shows as bars in the graph and in the Sleep button, which also names the hours for a day you tap or drag to.
- **2026-12-22 (`v1.19.0`)**: The Scale logo and name are back at the top of the screen, beside Settings, at the owner's request. This undoes v1.18.0. Tapping the logo 5 times opens Developer Mode again.
- **2026-12-22**: The UI audit is finished: 1.14.0 to 1.18.6, pull requests 29 to 53, one change each. Tried reverting every one from 1.18.6: about half come out cleanly and the rest overlap a later change in a few lines. Updated "Next steps"; StandBy no longer deletes Scale's offline files. No change to the app.
- **2026-12-22 (`v1.18.6`)**: On narrow screens the calories at the top could run under the settings button while a day was selected, and the Close button in the entry sheet was squeezed. "Calories, 13 Dec" in the dock was also cut short on 375 px phones. The reading is now slightly smaller below 380 px, the dock text fits and the round buttons keep their shape. On a 320 px screen the dock still shortens "Calories, 13 Dec".
- **2026-12-22 (`v1.18.5`)**: On the shortest phones the "8h" label was drawn over the lowest number on the weight scale. It now sits just under its own line there, so both can be read. Taller phones are unchanged.
- **2026-12-22 (`v1.18.4`)**: Tapping a day changes that tile instead of rebuilding all 42, so the pressed tile eases back.
- **2026-12-22 (`v1.18.3`)**: Dragging the graph moves only the marker. The whole graph used to be redrawn at every day.
- **2026-12-22 (`v1.18.2`)**: The calendar shows only the days of its month. It keeps six rows, so its height never changes.
- **2026-12-22 (`v1.18.1`)**: Weight scale labels, weekday letters, dock labels and the date pill went from 10 to 11 px, in the same greys.
- **2026-12-22 (`v1.18.0`)**: The app name left the main screen, and the weight sits at the top, level with Settings. The graph gained the height. Developer Mode opens from the version label.
- **2026-12-22 (`v1.17.3`)**: The number box in the entry sheet is as wide as the number, so kg, kcal, h and m read as part of it.
- **2026-12-22 (`v1.17.2`)**: Clear is a small text button beside Close and shows only when that day has a saved value. Save has the full width of the sheet.
- **2026-12-22 (`v1.17.1`)**: The entry sheet is headed by the day it saves to. The title that repeated the selected tab is gone.
- **2026-12-22 (`v1.17.0`)**: Sleep reads 7h 30m everywhere and is typed as hours and minutes, with 15 and 30 minute steps. It starts from the last night logged. Nights already saved are kept as they are.
- **2026-12-22 (`v1.16.0`)**: The weight sheet opens on the last weight as a real number, so an unchanged morning is one tap on Save. The first key typed replaces it. It used to be grey, and Save only shook. Empty fields show a plain zero in place of made-up numbers.
- **2026-12-22 (`v1.15.6`)**: Tapping the month name on an earlier month goes straight back to the current one.
- **2026-12-22 (`v1.15.5`)**: The selected day keeps its yellow ring, now with a dark gap between ring and tile, so it stands out on green and red.
- **2026-12-22 (`v1.15.4`)**: Edit opens the first thing not logged that day. It used to open Calories every time.
- **2026-12-22 (`v1.15.3`)**: Dragging the graph or picking a day shows that day's calories beside its weight and sleep, green within target and red over. Days with only calories can be read too.
- **2026-12-22 (`v1.15.2`)**: The weight and sleep at the top always come from the same day, and that day is named when it is not today.
- **2026-12-22 (`v1.15.1`)**: The three dock buttons say which day they belong to whenever it is not today, and say "today" while the calendar is on another month.
- **2026-12-22 (`v1.15.0`)**: The top reading, graph, calendar and dock always show the same day. A day tapped on the calendar stays until it is tapped again, saved, or the app has been away for ten minutes. Dragging the graph moves all of them together, and they return together after 3 s.
- **2026-12-22 (`v1.14.4`)**: The start date sits under the first day of the graph and the end date under the last. They used to stick out on both sides.
- **2026-12-22 (`v1.14.3`)**: The weight scale prints round steps such as 74.0, 74.5 and 75.0 in place of 73.7, 74.4 and 75.1.
- **2026-12-22 (`v1.14.2`)**: The weight line is solid only between days in a row. Across days with no weigh-in it is dotted, so a guess no longer looks like a measurement.
- **2026-12-22 (`v1.14.1`)**: A single weigh-in used to be drawn as a flat line back to the first day of the graph. It is now one point.
- **2026-12-22 (`v1.14.0`)**: Sleep left the weight scale, where its height meant nothing, and became blue bars from zero under the weight line, with a line at 8 hours. A night not logged is a gap. Sleep appears once logged, so its switch in Settings is gone. Calorie bars are as wide as the sleep bars.
- **2026-12-22**: Every version on `main` now gets its own tag, and the way to undo one is written under "Working rules". The owner approved the UI audit, to be shipped one fix per pull request. No change to the app.
- **2026-12-22 (`v1.13.1`)**: Removed the sideways swipe on the calendar at the owner's request. The arrows still change month. Tests: 26.
- **2026-12-22**: Wrote down the version rule for every assistant and added `tests/version.test.js` so the number cannot drift. `package.json` had stayed at 1.0.0. No change to the app.
- **2026-12-22**: Recorded the owner's standing merge authority. #26 (`v1.12.1` to `v1.13.0`) merged under it.
- **2026-12-22 (`v1.13.0`)**: **The graph follows the calendar.** Going to an earlier month draws that month in the graph, so weigh-ins older than two weeks can be seen again. Tapping an older day in the current month stretches the graph back to include it. Swiping the calendar sideways changes month, like the arrows. A month with no weigh-ins says so. `DESIGN.md`, `README.md` and this file were brought up to date with the app. Checked in Chromium with touch input. Tests: 25.
- **2026-12-22 (`v1.12.2`)**: **Every phone shape fits, and Save stays above the keyboard.** On short portrait screens the calendar was drawn over the graph, and in landscape the screen was unreadable. Short screens now use lower calendar tiles, and landscape places graph and calendar side by side. The entry sheet rises by the height the keyboard covers. Checked in Chromium at 11 sizes from 320×454 to 1280×800; only 320×454 still overlaps slightly. The keyboard was simulated, so it needs the iPhone.
- **2026-12-22 (`v1.12.1`)**: **Entries stay safe and updates stop interrupting.** "Today" now follows the clock, so an app left open overnight no longer saves to yesterday. Save stores everything typed for the day across all three tabs, and typed values survive switching day. Clear offers an undo. Unreadable saved data is set aside and the last good copy restored, where before the next save replaced it. Two open copies no longer overwrite each other. `sw.js` is cache-first with all-or-nothing installs, and an update waits for open sheets. Checked in Chromium: overnight and New Year rollover, update while typing, interrupted update, offline and dead-signal launch, upgrade from v1.12.0. Tests: 24.
- **2026-12-22 (`v1.12.0`, #25)**: Sleep log, third dock button and tab, optional blue sleep line on the graph.
- **2026-12-21 (`v1.11.0` to `v1.11.1`, #23, #24)**: Removed the hero subtitle and Calories title, gear icon, marker bar fades after 3 s, dock follows the selected day, tighter header.
- **2026-12-19 (`v1.9.0` to `v1.10.0`, #20 to #22)**: Tap-to-pin date pill, diverging calorie bars, ghosted outside-month days, no middle dots.
- **2026-12-19 (`v1.7.0` to `v1.8.2`, #16 to #19)**: Borderless calendar and dock, range switcher and Settings extras removed, Y-axis grid, 14-day graph, fixed six-row calendar, dead code removed.
- **2026-12-19 (`v1.3.0` to `v1.6.0`, #11 to #15)**: Settings simplified (looks, units, sample data, export and import removed), five-colour black theme, straight-line hero graph, square calendar tiles.
- **2026-12-19 (`v1.2.0`)**: **Anchored pop-out Dev Mode, Hitboxes/Elements precision, and automated UI tests** — Rebuilt `dev-mode.js` so the DEV menu pops out directly from the floating DEV pill (dynamic `transform-origin` + safe-area clamping) and tracks live when dragged via either the DEV pill or menu header; added an active-tool indicator dot on the collapsed pill; shared `getEffectiveHitBox` between `Elements` and `Hitboxes` so `::before` hit-expanded buttons never false-flag `< 44 pt`; fixed `Hitboxes` to skip `[inert]` hidden sheets; made the `Elements` callout flip automatically to the opposite half of the screen from the inspected element; shortened empty weight subtitle so it never truncates on iPhone; added `tests/dev-mode.test.js` covering anchor geometry and `app.js` ↔ `index.html` DOM ID integrity.
- **2026-12-19 (`v1.1.5`)**: **Session-only Developer Mode** — Removed `localStorage['scale.dev']` persistence and boot-time auto-restore, and wired `pagehide` cleanup so closing the app always exits Developer Mode and reopens clean.
- **2026-12-19 (`v1.1.4`)**: **Instant 120 Hz bottom sheets & interactive drag-to-dismiss handle** — Replaced `hidden` (`display: none`) sheet toggling with pre-laid-out `visibility` + `inert` + `contain: layout style paint` GPU layers and snappy `260ms`/`220ms` curves so opening Settings or Log Entry starts immediately with zero layout stall; added 1:1 pointer-tracked swipe-to-dismiss with upward rubber-band resistance, live backdrop dimming, and velocity/distance release physics on the sheet handle and header.
- **2026-12-19 (`v1.1.3`)**: **Cache-busted `?v=__BUILD__` assets & inline SW updater** — Stamped `?v=__BUILD__` onto `styles.css` and `app.js` in `index.html` and `sw.js` so GitHub Pages' 10-minute HTTP cache (`max-age=600`) can never serve a mismatched `index.html` + `app.js` pair; added an inline SW `register/update` script in `index.html` independent of `app.js`; fixed `BUILD_TAG` check in `app.js` so Settings displays the real commit SHA.
- **2026-12-19 (`v1.1.2`)**: **Force-refresh recovery from SW thread & removed hidden switch input hack** — Added `clients.matchAll` + `client.navigate(client.url)` in `sw.js` `activate` and switched `sw.js` back to network-first so any frozen or stale standalone PWA recovers automatically on the SW thread without reinstalling; removed the hidden `<input type="checkbox" switch>` DOM hack (which triggered iOS Safari off-screen viewport scroll jumps) in favor of clean 120 Hz GPU spring + `navigator.vibrate(10)`; set `.update-curtain` to `pointer-events: none`; auto-purged pre-v2 `scale.dev` storage entries on boot.
- **2026-12-19 (`v1.1.1`)**: **Hotfix: reworked haptics, fixed Dev Mode freeze, moved toast off Top Bar, and locked iOS viewport** — Replaced nested `100% × 100%` `<input switch>` overlays inside `<button>` with a single off-flow `<label id="hx-trigger">` triggered on click (`navigator.vibrate(10)` on Android); fixed infinite `MutationObserver` freeze loop in `dev-mode.js` (now observes `.app-shell` only and starts collapsed on restore); moved `.toast` and `#scale-dev-callout` to bottom above the dock with `pointer-events: none` by default so the 5-tap countdown never covers the Scale logo; restored `overflow: hidden; height: 100%` on `html`/`body` with defensive `window.scrollTo(0, 0)` and tightened standalone top padding to `env(safe-area-inset-top) + 4px`.
- **2026-12-19 (`v1.1.0`)**: **Applied full `BEST_PRINCIPLES.md` standard** — Added `CLAUDE.md`, `AGENTS.md`, `DESIGN.md`, `docs/Glossary.md`, `docs/Learnings.md`, and `scripts/check-parts.mjs`; upgraded all touch targets to `>= 44×44 pt`; switched to `overflow: clip`, standalone `1.45×` top safe-area clearance, and `max(20px, ...)` bottom dock clearance; added Display P3 wide-gamut tokens; restricted all transitions to GPU `transform`/`opacity` and removed idle `will-change`; scoped hover to `@media (hover: hover)` and focus rings to `html[data-kbd]`; added native `.hx` haptic switches + Android `vibrate(10)`; added ~300 ms post-dismiss click-swallow guard; added global error net + calm non-red toast + storage failure toast; upgraded SW to stale-while-revalidate with `hadController`, 4 s resume delay, reload loop guard, and opacity-only update curtain; moved Developer Mode into lazy-loaded `dev-mode.js` (draggable edge-snapping dock, `<canvas>` Hitboxes with `<43.5 pt` red tags + safe-area bands, token-resolving Elements inspector, UI Testing dry-run, 96×22 Frames graph, live state readout) and added `?debug` lazy `debug-log.js`; fixed pointer-press listener placement in `app.js`.
- **2026-12-19**: **Drag-exit press cancellation & Debug Mode UI Testing (Dry-Run)** — Replaced sticky CSS `:active` button rules with pointer-tracked `.is-pressed` hit-testing (`pointermove` bounds check with 8 px slop + `pointercancel`/`blur` cleanup) plus Web Animations spring release; added **UI Testing** toggle to Debug Mode.
- **2026-12-19**: **Zero-scroll lock, no double-tap zoom, auto-update hardening, and 5-tap Debug Mode** — Locked viewport to a single non-scrolling screen, disabled iOS double-tap/pinch zoom, hardened SW registration with `updateViaCache: 'none'` and build SHA stamping, and added 5-tap Debug Mode.
- **2026-12-19**: Shipped **Scale v1** — interactive SVG weight trend curve with aligned calorie pulse strip, tactile monthly calorie accountability calendar, quick-log dock & bottom sheet, three looks (`Classic`, `Night`, `Retro`), 40-day sample data preview, JSON backup import/export, and unit tests.
- **2026-12-19**: Bootstrapped repository structure, CI workflow (`ci.yml`), GitHub Pages deploy workflow (`pages.yml`), and `PROGRESS.md`.
