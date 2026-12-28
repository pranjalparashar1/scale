# Scale — UI Glossary

Canonical plain names for every `data-part` element in Scale. Checked in CI by `scripts/check-parts.mjs`.

## Main Screen

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| App Shell | Root single-screen container | `.app-shell` in `index.html` |
| Top Bar | Header of the Calendar Page: Scale logo, Page Button and Settings | `.top-bar` in `index.html` |
| Scale Logo | Brand mark and title; tap 5 times to toggle Developer Mode | `#brand-trigger` in `index.html` |
| Top Actions | Right-side header controls container | `.top-actions` in `index.html` |
| Settings Button | Opens the Settings bottom sheet | `#settings-btn` in `index.html` |
| Toast Button | The yellow word at the right end of a message, such as Undo; tapping the rest of the message only puts it away | `.toast-action` built by `showToast` in `app.js` |
| Main Stage | Everything on the main screen: the Pages | `#main-stage` in `index.html` |
| Pages | The Calendar Page, the Number Page and the Food List Page, one above the other in a scroller that rests on any of them | `#pages` in `index.html` |
| Page Button | A solid knife and fork beside Settings; it goes to the Number Page | `#page-btn` in `index.html` |
| Calendar Page | The graph and the calendar; from 5 in the morning Scale opens here until today's weight and sleep are both in | `#cal-page` in `index.html` |
| Weight Card | Top card holding hero weight readout and SVG trend graph | `.weight-panel` in `index.html` |
| Weight Header | Top row of Weight Card | `.weight-header` in `index.html` |
| Weight Readout | Hero weight value and subtitle | `.weight-readout` in `index.html` |
| Current Weight Value | Large latest or scrubbed weight number | `#hero-weight` in `index.html` |
| Reading Date | Day of the reading at the top when it is not today's | `#hero-date` in `index.html` |
| Picked Day Metrics | Quiet single-line readout under the hero weight showing the picked day's calories, sleep and steps when a day is tapped on the calendar or scrubbed on the graph | `#hero-metrics` in `index.html` |
| Graph Range Menu | Compact grey range label on the right of the weight, such as `2w` or `December`, with no box or arrow; it says how far back the graph goes (or which month it shows) and opens the Graph Range Popover | `#graph-range-btn` in `index.html` |
| Graph Range Popover | Solid dark grey menu under Graph Range Menu, 2 weeks, Current month, 1 month, 90 days, 1 year and All, with a tick at the one shown | `#graph-range-list` in `index.html` |
| Graph Range Option | One selectable stretch of days inside Graph Range Popover | `#graph-range-list .drop-option` in `index.html` |
| Weight Trend Graph | Scrubbable graph, sleep bars and calorie bars for the days in Graph Range Menu, or for the whole of an earlier month on the calendar | `#chart-wrap` in `index.html` |
| Weight Y-Axis | Faint left-side weight ticks and barely perceptible horizontal gridlines | `<g>` in `app.js` |
| Steps Hills | The days' steps as gray hills behind the weight line, with a dotted line at the steps target; there only with the Steps Overlay Switch on | `drawStepsHills` in `app.js` |
| Weight Trend Glow | Subtle gradient fill under the straight-segment weight line | `<path>` in `app.js` |
| Weight Entries Line | Straight-segment line through actual logged daily weigh-ins | `<path>` in `app.js` |
| Lone Weigh-In Point | A weigh-in with no neighbour to join, drawn as a point | `<circle>` in `app.js` |
| Weight Gap Line | Dotted line across days with no weigh-in | `<path>` in `app.js` |
| Sleep Bars | One bar per logged night, from zero, with a line at the sleep target; grey to dark blue by how close a short night came, the sleep blue once met | `<g>` in `app.js` |
| Sleep Lane Moon | Small blue moon under the sleep target label on the graph, saying the bars are sleep | `renderWeightChart` in `app.js` |
| Today Marker Bar | Crisp white vertical bar marking Today (or active scrub point) | `<line>` in `app.js` |
| Graph Date Pill | Small date pill perched above the active vertical marker bar | `<g>` in `app.js` |
| Calorie Pulse Strip | Diverging daily calorie balance bars (up=over, down=under), in the colour of their Calendar Day Tile, aligned under the weight axis | `<g>` in `app.js` |
| Empty Graph State | One line shown when the graph has no weigh-ins to draw | `#chart-empty` in `index.html` |
| Calories Card | Borderless monthly calendar directly on OLED black | `.calendar-panel` in `index.html` |
| Calories Header | Month title with the count of days on target, and 1-tap Calories/Sleep icon toggle | `.cal-header-slot` in `index.html` |
| Month Navigation | Month title (plus previous/next arrows in Year view) | `.month-nav` in `index.html` |
| Previous Month Button | Navigates to previous year in Year view | `#prev-month-btn` in `index.html` |
| Month Title | Month on the calendar (year omitted for current year); a tap opens the whole year that month is in; in the year it shows the year and a tap goes back to the month | `#month-title` in `index.html` |
| Month Count | A small bullseye with an arrow (green for calories, blue for sleep, slate for steps) and a count beside the month's name, or after the year's arrows (such as `14 of 23`): how many logged days reached the calorie, sleep or steps target; today waits while its calories or steps are under; it grows and counts along with the constellation | `#month-count` in `index.html` |
| Next Month Button | Navigates to next year in Year view | `#next-month-btn` in `index.html` |
| Calendar Weekday Row | Monday–Sunday column headers | `.cal-weekdays` in `index.html` |
| Calendar View Button | Icon on the right of the calendar header that says what the calendar shows: a green disc with a bite out of it for Calories, a blue crescent for Sleep, a pale slate disc with two footprints for Steps. A tap goes on to the next; a press opens the View Slide | `#cal-view-btn` in `index.html` |
| View Slide | The three views side by side, spreading to the left from under the pressed Calendar View Button: slide to one and lift the finger to choose it | `.view-slide` in `app.js` |
| Calorie Calendar Grid | Monthly 7-column ledger | `#calendar-grid` in `index.html` |
| Year Grid | The whole year on the calendar card, opened by tapping this month's name: twelve small months, each day a square in the calendar's colours; tapping the year goes back | `#year-grid` in `index.html` |
| Year Month | One month in the Year Grid; tapping it opens that month | `.year-month` built in `year-grid.js` |
| Calendar Day Tile | Individual day cell inside Calorie Calendar Grid, in the colour of its bar on the graph: dark green, green, then three reds; in the Sleep view a short night has the colour of its Sleep Bar, or red under half the target | `.cal-cell` in `app.js` |
| Day Menu | Solid dark grey menu that grows out of a calendar day held for a third of a second, or out of the Log Today Button, above it or, without room, under it; it shows that day's weight, sleep, steps and photos and sets them | `#day-menu` in `index.html`, `day-menu.js` |
| Log Today Button | Yellow plus on a grey circle at the bottom right of the Calendar Page, where the Add Food Button is on the next, until today's weight and sleep are in; a tap or a hold opens today's Day Menu. While any day's Day Menu is open it is the save button: a tick, grey until something was changed and then yellow, away while the iPhone's keyboard is up | `#plus-today-btn` in `index.html`, `save-button.js` |
| Save Question | "Save 171.40 kg?" on the save button, which widens for it, when a number looks mistyped; pressed again, it saves | `.save-ask` in `index.html`, asked by `mustAsk` in `day-menu.js` |
| Day Menu Tick | Yellow round tick on each row that changed, as the save button is pressed | `.day-row-tick`, made by `tickOff` in `day-menu.js` |
| Spoken Day Button | A button VoiceOver reads after the days once one was picked; opens that day's menu; never seen | `#day-open-btn` in `index.html` |
| Day Menu Title | The day's name at the top of the Day Menu; for 4 seconds after a typed number that can't be stored, what can be | `.day-menu-title` in `index.html` |
| Day Menu Undo | Yellow word beside it once something was changed; takes the last change back | `.day-menu-undo` in `index.html` |
| Day Menu Cross | Grey round cross at the top right; closes the menu and stores nothing of what was set in it, as a tap beside the menu does | `.day-menu-cross` in `index.html` |
| Day Menu Row | Weight, Sleep, Steps or Photos in the Day Menu, the first two grey until logged; Weight is set by sliding it sideways, and a tap opens it in its own place; Sleep has the hours slept under its name, and a tap on either half brings up that time's wheel; a tap on Steps opens its minus and plus and brings up the iPhone's keyboard | `.day-row` in `index.html` |
| Day Menu Log Button | Small yellow plus on a grey circle on a row that was tapped or slid and is not logged yet; a tap puts in the value the row shows, and the tick in the corner stores it | `.day-row-log` in `index.html` |
| Day Menu Open Row | What sets a row that was tapped, under it in the Day Menu; a second tap on the row closes it | `.day-panel` in `index.html`, opened by `setOpen` in `day-menu.js` |
| Day Menu Open Ruler | The ruler of the open Weight row, the same as for a slide | `.day-ruler` in `index.html`, drawn by `createRuler` in `day-menu.js` |
| Day Menu Type Button | On an open Weight row: brings up the iPhone's keyboard, and reads Done while it is up | `.day-panel-type` in `index.html` |
| Day Menu Weight Input | The weight in its row while it is typed on the iPhone's keyboard | `.day-typed` in `index.html`, `type` in `day-menu.js` |
| Day Menu Steps Buttons | Minus and plus on the left and right of the number under the open Steps row, one tile: a tap is one step, held they run faster and faster | `.step-pair` in `index.html` |
| Day Menu Steps Number | The day's steps between the minus and the plus once the keyboard is away; a tap brings it back | `.step-number` in `index.html` |
| Day Menu Steps Input | The day's steps between the minus and the plus while they are typed | `.day-typed` in `index.html` |
| Day Menu Time | The iPhone's own time field, unseen over each half of the Sleep row: the moon's for the bedtime, the sun's for waking up; a tap brings up its wheel, whose Reset takes the night off the day | `.day-row-wheel` in `index.html`, `placeWheels` in `day-menu.js` |
| Day Menu Clear Button | Takes the open row's value off that day, once the save button is pressed; Undo at the top brings it back before that | `.day-panel-clear` in `index.html` |
| Day Menu Ruler | The number and ruler that come up over the Day Menu while a row is slid | `.day-menu-reading` in `index.html`, drawn by `createRuler` in `day-menu.js` |
| Day Menu Photo Button | Body or Face in the last row; takes the photo, or shows it once its icon is on green | `.day-photo` in `index.html` |

