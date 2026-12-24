# Scale — Design Specification

Taken from the code. Where this file and the code disagree, the code wins. Update this file in the same PR as any change to the look.

## 1. Brand Slot

| Slot | Value |
| :--- | :--- |
| **Name** | Scale |
| **Theme** | One, always dark |
| **Paper & Ink** | `#000000` / `#ffffff` |
| **Accent** | Yellow `#fff200` |
| **State colours** | Within target `#22c55e`, over target `#ff3b30`, each with a Display P3 version |
| **Sleep** | Blue `#38bdf8`, used only for sleep: the graph's bars for nights that reached the target and, in the calendar's Sleep view, nights that reached the target (red when short). A short night's bar on the graph is `#212121` at half the target or less, then `#12354e` at 70% and `#5a82b3` from 90%, blended in OKLCH (Wada 67, v1.43.0) |
| **Photo tick** | The within-target green, on a 26 px circle |
| **Interface Font** | `system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif` |
| **Icon Idea** | Balance beam over a solid triangular fulcrum |

## 2. Colour Roles

Components use the custom properties on `:root` in `styles.css`:
- `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--toast` (solid `#1c1c1c`, so it stays readable over calendar tiles; since v1.42.0 the message tile has no border, 12 px corners and its action in yellow on the right, a button as high as the tile and at least 76 px wide since v1.55.0; the rest of the tile only puts it away)
- `--text`, `--text-dim`, `--text-muted`
- `--border`, `--border-strong`
- `--accent`, `--accent-text`
- `--ok`, `--over`, `--sleep`

