# Scale

A single-screen, offline web app for logging morning weight, daily calories and sleep on an iPhone Home Screen.

## Features
- **One screen, no scrolling**: weight graph, monthly calorie calendar and a three-button log dock.
- **Weight graph**: straight lines through real weigh-ins, with sleep bars and calorie balance bars for the same days underneath. Drag to read any day.
- **Calorie calendar**: green within 100 kcal of the target, dark green under it, and a red that gets brighter the further over it you went. Tap a day to see its numbers, or hold it to change them.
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
