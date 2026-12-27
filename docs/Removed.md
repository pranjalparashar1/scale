# Removed features

What was taken out of Scale, so that it can be found and brought back. No code is kept here: every version has a tag, and the pull requests show each line. Add an entry, newest first, in the pull request that removes something. Features set aside before v1.210.0 are in `shelved/README.md` and in the Changelog of `PROGRESS.md`.

## Staying on the meal just logged

- **What it was.** Add food opened on the meal of the last food when that was logged within 45 minutes, so a second food for the same dinner needed no choice, whatever the hour.
- **How it worked.** `startingMeal` in `food-core.js` looked for the day's latest food with a time and compared it with the clock, before asking `mealAt`.
- **Why it went.** The owner asked for the time alone to decide. With this rule Add food could open on breakfast after 12.
- **Built in.** #125 (v1.44.0).
- **Removed in.** #PRNUM (v1.211.0). Last version with it: tag `v1.210.1`.

## The sleep bar

- **What it was.** The night as a bar in a day's menu, under the Sleep row. A moon stood at its left end and a sun at its right. Dragging either set that time, and dragging the middle moved the whole night. The hours slept stood inside it, and the sleep target showed as a paler length behind it.
- **How it worked.** Drawn on a canvas by `night-strip.js`, opened by a tap on Sleep, in the colour of that night's bar on the graph. A finger held still stretched it until 5 minutes were wide enough to land on, and it ran on by itself near an edge. A dragged end rested for a moment on the sleep target, and "Goal achieved" then rolled in inside the bar while the sun turned to a tick. While the iPhone's time wheel was turned, that end glided along. "Set bedtime", "Set wake-up" and Clear stood under it.
- **Why it went.** The owner liked it ("good magnitude, maybe not the right direction") and may use it here or in another app. The row already shows both times, so the bar was one layer too many: a tap on a time now brings up the wheel.
- **Built in.** #392 (v1.172.0, the bar), then #403 (v1.178.1, lower), #435 (v1.197.0, the target and "Goal achieved"), #450 (v1.208.0, follows the wheel) and #451 (v1.209.0, a tap on a time).
- **Removed in.** #452 (v1.210.0). Last version with it: tag `v1.209.0`. `git diff v1.209.0 v1.210.0` shows all of it; the bar itself is `git show v1.209.0:night-strip.js`, with its rules tested in `tests/night-strip.test.js`.