## Food

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Number Page | Where Scale opens, except in the morning (see Calendar Page): the Logbook Number, the Calories From Steps, the Day Protein, the Day Steps and the Add Food Button, nothing else | `#number-page` in `index.html` |
| Spoken Page Button | Two buttons VoiceOver reads on the Number Page, to the Calendar Page and the Food List Page; never seen | `.spoken-btn` in `index.html` |
| Logbook Number | What is left of the day's target, or how far over it is, in red more than 100 over. It shrinks into the heading of the Food List Page as that comes up. Tapping it on the Number Page goes to the foods; over them it is only their heading | `#food-total-btn` in `index.html` |
| Day Protein | The grams of protein in the day's foods, at the bottom left of the Number Page, level with the Add Food Button; fades as the Food List Page comes up, and isn't there on a day with only typed calories | `#day-protein` in `index.html` |
| Day Steps | The day's steps, beside the Day Protein in the same type; there only on a day that has steps | `#day-steps` in `index.html` |
| Calories From Steps | The line under "calories left" on the Number Page, such as "+80 from steps": what the day's steps add to the Logbook Number or take off it; empty when that is nothing | `#steps-kcal` in `index.html` |
| Food List Page | A swipe up from the Number Page: the day's foods, meal by meal | `#food-card` in `index.html` |
| Food List Header | The room for the Logbook Number, the Food Day Button and the three dots | `#food-top` in `index.html` |
| Food Day Button | The name of the day the foods are from, such as Today, beside the Logbook Number on the Food List Page; opens the Day Picker | `#food-day-btn` in `index.html` |
| Day Picker | Under it, one month on a near black card with no line around it, in the colours of the calendar; tapping a day shows its foods | `#day-picker` in `index.html`, filled by `day-picker.js` |
| Day Picker Day | One day in it, with a white ring on the day shown | `.day-picker-day` built in `day-picker.js` |
| Day Picker Title | The month in the Day Picker; tapping it opens a Year Grid of its own, and there it names the year and goes back | `.day-picker-title` built in `day-picker.js` |
| Day Picker Arrow | To the month before or after, or the year while the year shows, at the top right of the Day Picker | `.day-picker-arrow` built in `day-picker.js` |
| Two Days | The day shown beside an earlier one, meal beside meal; opened by Compare two days in the Food More Popover | `#compare` in `index.html` |
| Compared Day Button | A day's name at the top of its column; opens a Day Picker for that column | `.compare-name .drop-btn` in `index.html` |
| Compare Arrow | Moves the earlier day by one; not on phones 360 px wide or less | `.compare-arrow` in `index.html` |
| Compared Food | One food in a column; a tap opens its card | `.compare-row` built in `food.js` |
| Compare Done Button | Yellow word at the bottom left that goes back to the foods | `#compare-done-btn` in `index.html` |
| Back To Today Button | Yellow word, only when it isn't today: beside the Logbook Day on the Number Page, at the bottom left on the Food List Page | `#log-today-btn` and `#list-today-btn` in `index.html` |
| Logbook Day | The day the Number Page shows, at the top left; only when it isn't today | `#log-day` in `index.html` |
| Empty Logbook Line | One sentence on a day with nothing logged, on the Food List Page | `#food-none` in `index.html` |
| Food List | The meals and foods on the Food List Page | `#food-list` in `index.html` |
| Meal Sum | At the right edge of a meal's name, or of a sitting's time in By time: the kcal of its foods, or with Show protein amounts their protein too, as "P: 33 g" and "C: 690 kcal" | `.food-meal-sum` built in `food.js` |
| Day Sum | Under the last food: the day's kcal and protein | built in `food.js` |
| Food Row | One logged food: name, amount and kcal; a tap on its Food Row Amount opens it, one on its name does nothing, holding its amount or its kcal and sliding sideways changes its amount, pulling the row left shows its Food Row Delete Button, holding it anywhere left of those lifts its whole row out of the list, to be dropped anywhere in any meal | `.food-row` built in `food.js`, touched in `food-rows.js` |
| Meal Arrow | Beside the name of a meal of your own in the day, in one line with those of the others; shows or hides its Food In Meal Rows | `.food-fold` built in `food.js` |
| Food In Meal Row | A food in a meal of your own, there only once the Meal Arrow is tapped, set in a little under the meal's Food Row, with its own amount and kcal; opened, slid and deleted like a Food Row, but lifted and picked only with its meal | `.food-kid` built in `food.js` |
| Meal Name | The small dark grey word over a meal's foods | `.food-meal` built in `food.js` |
| Food Row Amount | The amount of a Food Row or a Food In Meal Row; tapping it opens that food in its place (Open Food) | `.food-amount` built by `buildAmount` in `food.js` |
| Food Circle | At the left of each Food Row while foods are picked, yellow with a tick once it is | `.food-pick` built in `food.js` |
| Food Row Delete Button | The red button that comes in from the right as a Food Row, or a meal on My meals, is pulled left; tapping it deletes that one, touching anything else puts it away | `.food-row-delete` built in `food-rows.js` |
| Food More Button | Three dots, one above the other, at the top right of a list of logged foods; opens the Food More Popover | `#food-more-btn` and `#food-meal-more-btn` in `index.html` |
| Food More Popover | Solid dark grey menu under them, with Select and Select all and, on the Food List Page, Compare two days, the three Food View Options, the Protein Amounts Option and, last, View today’s receipt | `#food-more-list` and `#food-meal-more-list` in `index.html` |
| Food More Option | One of those: starts picking several foods, with none or all of them picked, opens the Receipt Sheet, or shows Two Days | `.food-more .drop-option` in `index.html` |
| Cancel Selecting Button | Stands in place of the dots while foods are picked, and ends that | `#food-cancel-btn` and `#food-meal-cancel-btn` in `index.html` |
| Pick Bar | Stands in place of Add food while foods are picked: how many, their kcal, and what to do with them | `#pick-bar` in `index.html` |
| Move Foods Button | Shows the four meals to move the picked foods to | `#pick-move-btn` in `index.html` |
| Move Back Button | From the four meals back to Move and Delete | `#pick-back-btn` in `index.html` |
| Move To Meal Button | One of those meals; dimmed when all the picked foods are in it already | `.pick-meals` in `index.html` |
| Delete Foods Button | Deletes the picked foods, with one Undo | `#pick-delete-btn` in `index.html` |
| Food Place | The empty place between the foods where the one in the hand lands when it is let go; the others move out of its way | `.food-place` built in `food.js` |
| Empty Meal Spot | While a food is carried, the empty row under the name of a meal without food | `.food-spot` built in `food.js` |
| Protein Badge | A yellow verified-style badge with a P that ends in a check mark, on foods with a protein rating of 1 or more, also the foods in a meal of your own | `buildBadge` in `food.js` |
| Typed Calories Row | The part of the day's calories typed as a number; typed in the search line; tapping it opens it in its row, as Open Food does, with the kcal to type or turn | `.food-row.is-typed` built in `food.js` |
| Food View Option | By meal, By time or Biggest first, in the Food More Popover of the Food List Page, with a tick at the one shown | `#food-more-list .drop-option` in `index.html` |
| Protein Amounts Option | Show protein amounts, in the Food More Popover of the Food List Page: puts each meal's protein in its Meal Sum, with a tick while it does; remembered | `#food-more-list .drop-option` in `index.html` |
| Add Food Button | Opens the Add Food Screen; a compact plus icon at the bottom right of the Number Page and the Food List Page | `#add-food-btn` in `index.html` |
| Add Food Screen | Short card over the logbook that logs foods to the day shown; as high as the screen while searching, scanning or reading a label; like every sheet, a swipe down that starts anywhere on it closes it | `#food-sheet` in `index.html` |
| Chosen Meal | On the Add Food Screen, the name of the meal chosen in the Meal Icon Switcher | `#food-meal-name` in `index.html` |
| Meal Icon Switcher | On the Add Food Screen: a rising sun, a full sun, a moon and an apple for the four meals; it opens on the meal of the hour, for a past day on its first empty meal | `#food-meals` in `index.html` |
| Meal Switcher | Breakfast, Lunch, Dinner and Snacks, on the Food Amount Sheet | `#amount-meals` in `index.html` |
| Meal Tab | One meal in the Meal Switcher or the Meal Icon Switcher | `.seg-btn` in `index.html` |
| Foods Or Meals Switcher | On the Add Food Screen: Foods, or your own meals, in the list under it | `#food-tabs` in `index.html` |
| Foods Or Meals Tab | One half of it: Foods or My meals | `.seg-btn` in `#food-tabs` in `index.html` |
| New Meal Button | A slate tag with a plus, under the calories of My meals: opens the Meal Maker | `.new-btn` built in `food.js` |
| Edit Meal Button | Across from the name of a meal of your own while it is added: opens it in the Meal Maker | `#set-edit-btn` in `index.html` |
| View Ingredients Button | Under the ruler of an open meal of your own: shows its Ingredients or hides them | `#set-inside-btn` in `index.html` |
| Ingredients | The foods in the portions set on the ruler, only to look at | `#set-parts` in `index.html` |
| Portions Line | Over the Meal Foods: how many portions their amounts are for, when more than one | `#maker-for` in `index.html` |
| Meal Foods | The foods in a meal of your own, in the Meal Maker | `#maker-parts` in `index.html` |
| Meal Food | One of them; a tap opens or closes its Meal Food Amount | `.meal-part-main` built in `own-meals.js` |
| Meal Food Amount | The panel for the amount of one food, right under that food: of one in the meal, or of one about to go in | `.amount-panel` in `#part-panel` in `index.html` |
| Add To Meal Button | Under that ruler: puts the food in the meal. For a food that is in it already it says Done, in gray, and closes the ruler | `#part-keep-btn` in `index.html` |
| Remove Meal Food Button | Beside the open one: takes it out of the meal | `.meal-part-remove` built in `own-meals.js` |
| Meal Maker | Inline form inside Add Food Screen that makes a meal of your own or changes one | `#food-maker` in `index.html` |
| Cancel Meal Button | Closes the Meal Maker with nothing kept; Reopen in the message brings it back | `#maker-cancel-btn` in `index.html` |
| Delete Meal Button | The bin across from it, for a meal that exists; days it was logged on keep it | `#maker-delete-btn` in `index.html` |
| Meal Tile | The slate tile of the meal: its name on top, its foods under it | `.maker-card` in `index.html` |
| Meal Maker Name | The meal's name | `#maker-name` in `index.html` |
| Meal Maker Search | Finds a food to put in, also with its amount, as in "100 rice" | `#maker-search` in `index.html` |
| Foods For Meal | Under the meal's foods: the ones logged most, or what the search found | `#maker-more` in `index.html` |
| Food For Meal | The plus of one of them, which opens its Meal Food Amount and turns into a cross that closes it; the name of a closed one does nothing | `.maker-plus` built in `own-meals.js` |
| Portions Stepper | How many portions the foods make, with fewer and more at its two ends | `.maker-makes` in `index.html` |
| Fewer Portions Button | One portion fewer | `#maker-fewer-btn` in `index.html` |
| More Portions Button | One portion more | `#maker-further-btn` in `index.html` |
| Portion Calories | What one portion comes to, under the count | `#maker-each` in `index.html` |
| Save Meal Button | Keeps the meal: a new one takes its place under My meals, a changed one opens again. Logs nothing; away while a food is open | `#maker-save-btn` in `index.html` |
| Foods To Add | The foods logged most often, this meal's first; while searching, what the search finds, as a list right under the search line; tapping one opens its amount | `#food-options` in `index.html` |
| Food To Add | One of them, with the amount used last and its kcal: a tap anywhere on it opens it as Food Being Added, a hold and then a slide sideways sets the amount and logs it | `.food-option-main` built in `food.js` |
| Food Being Added | A food to add that was tapped: it opens in place of its row, with its amount in the Amount Slide's panel, to type or turn; Cancel and Add stand under the list, or in place of the search line when it was searched for | `#food-set` in `index.html`, `openSet` in `food.js` |
| Close Food Name | The open one's name, with the rest of its line up to Edit meal; a tap closes it with nothing logged, as Cancel does | `#set-name-btn` in `index.html` |
| Food Details | On the Food Amount Sheet, a food's values under its dial: per 100 g, 100 ml or piece, protein per 100 kcal, portion weight, and barcode when present | `#amount-details` in `index.html` |
| Cancel Adding Button | Beside Add while a food is open, and at the top of the Food Amount Sheet; puts the food away with nothing logged or changed | `#set-cancel-btn` and `#amount-cancel-btn` in `index.html` |
| Scan Barcode Button | Opens the Barcode Sheet; inside the search line, at its right end | `#food-scan-btn` in `index.html` |
| Barcode Sheet | Inline live camera view inside Add Food Screen, until a barcode is read | `#food-scan` in `index.html` |
| Cancel Scan Button | Closes the inline Barcode Sheet and returns to Add Food | `#scan-cancel-btn` in `index.html` |
| Barcode Camera | What the camera sees; all of it is read | `#scan-video` in `index.html` |
| Barcode Line | What to do, or what went wrong | `#scan-line` in `index.html` |
| Barcode Photo Button | Reads the barcode from a photo instead | `#scan-photo-btn` in `index.html` |
| Barcode Photo Picker | Hidden file input behind it | `#scan-photo` in `index.html` |
| Plain Calories Row | The first line under a search that is only a number, such as 450: adds that many calories to the day without a food | `.food-option.is-new` built in `food.js` |
| New Food Button | The same slate tag under a search, on Add food and in the Meal Maker: makes a food with the typed name | `.new-btn` built in `food.js` |
| New Food Sheet | Inline form inside Add Food Screen for a food of your own from its label, logged in the same step | `#food-label` in `index.html` |
| Cancel New Food Button | Closes the inline New Food Sheet and returns to Add Food | `#label-cancel-btn` in `index.html` |
| New Food Name | Its name | `#label-name` in `index.html` |
| Label Unit Switcher | Whether the label's values are for 100 g, 100 ml or one piece | `#label-units` in `index.html` |
| Label Unit Tab | One choice in the Label Unit Switcher | `.seg-btn` in `index.html` |
| New Food Calories | The label's calories | `#label-kcal` in `index.html` |
| New Food Protein | The label's protein | `#label-protein` in `index.html` |
| New Food Amount | How much you had | `#label-amount` in `index.html` |
| New Food Line | What that amount comes to, or what can't be right | `#label-line` in `index.html` |
| Add New Food Button | Keeps the food and logs it | `#label-save-btn` in `index.html` |
| Amount Slide | The amount, its kcal and a ruler, shown while a finger slides an amount; the same panel (`.amount-panel`) is in every opened food | `#food-slide` in `index.html`, moved by `food.js` into the Add Food Screen, or over the Food List Page |
| Food Search | Search line at the bottom of the Add Food Screen, which goes to the top while it is used; your foods first, then the two large tables; also takes a whole meal with amounts | `#food-search` in `index.html` |
| Clear Search Button | The cross in the search line, there once something is typed; empties it | `#food-clear-btn` in `index.html` |
| Food Done Button | Closes the Add Food Screen; everything is already saved. Gray until something was added since the screen opened, then yellow. It reads Add while a food is open, Add 3 while a meal is typed in one line, and Cancel, without the yellow, while searching | `#food-done-btn` in `index.html` |
| Receipt Sheet | The day's food as a receipt, opened from the Food More Popover | `#receipt-sheet` in `index.html` |
| Receipt | The paper on it; a long one scrolls | `#receipt-room` in `index.html`, drawn by `receipt.js` |
| Receipt Protein Switch | The iPhone's own switch, between the paper and Export: puts a column with each food's protein on the receipt or takes it off; remembered | `#receipt-protein` in `index.html` |
| Export Receipt Button | Under it: hands the receipt to the phone's share sheet as a picture | `#receipt-export-btn` in `index.html` |
| Open Food | A logged food tapped on the Food List Page: it opens in place of its row, with its amount in the Amount Slide's panel, to type or turn; only Done keeps the change | `#food-open` in `index.html`, `openFood` in `food.js` |
| Close Open Food Name | The open food's name, all of its line; a tap closes it and leaves the food as it was, as a tap elsewhere does | `#open-name-btn` in `index.html` |
| Open Food Meal Menu | The food's meal, which opens the four to choose from | `.drop-btn` in `#open-meal` in `index.html` |
| Open Food Meal Popover | The menu that opens from it | `#open-meal-list` in `index.html` |
| Open Food Meal Option | One meal in it, with a tick at the food's own | `.drop-option` in `index.html` |
| Open Food Done Button | Closes the open food and keeps the change; a tap elsewhere closes it as it was | `#open-done-btn` in `index.html` |
| Food Amount Sheet | One logged food, opened from Two Days, where a row has no room to open: a card with its amount, details and meal | `#amount-sheet` in `index.html` |
| Delete Food Button | The bin across from Cancel on a logged food's card; deletes the food | `#open-delete-btn` and `#amount-delete-btn` in `index.html` |
| Amount Numeric Input | The amount in grams, millilitres or pieces, the large number in the panel; a tap on it types | `#set-input`, `#amount-input` and `#open-input` in `index.html` |
| Amount Calories Line | The kcal of the amount shown, across from it | `#set-line`, `#open-line` and `#amount-line` in `index.html` |
| Amount Dial | Ruler dragged sideways for the amount, a tick for each step of the food; it glides on after a flick, rests on an amount, and holds for a moment at the amount it opened with and at amounts logged before | `#amount-dial` in `index.html`, `food-dial.js` |
| Save Amount Button | Saves the amount and meal | `#amount-save-btn` in `index.html` |