### Layouts
- **Year**: four months across and three down in the space of the weekday row and month grid, so nothing else moves; each day a rounded square (2.5 px corners) sized by container query units to fit 7 by 6 in its month's box, names in 11 px / 600.
- **Two pages** (v1.44.0): the main screen is a native vertical scroller with two snap points. The first page is the graph and calendar; the last 58 px show the head of the food card, the second page. Its head stays at the top while its list scrolls. Add food, a 44 by 44 px plus icon (v1.66.1), stands 7 px above the dock on the right on both pages. Across from it on the food card is the view dropdown (v1.52.0), in the toast grey, so Add food stays the only yellow button there; it is hidden on the first page and on a day with no food.
- **Calories or Sleep dropdown** (v1.73.0, the owner's pick from the calendar mockups of 2026-12-23): the yellow button (30 px tall, black 12 px words) and, 8 px under it, a menu 160 px wide with 14 px corners in `rgba(44, 44, 46, 0.82)` over an 18 px blur, two 46 px rows in white 17 px / 400 with a line between them and a white tick at the view shown. No colour key (the owner took it out). While it is open the days behind it are at 55%.
- **Food view dropdown** (v1.72.0): one tile in the toast grey, 44 px tall and as wide as its longest choice so it never changes size. The button names what is shown now, and the tile grows up out of it in 44 px rows to hold only the other choices, so no choice stands twice and none needs a tick or a fill. No shadow: a 4 px gap in the card's colour sets the open tile off from what is under it. As on the tabs, what is shown is white and the rest `--text-dim`.
- **Receipt** (v1.52.0): paper `#f4f1ea`, print `#111`, side notes `#555`, the phone's monospace at 13 px, a dashed rule under the date, a 2 px rule over the total and a torn edge cut by a mask. The only light surface in the app. Its rows are 20 px tall, the one exception to the 44 px rule, because they are the full width of the paper and a loose receipt no longer reads as one.
- **Add food screen** (v1.44.0, laid out again in v1.64.0): a sheet that stops under the status bar. From the top: day, meals, a 36 px row with the meal's calories and Select, that meal's list, the foods to add as a list on a `#161616` tile with 44 px rows (it gets 1.9 times the room of the meal's list), and a 48 px search line with the barcode button and Done. Tapping a food shows its compact offline nutrition details (kcal, protein, protein rating, per 100 g/ml or piece, protein per 100 kcal, portion weight, barcode when present) in that same slot right above the search line, with Add (or Done and a bin for a logged food; v1.67.0). Tapping a logged food's amount pill opens the dial there with Save and a bin (v1.65.0), and holding and sliding sets the amount in one go. On the Food Card, tapping a food's name opens the details sheet and tapping its amount opens the amount sheet. While searching, the search line goes to the top under the meals, and what it finds hangs from it as a list that is only as tall as it needs to be, with 60 px free above the keyboard for the bar iOS draws there. The one filled yellow button is Done, Add, Add 3 or Save; Cancel stands there without a fill. Barcode scan and New food swap in inline inside Add food instead of opening a second sheet over it (v1.68.0).
- **Portrait**: graph takes the space left above a fixed-size calendar.
- **Portrait under 700 px tall**: calendar tiles get lower so the graph keeps its place.
- **Landscape under 500 px tall**: graph and calendar side by side; the Add food screen has the meal on the left and the foods to add on the right. Beside a keyboard only what is being typed into and what it finds are shown.

## 3. Type Scale (Whole Pixels)

| Role | Size / Weight |
| :--- | :--- |
| Sheet numeric input | `44px` / `650` (`tabular-nums`); `40px` on screens up to 360 px wide |
| Hero weight readout | `32px` / `700` (`tabular-nums`) |
| Sheet title and entry day | `18px` / `650` |
| Brand title | `17px` / `650` |
| Food card title | `16px` / `650` |
| Meal heading over its foods | `17px` / `650`, its kcal `14px` / `400` dim |
| Food row | `15px` / `400`, its amount `13px` dim on a tile, its kcal `14px` / `400` dim (`tabular-nums`) |
| Food to add | `15px` / `400`, its amount `13px` dim, its kcal `14px` dim, `New food` in yellow |
| Section heading / primary button | `14px` / `650` |
| Stat value / segment label | `13px` / `650` |
| Body / supporting text | `12px` / `500` |
| Micro labels / calendar numerals | `11px` / `600` (`tabular-nums`) |

A Settings row with an action carries a button on the right, and a short status under its label only when there is a state to report (Save a backup: when the last backup was made), `12px` / `500` muted. No explanations under labels.

## 4. Copy Rules
- Short, plain, warm, sentence case.
- Never use punishing words (`wrong`, `failed`, `incorrect`).
- No middle dots, hints or subtitles.

## 5. Motion & Interaction Laws
- Animate `transform` and `opacity` only; zero `border-radius`, `width`, `height`, `box-shadow`, `clip-path`, or `filter` animations.
- Pointer-tracked `.is-pressed` state with 8 px drag-exit cancellation (`touchDragExit`) and Web Animations spring release (`320ms cubic-bezier(0.3, 1.6, 0.5, 1)`).
- Segmented thumb: `380ms cubic-bezier(0.32, 0.72, 0, 1)`. The food card's view dropdown: the tile, already full size, slides out from behind its button, cut off at the button's middle (`transform` only), in `320ms cubic-bezier(0.32, 0.72, 0, 1)`, and back in `240ms` on the same curve; the word picked moves from its row into the button in those 240 ms while the old one fades in 100 ms. The Calories or Sleep menu grows from its button's corner, from `scale(0.8)` in `280ms cubic-bezier(0.32, 0.72, 0, 1)` while it fades in over 160 ms, and leaves in 200 ms. When the view changes, the new word rolls up into the button over `260ms cubic-bezier(0.2, 0.9, 0.3, 1.15)` and a ripple leaves the dropdown: every tile of the month is nudged 3 px away from the button and scaled to 1.04 and back (`340ms ease-in-out`), and each changed tile's old colour, with its day number in the old number colour, fades out (`140ms cubic-bezier(0.4, 0, 0.2, 1)`), so a number never changes before its tile. The nearest day starts in the first frame and each other day after its extra distance from the button's centre at 1.6 px per ms (since v1.36.15; never add a wait before the wave), so the wave front is a circle round the button. Sheets: open `380ms cubic-bezier(0.32, 0.72, 0, 1)` (since v1.36.4; it moves no more than about 85 px per 60 Hz frame on Settings, where the old `260ms cubic-bezier(0.22, 1, 0.36, 1)` moved 128 px in the first); close `280ms ease`, with the dim on the same timing; a flick down closes on `cubic-bezier(0.32, 0.72, 0, 1)` at the finger's speed, 140 to 280 ms. Settings is dragged by native scrolling (a full-screen scroller with open and closed snap points), so it follows the finger at the display's rate, and from the first touch its dim is a scroll-driven animation on that scroller (v1.36.5), never set from a scroll event; every other sheet is moved by script. They are pulled shut from anywhere (v1.59.0, `attachSheetDrag`): 10 px of movement, more down than sideways, takes the finger from whatever it landed on (4 px on the header), and the sheet follows from there without a jump. Let go, it closes once it has moved 110 px or 28% of its height, or on a flick of 0.45 px a ms over 40 px (24 px on the header); a pull that starts low needs less, 60% of the way to the bottom of the screen, or half of it for a flick. A finger moving back up keeps it open. What a control does with a finger comes first: the dial (unless the finger goes down twice as far as sideways), the ring, a stepper once it repeats, an amount or a food held, circles, and a list that is scrolled down.
- Weight dial (v1.37.0, moved by script since v1.41.0): a ruler under the weight, one 0.01 kg tick every 8 px, dragged by the finger through an invisible haptic switch and gliding on after a flick (ease-out cubic, transform only) to rest on a tick; ticks are the track's background (every 0.1 kg 24 px tall at 85% white, every 0.05 17 px at 50%, every 0.01 11 px at 28%), labels every 0.1 kg in 11 px muted, a 3 px yellow needle in the middle and a 6 px white dot at the weight the sheet opened on, where the dial holds for 24 px of finger either way (since v1.41.1).  The edges fade into the sheet over 56 px.
- Amount dial (v1.62.0, `food-dial.js`): the weight dial's look, height, needle, fade and glide, for any food. One step of the food is 10 px (48 px for foods counted in pieces), with a tall line and a number at every round amount, 40 to 100 px apart. It holds for 22 px of finger at the amount it opened with and at the five logged most, each with a white dot. No faster-finger gain: a flick covers the distance. Under a number that has a dial, the line shows only while typing.
- Amount slide (v1.44.0): holding a food for 250 ms within 10 px (moving sooner lets it go, v1.54.0) shows the amount in 44 px, with its kcal and a ruler under a yellow needle. The ruler goes sideways with the finger, left for more, as on the weight dial (again since v1.61.0; v1.57.0 to v1.60.1 went up and down). 10 px of finger is one step, and it holds for 22 px at the amount used last and at amounts logged before. The panel stands 12 px above the food, or 44 px below one too near the top, and never moves while it is up. It fades in 140 ms; the ruler's `transform` follows the finger. With the finger up or down by more than 64 px and 0.4 of its way sideways (`isAway`), the panel drops to 30% opacity and it says "Let go to cancel."
- The protein balance (v1.51.0): level at a rating of 1, 30 degrees for each whole point, 20 at most. It swings to a new value in `700ms cubic-bezier(0.3, 1.8, 0.5, 1)`, past it and back. Beside its number (a day's on the food card, a food's on its dial) it is always there, muted below 1, with its beam and number yellow at 1 and over. Without a number (on a food's row, and beside the day's calories on Add food) it shows only at 1 and over, so it points out what is good and says nothing about the rest (v1.64.2).
- Logged foods by finger (v1.45.0): 8 px of movement decides between a scroll and a pull. The amount is held for 250 ms first and follows the same ruler as a food to add. Pulled left (v1.53.0), the row moves with the finger and a 72 px red button with a bin comes in beside it; past half its width, or on a flick of 0.3 px a ms, it stays open 82 px to the left (`260ms`), and further pulls follow the finger by a fifth. Tapping the button slides both away in `200ms`. Held for 450 ms, the row lifts onto an opaque tile, moves with the finger up and down and a tenth as far sideways, and the meal under the finger turns yellow. Rows and meal names that end up elsewhere glide there in `280ms cubic-bezier(0.32, 0.72, 0, 1)`.
- Picking several foods (v1.58.0, styled as a button in v1.66.2): Select stands over the list at the right (v1.60.0) in a 32 px rounded secondary button (`--surface-2`, `13px` / `650`, 44 px hit slop, `--surface-3` while active as Cancel); 22 px circles, 1.5 px line in `--text-muted`, come in on a 44 px strip at the left while the names move 32 px aside (`220ms cubic-bezier(0.32, 0.72, 0, 1)`) into the place of the protein balance; picked, they are yellow with a black tick (black with white on the receipt). The bar takes the exact place of the search line or of Add food and rises 10 px as it fades in (160 ms); Delete is the only red in it. Foods to add drop to 35%. Carried together, the held row shows two edges under it and the count in yellow.
- Going to the search and back (v1.64.0): the search line glides to its new place in `280ms cubic-bezier(0.32, 0.72, 0, 1)` and the list fades in beside it in `280ms ease-out`.
- Food rows: a food just added fades in and rises 14 px in `300ms cubic-bezier(0.32, 0.72, 0, 1)`.
- Bedtime ring (v1.38.0): 144 px, a 20 px track in `--surface-2` at radius 56, the arc in `--sleep` with round caps from bed to wake, 26 px white handles with a black moon and sun, hour marks inside (longer at 6 and 18, labels 0 and 12 in 10 px muted), the hours in the middle in 15 px / 650. Times beside it in 30 px / 700 under 12 px labels. During a drag only the handles' `transform`, the arc's dash and rotation and the text change, set from pointer events; nothing animates by itself.
- Stone (v1.39.0): on saving a weight shown in the graph, an 8 px yellow point falls from 16 px above the graph to its place, `240ms cubic-bezier(0.11, 0, 0.5, 0)` after a 90 ms wait, with a 22 px streak above it that fades in 90 ms on landing; two 48 px rings (1.5 px yellow line) grow from `scale(0.16)` on `cubic-bezier(0.2, 0.7, 0.3, 1)`, the first to full size from 0.9 opacity in 560 ms, the second to 0.7 from 0.55, 120 ms later; the line between the point's neighbours appears as a cover in `--bg` fades in 160 ms; the point shrinks to half and fades in 300 ms after resting 260 ms. No wave along the line: it would redraw the line from script each frame.
- Year (v1.40.0): the month zooms into its place among twelve small months while the year grows out of it, `420ms cubic-bezier(0.32, 0.72, 0, 1)`, uniform scale by width from the grid's top left, both fading, inside the card's body (clipped only while zooming); back is the same reversed. Arrows in the year slide it 18 px with a fade like a month change. Calories or Sleep in the year fades each month's old colours in 140 ms as a wave from the button reaches it at 1.6 px per ms.
- Photo viewer: the photo grows out of its tile in `420ms cubic-bezier(0.32, 0.72, 0, 1)` over a black layer fading in `300ms`; it follows a dragging finger, shrinking to 70% at most, and closes past 110 px or a flick, settling back into its tile in `340ms`. Flip turns the new photo over from its mirror image in `360ms` on the same curve. Only `transform` and `opacity` move.
- Month change: graph, calendar and title slide 18 px and fade, `220ms cubic-bezier(0.22, 1, 0.36, 1)`.
- Tap targets are at least 44×44 pt, except calendar tiles (38 px, lower on short screens), which trade size for a full month on one screen, and full-width logged food rows (32 px since v1.66.3; 20 px on receipt since v1.70.3) for denser scanning.
- No haptics. Safari on the iPhone has no way for a web page to vibrate (`navigator.vibrate` does not exist there), so the Android-only call was removed in v1.36.6. The iOS switch haptic was removed in v1.1.2 because it made the page jump.
- `prefers-reduced-motion: reduce` collapses durations to `1ms` and disables JS springs.
