# Scale

Before you do anything in this repo, read [`PROGRESS.md`](PROGRESS.md) from top to bottom and follow it. It says what the project is, where it stands, what to do next, and who does it.

Every time you make a change, add a dated line or short paragraph to the Changelog at the bottom of `PROGRESS.md` and update its "Current state" and "Next steps" in the same PR or commit as the change. The next assistant only knows what that file says.

Work from `origin/main`, which is the GitHub default branch.

Choose the next version number yourself by the "Version numbers" rule in `PROGRESS.md`. Do not ask the owner.

## Supporting Docs
- [`dev/README.md`](dev/README.md) — The commands that check, picture and ship the app, in seconds. Use them in place of scripts of your own.
- [`DESIGN.md`](DESIGN.md) — Brand slot, colour roles, Display P3 tokens, type scale, motion laws, and pre-merge visual checklist. Read before touching CSS or layout.
- [`docs/Glossary.md`](docs/Glossary.md) — Canonical `data-part` names for every UI element. Checked by CI (`scripts/check-parts.mjs`).
- [`docs/Learnings.md`](docs/Learnings.md) — Numbered root-cause lessons from real bugs and on-device checks.