## Log Entry Sheet

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Log Entry Sheet | Bottom sheet for logging weight and calories | `#log-sheet` in `index.html` |
| Entry Close Button | A button VoiceOver reads first on the entry sheet; closes it, as swiping down does; never seen | `#log-close-btn` in `index.html` |
| Entry Date Switcher | Previous/next day switcher inside Log Entry Sheet | `.date-switcher` in `index.html` |
| Previous Day Button | Moves entry date back one day | `#sheet-prev-day` in `index.html` |
| Next Day Button | Moves entry date forward one day | `#sheet-next-day` in `index.html` |
| Log Mode Switcher | 4-way Weight / Calories / Sleep / Photos tab switcher | `.seg-mode` in `index.html` |
| Weight Tab | Switches Log Entry Sheet to Weight pane | `#tab-weight` in `index.html` |
| Calories Tab | Switches Log Entry Sheet to Calories pane | `#tab-calories` in `index.html` |
| Sleep Tab | Switches Log Entry Sheet to Sleep pane | `#tab-sleep` in `index.html` |
| Photos Tab | Switches Log Entry Sheet to the daily check-in photos | `#tab-photos` in `index.html` |
| Weight Input Pane | Weight numeric input with the weight dial under it | `#pane-weight` in `index.html` |
| Weigh-in Time Line | Over the number: when the last weigh-in was, or, once that day has a weight, when it was taken; also over the open Weight row's ruler in the Day Menu | `#weigh-in-line` and `.day-panel-line` in `index.html` |
| Weight Numeric Input | Direct decimal weight input field, two decimals | `#weight-input` in `index.html` |
| Weight Dial | Ruler dragged sideways, one tick per 0.01 kg, gliding on after a flick and resting on a tick; it holds at the weight the sheet opened on (the day's own or the last one), which a white dot marks | `.dial` in `index.html` |
| Haptic Switch | Invisible real iOS switch over the weight dial, the bedtime ring, the calendar's month and its Calories or Sleep button (`#cal-view-hx`, one tick a tap, as the finger lifts); the phone ticks each time the finger is steered across it (Owl's way). Never over anything that scrolls natively: over the month, `app.js` moves the page itself | `.hx` in `index.html` |
| Calories Input Pane | Calorie numeric input and budget meter | `#pane-calories` in `index.html` |
| Calories Numeric Input | Direct integer calorie input field | `#cal-input` in `index.html` |
| Calories Minus Button | Takes away 10 kcal; held, it repeats and speeds up | `[data-step="calories"][data-dir="-1"]` in `index.html` |
| Calories Plus Button | Adds 10 kcal; held, it repeats and speeds up | `[data-step="calories"][data-dir="1"]` in `index.html` |
| Calorie Status Line | Shows how far under, on, or over the daily calorie target the entered number is | `#budget-meter-label` in `index.html` |
| Foods In Calories Line | Says how much of the day the logged foods add up to, once another total is typed; red when a lower one is saved | `#cal-foods-line` in `index.html` |
| Sleep Input Pane | Bedtime ring with the bed and wake times beside it | `#pane-sleep` in `index.html` |
| Bedtime Ring | 24-hour ring (12 AM at the top, 12 PM at the bottom) whose blue arc runs from bed to wake; the hours slept sit in the middle | `#bed-ring` in `index.html` |
| Bedtime Handle | Moon on the ring, dragged to the time of going to bed; arrow keys move it 5 minutes | `#bed-ring-bed` in `index.html` |
| Wake Handle | Sun on the ring, dragged to the time of waking; arrow keys move it 5 minutes | `#bed-ring-wake` in `index.html` |
| Photos Input Pane | Body and Face tiles for the day's optional check-in photos | `#pane-photos` in `index.html` |
| Body Photo Tile | Opens Align for today's body photo, or the Photo Picker for an earlier day's; once taken, shows a tick and opens the photo | `#photo-slot-body` in `index.html` |
| Face Photo Tile | Opens Align for today's face photo, or the Photo Picker for an earlier day's; once taken, shows a tick and opens the photo | `#photo-slot-face` in `index.html` |
| Time-lapse Button | Opens the Photo Card as the time-lapse; under Photos on the Log Entry Sheet and, once its row is open, in the Day Menu | `.lapse-btn` in `index.html` |
| Photo Picker | Hidden file input that opens the iPhone's Take Photo / Photo Library menu, for an earlier day or from Align | `#photo-input` in `index.html` |
| Clear Entry Button | Clears active weight or calorie value for the chosen date | `#sheet-clear-btn` in `index.html` |
| Save Entry Button | Commits weight or calorie entry | `#sheet-save-btn` in `index.html` |

