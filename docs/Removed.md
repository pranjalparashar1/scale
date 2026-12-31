# Removed features

What was taken out of Scale, so that it can be found and brought back. No code is kept here: every version has a tag, and the pull requests show each line. Add an entry, newest first, in the pull request that removes something. Features set aside before v1.210.0 are in `shelved/README.md` and in the Changelog of `PROGRESS.md`.

## The four meals under the number

- **What it was.** Under "calories left" on the number page stood Breakfast, Lunch, Dinner and Snacks, each with its calories, gray while empty, and a plus that opened Add food on that meal. A tap on a name went to that meal's foods, or to Add food while it had none. The number stood higher on the screen to make room.
- **How it worked.** `dayMeals`, `renderDayMeals` and `showMeal` in `food.js` filled `#day-meals` in `index.html`; `.day-meals` in `styles.css` placed it by `--number-top`.
- **Why it went.** The owner picked it from mockups and, having used it, wants that page only for how many calories are left; the meals are on the food log, where each still has its plus (v1.242.0).
- **Built in.** #532 (v1.241.0).
- **Removed in.** The pull request of v1.244.0. Last version with it: tag `v1.243.0`.

## "Log today" in words, and the buttons that went to one page

- **What it was.** In the morning the plus in the corner of the calendar page had the words "Log today" beside it, on one grey pill that drew together into the round tick as the day's menu opened. A knife and fork beside Settings went to the number, a yellow Today at the bottom left of the foods went back to today, and VoiceOver had two unseen buttons on the number page. "Saved" and its Undo stood beside the plus, under the calendar.
- **How it worked.** `.log-pill` in `styles.css` slid its grey behind the round end, so that only transforms moved. `#page-btn` and `#list-today-btn` in `index.html`; `isLow` in `showToast` in `app.js`.
- **Why it went.** The bar with Calendar, Today and Foods (the owner's pick) stands in that place and does what the buttons did. The plus itself stays, and messages now stand over the bar.
- **Built in.** #515 (v1.238.0, the words). The buttons are older; the Changelog names them.
- **Removed in.** The pull request of v1.240.0. Last version with them: tag `v1.239.6`.

## The weight's ruler in a day's menu

- **What it was.** The Weight row could be slid sideways: its number came up large over the menu with a ruler of 0.01 kg a line under a yellow needle. A tap on the row opened the same ruler in place, with "Type it" and Clear under it. It ticked under the finger, ran faster under a faster finger, glided on after a flick, and held for a moment at the weight it opened with, marked by a white dot.
- **How it worked.** `createRuler` in `day-menu.js` drew it on a canvas, once for the slide (`.day-menu-reading`) and once for the open row (`.day-ruler`). `attachDrag` in `app.js` gave it the finger and the ticks; `detentValue`, `detentRaw` and `dialGain` in `scale-core.js` were its hold and its speed.
- **Why it went.** The owner wants the weight entered the way sleep is: a tap, then a wheel. The wheel is `weight-wheel.js`.
- **Built in.** #112 (v1.37.0, the ruler on the entry sheet), #329 (v1.131.0, sliding the row) and #394 (v1.174.0, the open row).
- **Removed in.** #518 (v1.239.0). Last version with it: tag `v1.238.2`.

## The entry sheet with its four tabs

- **What it was.** A sheet from the bottom for one day, with arrows to the day before and after and four tabs: Weight, a number over a ruler of 0.01 kg a line that could be flung; Calories, the day's total between a minus and a plus; Sleep, a 24-hour ring with a moon and a sun to drag; and Photos, a tile each for body and face. A yellow Save stored all of them, and a reset button cleared the tab in view on a second tap.
- **How it worked.** `openLogSheet` in `app.js` filled `#log-sheet` in `index.html` for a day and `commitLogSheet` read every tab that was changed. The ruler was 1,001 elements moved by `placeDial`, 10 kg at a time; the ring was an SVG that `renderRing` turned; both ticked through `hapticSwitch`. A sheet closed without Save offered to keep what was changed (`readUnsavedPatch`).
- **Why it went.** Holding a day opens a menu that does all of it in place (v1.131.0 to v1.210.0). Only "Calories typed in" still opened the sheet, and there it showed the day's total in place of the row's own number. Since v1.236.0 that row opens where it stands. The full audit of v1.235.2 proposed to take the sheet out, and the owner agreed.
- **Built in.** The sheet itself is older than the pull requests; its photo tiles came with #60 (v1.21.0), the ruler with #112 (v1.37.0) and the ring with #113 (v1.38.0).
- **Removed in.** #512 (v1.236.1). Last version with it: tag `v1.236.0`.

## Saving a day while the keyboard is up

- **What it was.** While a weight or steps were typed in a day's menu, the yellow tick stood over the iPhone's keyboard, so one tap saved the day.
- **How it worked.** `standOver` in `save-button.js` moved the button up by a transform to 4 px over the keyboard's bar, and `topOverKeyboard` in `day-menu.js` kept 64 px free for it (`SAVE_ROOM`).
- **Why it went.** It stood right over the iPhone's own tick and covered a part of the menu. The owner wants "one save icon", there once the keyboard is down. Saving after typing takes one tap more.
- **Built in.** #437 (v1.199.0).
- **Removed in.** #487 (v1.233.0). Last version with it: tag `v1.232.0`.

## The tick on a taken photo in a day's menu

- **What it was.** Once the day's body or face photo was taken, a black tick on green took the place of its icon in the Photos row.
- **How it worked.** Each button in `index.html` had two drawings, and `styles.css` showed one of them by the button's `data-state`.
- **Why it went.** "Too many ticks": two of the four on the screen were these. The icon now stays, on the same green, so it also says which photo it is.
- **Built in.** #329 (v1.131.0).
- **Removed in.** #486 (v1.232.0). Last version with it: tag `v1.231.1`.

## Opening a logged food by its name

- **What it was.** A tap anywhere on a food in the day opened its slider, also on its name or its calories.
- **How it worked.** Each row was one button, and `onRowClick` in `food.js` opened whichever was tapped.
- **Why it went.** The owner keeps the name free for a later feature, where a tap shows what a food is made of. The amount alone opens the slider.
- **Built in.** #125 (v1.44.0); since v1.133.0 the food opens in its row.
- **Removed in.** #481 (v1.228.0). Last version with it: tag `v1.227.0`.

## The portions of a meal in the list

- **What it was.** Under My meals and in a search, a meal showed how much of it was eaten last, such as "½ portion", with the calories of that much, and opened on that amount.
- **How it worked.** `usualAmount` in `food.js` took the amount logged last, as it still does for foods.
- **Why it went.** A meal looked stuck at half a portion. The owner wants to set the portion only once the meal is open. The ruler still rests for a moment at amounts eaten before.
- **Built in.** #442 (v1.202.0).
- **Removed in.** #464 (v1.220.0). Last version with it: tag `v1.219.0`.

## Changing a meal's ingredients while adding it

- **What it was.** An open meal on Add food listed its foods under its portions. A tap on one opened a second ruler under it, with Remove beside its name, to change or leave out that food for this one time.
- **How it worked.** `food.js` kept what was in one portion (`perPortion`), which followed the portions, and showed it with `mountParts` from `own-meals.js`, the list the meal form still uses. `addItems` in `food-core.js` took the changed foods as `r`.
- **Why it went.** Two rulers under each other were confusing ("not even clear enough for me"). The owner wants an open meal to set only how much was eaten, with its foods behind "View ingredients". For one day a food can still be changed in the food log after adding, and for good in Edit meal.
- **Built in.** #442 (v1.202.0), and #453 (v1.210.1, the P on those foods).
- **Removed in.** #457 (v1.214.0). Last version with it: tag `v1.213.0`.

## Staying on the meal just logged

- **What it was.** Add food opened on the meal of the last food when that was logged within 45 minutes, so a second food for the same dinner needed no choice, whatever the hour.
- **How it worked.** `startingMeal` in `food-core.js` looked for the day's latest food with a time and compared it with the clock, before asking `mealAt`.
- **Why it went.** The owner asked for the time alone to decide. With this rule Add food could open on breakfast after 12.
- **Built in.** #125 (v1.44.0).
- **Removed in.** #454 (v1.211.0). Last version with it: tag `v1.210.1`.

## The sleep bar

- **What it was.** The night as a bar in a day's menu, under the Sleep row. A moon stood at its left end and a sun at its right. Dragging either set that time, and dragging the middle moved the whole night. The hours slept stood inside it, and the sleep target showed as a paler length behind it.
- **How it worked.** Drawn on a canvas by `night-strip.js`, opened by a tap on Sleep, in the colour of that night's bar on the graph. A finger held still stretched it until 5 minutes were wide enough to land on, and it ran on by itself near an edge. A dragged end rested for a moment on the sleep target, and "Goal achieved" then rolled in inside the bar while the sun turned to a tick. While the iPhone's time wheel was turned, that end glided along. "Set bedtime", "Set wake-up" and Clear stood under it.
- **Why it went.** The owner liked it ("good magnitude, maybe not the right direction") and may use it here or in another app. The row already shows both times, so the bar was one layer too many: a tap on a time now brings up the wheel.
- **Built in.** #392 (v1.172.0, the bar), then #403 (v1.178.1, lower), #435 (v1.197.0, the target and "Goal achieved"), #450 (v1.208.0, follows the wheel) and #451 (v1.209.0, a tap on a time).
- **Removed in.** #452 (v1.210.0). Last version with it: tag `v1.209.0`. `git diff v1.209.0 v1.210.0` shows all of it; the bar itself is `git show v1.209.0:night-strip.js`, with its rules tested in `tests/night-strip.test.js`.
