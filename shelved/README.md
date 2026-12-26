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

## Previous overview (v1.104.0)

**What it was.** The calendar and graph overview page (`#cal-page`) before the v1.105.0 Dieter Rams reduction. Still shelved from v1.104.0 (the left Y-axis weight ticks, sleep target text/moon, and `kcal` label were brought back in v1.106.0):
- Start and end date labels under the graph (`.chart-foot`, `#axis-start`, `#axis-end`).
- Full words and a downward chevron on `#graph-range-btn` (`2 weeks ▾`).
- A dark card surface (`.panel` background `#121214`) behind the calendar.
- Always-visible previous/next month arrows (`#prev-month-btn`, `#next-month-btn`) beside the month title in month view.
- Full year on the current month (`December 2026`) and a stacked second line under it (`14 of 23 on target` / `9 of 25 met 8h`).
- A yellow `Calories ▾` / `Sleep ▾` dropdown pill (`#cal-view`, `#cal-view-list`) in place of the 1-tap knife-and-fork/moon icon toggle.
- Text kickers (`Weight`, `Calories`, `Sleep`) above the bottom dock values (`.dock-kicker`, replaced by colour-coded scale, knife-and-fork, and moon icons in v1.107.0).

**Why it is here.** The owner chose the Dieter Rams reduction (keeping the weekday letters and the bottom Weight, Calories, Sleep and `+` dock) on 2026-12-25, and asked to preserve the v1.104.0 overview in case any elements need to come back.

**To bring all or any part back.**
1. The exact v1.104.0 snapshot is preserved at git tag `v1.104.0`.
2. `git diff v1.104.0 v1.105.0 -- index.html styles.css app.js docs/Glossary.md` shows every line changed or removed.
3. Each remaining shelved piece is self-contained and can be restored independently:
   - **Graph date footer**: restore `.chart-foot` in `index.html`, `.chart-foot` in `styles.css`, and `axisStart`/`axisEnd` updates in `app.js`.
   - **Month arrows in month view**: remove the `.calendar-panel:not(.is-year) .month-btn { display: none; }` rule in `styles.css`.
   - **Calendar card background**: remove `.calendar-panel { background: transparent; }` in `styles.css`.
   - **Full month/year & stacked count**: restore `cal.title` and full `count` text in `renderCalendar` / `monthCount` in `app.js` and `display: block` on `.month-count` in `styles.css`.
   - **Yellow `Calories ▾` dropdown**: restore `#cal-view` / `#cal-view-list` in `index.html`, `calView = attachDropdown(...)` in `app.js`, and `.cal-view` rules in `styles.css`.


## The protein seesaw (v1.51.0 to v1.116.3)

**What it was.** Scale's logo as the protein rating of a food or a day: a beam on its point with the protein as a dot at its right, level at 1, tipping 30 degrees for each whole point and 20 at most, yellow at 1 and over. On a food's row it showed only at 1 and over.

**Why it is here.** The owner, 2026-12-25: "let's remove the seesaw for now for the protein rating", for "something like a battery sign that almost fills up".

**To bring it back.** `git diff v1.116.3 v1.117.0 -- food.js food-core.js styles.css tests/food.test.js` shows all of it: `buildBalance`, `setBalance`, `balanceTilt` and `.balance`. The rating itself (`proteinRating`) did not change.

## The protein battery (v1.117.0 to v1.117.3)

**What it was.** The protein rating of a food or a day as a battery of five cells, one for each full 0.25, yellow from 1 and grey below. It stood on every food with at least one cell, and with the rating as a number on a food's card and under the last food of the day. The receipt had the day's rating as a number too.

**Why it is here.** The owner, 2026-12-25: "let's just get rid of the battery signs completely for now ... we'll find a way to bring those back". A yellow badge with a P on foods with a rating of 1 or more took its place.

**To bring it back.** `git diff v1.117.3 v1.118.0 -- food.js food-core.js receipt.js styles.css tests/` shows all of it: `buildTally`, `setTally`, `proteinCells` and `.tally`.

## "Eat less by" and the button that sets the target (v1.88.0 to v1.183.1)

**What it was.** In Settings, under the daily calorie burn once there was one: how much less than the burn to eat, from 0 to 1,000 kcal in 50s (`burnGap` in the settings, 500 until changed), about how much weight that loses in a week, and a button such as "Set target to 1,850" that made it the calorie target, with an undo. It never set a target under 1,200.

**Why it is here.** The owner, 2026-12-26: "don't let the user set a target of this is what you have to eat less by for now. We can bring it back, but for now I just want to see the steps implemented. And then when the TDE calculations are done, that's when we can start sort of working towards bringing the eat less by back." The daily calorie burn itself stayed. Later that day the owner described what they want in its place: they set the target by hand as now, and under it Scale says how many kg a week it gains or loses.

**To bring it back.** `git diff v1.183.1 v1.184.0 -- index.html app.js burn.js scale-core.js styles.css tests DESIGN.md docs/Glossary.md` shows all of it: `#gap-row`, `renderBurn` and the handlers in `app.js`, `planTarget` in `burn.js`, and `clampBurnGap` and `burnGap` in `scale-core.js`. A saved `burnGap` is dropped the next time the settings are saved, so it starts at 500 again.