## Photo Card

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Photo Card | Card that opens either to take a check-in photo (Align) or to see one kind day by day (Time-lapse); swipe down to close | `#lapse-sheet` in `index.html`, `lapse.js`, `align.js` |
| Close Photo Card Button | Goes back to the Photos tab | `#lapse-close` in `index.html` |
| Photo Kind Menu | Says Body or Face and opens the Photo Kind Popover | `#lapse-kind-btn` in `index.html` |
| Photo Kind Popover | Solid dark grey menu under Photo Kind Menu, with a tick at the kind shown | `#lapse-kind-list` in `index.html` |
| Photo Kind Option | Body or Face inside Photo Kind Popover | `#lapse-kind-list .drop-option` in `index.html` |
| Time-lapse Photo | The photo of the day; a tap plays or stops, a finger sideways goes through them one by one | `#lapse-stage` in `index.html` |
| Photo Weight | The weight of the photo's day, or in grey the weigh-in before it | `#lapse-weight` in `index.html` |
| Weight Change | The change since the first photo with a weight, or the date of the earlier weigh-in | `#lapse-change` in `index.html` |
| Photo Day | The day the photo belongs to | `#lapse-day` in `index.html` |
| Play Button | Plays the photos from the first, or on from the one shown; stops them | `#lapse-play` in `index.html` |
| Time-lapse Strip | The weight line over a cell for each day from the first photo to the last; a finger on it goes to that day | `#lapse-track` in `index.html` |
| Camera View | What the camera sees in Align, under the Outline; once taken, the shot itself | `#align-stage` in `index.html`, `align.js` |
| Outline | The white outline to stand or fit into, one for Body and one for Face: the standard one, or the owner's own | `.align-guides` in `index.html`, `outline.js` |
| Camera Level | Two short lines at the edges stay still and two move with the phone; they meet, all yellow, when the phone is at the outline's angle, or upright for the photo of a new outline | `.align-level` in `index.html`, `level.js` |
| Level Hint | Over the picture while the phone is far from that angle: which way to tip or turn it; at the bottom while the photo for a new outline is taken | `#align-hint` in `index.html`, `level.js` |
| Outline Menu | Under the Shutter Button: "Set your own outline", or "Change outline" once there is one | `#align-outline` in `index.html` |
| Outline Popover | Its menu | `#align-outline-list` in `index.html` |
| Outline Option | A row of it: take a new photo, use the last photo, change between the standard outline and one's own, or turn on the level after a no to the iPhone's question | `.drop-option` in `index.html` |
| Cancel Outline Button | Goes back to a normal photo before the one for the outline is taken | `#align-stop-posing` in `index.html` |
| Outline On Shot Button | Under a shot just taken: tap the outline on it | `#align-mark` in `index.html` |
| Outline Pad | The photo while the outline is tapped on it | `#outline-pad` in `index.html`, `outline.js` |
| Loupe | The round close-up beside the finger while a dot is placed or moved | `#outline-loupe` in `index.html` |
| Outline Question | Says which place to tap next | `#outline-ask` in `index.html` |
| Tap Point Info Button | The "i" beside the question: opens what the place means | `#outline-tip` in `index.html` |
| Tap Point Popover | Its popover, over the photo, with a picture and a sentence or two | `#outline-tip-list` in `index.html`, `TIPS` in `outline.js` |
| Tap Point Picture | The small drawing in it, with a yellow dot where to tap | `#outline-tip-picture` in `index.html` |
| Outline Back Button | Takes back the last place; at the first one, leaves | `#outline-back` in `index.html` |
| Not In Photo Button | Leaves out a place that the mirror cuts off | `#outline-skip` in `index.html` |
| Save Outline Button | Keeps the outline | `#outline-save` in `index.html` |
| Photo Library Button | Opens the Photo Picker from Align | `#align-library` in `index.html` |
| Shutter Button | Takes the photo | `#align-shutter` in `index.html` |
| Other Camera Button | Changes between the front and the back camera | `#align-turn` in `index.html` |
| Retake Shot Button | Drops the shot and goes back to the camera | `#align-retake` in `index.html` |
| Use Photo Button | Keeps the shot as the day's photo | `#align-use` in `index.html` |
| iPhone Camera Button | Opens the Photo Picker when Scale can't use the camera | `#align-phone-camera` in `index.html` |

