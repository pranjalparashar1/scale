# Shelved

Features the owner set aside, kept so they can come back. Nothing here is shipped, listed in `sw.js` or run by the automatic checks.

## Drawing a line through foods, and the grid it needs

**What it was.** On the Add food screen each food tile had a 10 px hole near its top. A line drawn from one hole through others logged all those foods at once. It shipped as v1.46.0 and was last in v1.62.0.

**Why it is here.** The owner, 2026-12-24: "I like the drawing feature, right? It's pretty nice, but it's actually difficult to implement it because it's hard to find the item. So keep the drawing feature like, you know, shelve it … If we want to bring it back, we can bring it back."

**What is kept.** `food-draw.js`, all its rules with no DOM (which holes a line takes, going back, resting, telling it from a swipe), `food-grid.js`, which sixteen foods the grid shows and when a new one takes a place, and their tests. They still pass: `node --test shelved/*.test.js`. The grid's order (`grid` in `scale.v1.food`) is still kept with the log and in backups, unchanged.

**To bring it back.**
1. Move `food-draw.js` to the root and its test to `tests/`, and list the file in `sw.js`, `scripts/check-parts.mjs`, `.github/workflows/ci.yml` and `pages.yml`.
2. `git diff v1.62.0 v1.63.0 -- food.js styles.css index.html docs/Glossary.md DESIGN.md` shows every other line that was taken out: `holeAt`, `beginDraw`, `drawTo`, `showLine`, `showPicks` and `endDraw` in `food.js`, `.food-hole` and `.food-line` in `styles.css`, and `#food-line` in `index.html`.
3. The line needs foods that stand still in a grid, each with a hole. The grid went in v1.64.0, when a list took its place: `git diff v1.63.0 v1.64.0` shows its tiles (`.food-tile`, `#food-grid`) and where `food-core.js` used `food-grid.js`.

**What the design was.** A 5 px yellow line, straight from hole to hole. A hole takes it from 20 px and lets go at 28 px; from 38 px the loose end leans towards it. Picked holes grow 1.4 times into yellow beads and their foods lighten. On lifting, the line fades in 200 ms. Resting on an earlier food for 180 ms without moving 6 px goes back to it.
