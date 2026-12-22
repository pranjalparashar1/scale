# Scale

A single-screen, offline web app for logging morning weight, daily calories and sleep on an iPhone Home Screen.

## Features
- **One screen, no scrolling**: weight graph, monthly calorie calendar and a three-button log dock.
- **Weight graph**: straight lines through real weigh-ins, daily calorie balance bars underneath, and an optional blue sleep line. Drag to read any day.
- **Calorie calendar**: green within target, red over. Tap a day to see or edit it.
- **Your data stays on the phone**: no account and no server, with a last good copy kept in case saved data is ever damaged.
- **Offline first**: opens from the phone without waiting for a signal, and updates itself between entries.
- **Developer Mode**: tap the Scale logo or the version label 5 times. Add `?debug` to the address for a log drawer.

## Development & Verification
```bash
node --check scale-core.js app.js dev-mode.js debug-log.js sw.js scripts/check-parts.mjs
node --test tests/*.test.js
node scripts/check-parts.mjs
```

See `CLAUDE.md`, `DESIGN.md`, `docs/Glossary.md`, `docs/Learnings.md`, and `PROGRESS.md` for architecture and engineering standards.