## Photo Viewer

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Photo Viewer | Full-screen photo that grows out of its tile; drag down to put it back | `#photo-viewer` in `index.html` |
| Close Photo Button | Puts the photo back into its tile | `#photo-viewer-close` in `index.html` |
| Retake Photo Button | Replaces the open photo with a new one, taken in Align if it is today's | `#photo-retake-btn` in `index.html` |
| Flip Photo Button | Turns the open photo left to right and saves it that way; tap again to turn it back | `#photo-flip-btn` in `index.html` |
| Delete Photo Button | Deletes the open photo, with an undo | `#photo-delete-btn` in `index.html` |

## Settings Sheet

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Settings Sheet | Bottom sheet for the daily calorie and sleep targets, the calorie burn and backups | `#settings-sheet` in `index.html` |
| Calorie Target Setting | Daily calorie budget row | `.setting-row` in `index.html` |
| Decrease Target Button | Lowers daily calorie target by 50 kcal; held, it goes on faster and faster | `#target-dec` in `index.html` |
| Calorie Target Input | Direct numeric input for daily calorie target | `#target-input` in `index.html` |
| Increase Target Button | Raises daily calorie target by 50 kcal; held, it goes on faster and faster | `#target-inc` in `index.html` |
| Calorie Burn Setting | Row under the calorie target with the calories burned a day (TDEE), worked out from the food and weight logged; all grey (`.is-locked`) until there is enough data | `#burn-row` in `index.html` |
| Calorie Burn Value | The estimate, such as About 2,600; a range while it is early; empty until there is enough data | `#burn-value` in `index.html` |
| Calorie Burn Status | The line under it: how many more days it needs, or its likely range, and how many days were skipped | `#burn-status` in `index.html` |
| Settings Done Button | At the top right, across from the title; closes Settings, as swiping down does | `#settings-done-btn` in `index.html` |
| Steps Target Setting | Daily steps target row, right under the calorie target | `.setting-row` in `index.html` |
| Decrease Steps Target Button | Lowers the steps target by 500, down to 1,000; held, it goes on faster and faster | `#steps-target-dec` in `index.html` |
| Steps Target Input | The steps target, typed or stepped; kept to whole hundreds | `#steps-target-input` in `index.html` |
| Increase Steps Target Button | Raises the steps target by 500, up to 50,000; held, it goes on faster and faster | `#steps-target-inc` in `index.html` |
| Sleep Target Setting | Settings row for the nightly sleep target | `index.html` |
| Decrease Sleep Target Button | Lowers the sleep target by 15 minutes, down to 4h | `#sleep-target-dec` in `index.html` |
| Sleep Target Value | The sleep target, such as 7h 30m | `#sleep-target-value` in `index.html` |
| Increase Sleep Target Button | Raises the sleep target by 15 minutes, up to 12h | `#sleep-target-inc` in `index.html` |
| Steps Overlay Setting | Settings row for showing the steps behind the weight line | `.setting-row` in `index.html` |
| Steps Overlay Switch | The iPhone's own switch on that row; off until the owner turns it on | `#steps-overlay` in `index.html` |
| Height Setting | Settings row for the owner's height | `.setting-row` in `index.html` |
| Height Input | The height as a number typed on the iPhone's keyboard: one for centimeters, or one for feet and one for inches | `#height-field` in `index.html`, `keepHeight` in `app.js` |
| Height Unit Switch | Two-part switch beside the height; shows the same height in the other unit | `#height-unit` in `index.html` |
| Height Unit Button | cm or ft on that switch | `#height-unit .seg-btn` in `index.html` |
| Backup Setting | Save a backup row, with the day of the last backup | `.setting-row` in `index.html` |
| Save Backup Button | Makes one file with every number and photo and opens the share sheet | `#backup-btn` in `index.html` |
| Restore Setting | Restore from backup row | `.setting-row` in `index.html` |
| Restore Backup Button | Opens Files to choose a backup; adds anything this phone is missing | `#restore-btn` in `index.html` |
| Backup File Picker | Hidden file input for choosing a backup file | `#restore-input` in `index.html` |
| Version Footer | App version label inside Settings | `#settings-version` in `index.html` |

## Colour roles
`--bg`, `--surface`, `--surface-2`, `--surface-3`, `--text`, `--text-dim`, `--text-muted`, `--border`, `--border-strong`, `--accent`, `--accent-text`, `--ok`, `--ok-dark`, `--over`, `--over-dark`, `--over-mid`, `--sleep`, `--tag`
