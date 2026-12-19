# Scale — UI Glossary

Canonical plain names for every `data-part` element in Scale. Checked in CI by `scripts/check-parts.mjs`.

## Main Screen

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| App Shell | Root single-screen container | `.app-shell` in `index.html` |
| Top Bar | Header holding Scale logo and Settings | `.top-bar` in `index.html` |
| Scale Logo | Brand mark and title; tap 5 times to toggle Developer Mode | `#brand-trigger` in `index.html` |
| Top Actions | Right-side header controls container | `.top-actions` in `index.html` |
| Settings Button | Opens the Settings bottom sheet | `#settings-btn` in `index.html` |
| Main Stage | Non-scrolling vertical container for Weight and Calories cards | `#main-stage` in `index.html` |
| Weight Card | Top card holding hero weight readout and SVG trend graph | `.weight-panel` in `index.html` |
| Weight Header | Top row of Weight Card | `.weight-header` in `index.html` |
| Weight Readout | Hero weight value, 7d delta pill, and subtitle | `.weight-readout` in `index.html` |
| Current Weight Value | Large latest or scrubbed weight number | `#hero-weight` in `index.html` |
| 7-Day Weight Delta Pill | 7-day trend delta badge | `#hero-delta` in `index.html` |
| Weight Subtitle | 7-day trend or scrubbed day summary line | `#hero-sub` in `index.html` |
| Time Range Switcher | 3-way segmented control (`14D`, `30D`, `90D`) | `.seg-range` in `index.html` |
| Range Pill (14D) | Selects 14-day weight graph window | `[data-range="14"]` in `index.html` |
| Range Pill (30D) | Selects 30-day weight graph window | `[data-range="30"]` in `index.html` |
| Range Pill (90D) | Selects 90-day weight graph window | `[data-range="90"]` in `index.html` |
| Weight Trend Graph | Interactive scrubbable SVG chart + calorie pulse strip | `#chart-wrap` in `index.html` |
| Weight Trend Glow | Luminous gradient fill under the EMA trend curve | `<path>` in `app.js` |
| Weight Entries Curve | Smooth curve through actual logged daily weigh-ins | `<path>` in `app.js` |
| Weight Trend Curve | Optional 7-day EMA smoothed trend overlay | `<path>` in `app.js` |
| Daily Weigh-In Dot | Minor line marker on each logged weight entry | `<circle>` in `app.js` |
| Weight Trajectory Projection | Smooth forward trend continuation past the Today marker | `<path>` in `app.js` |
| Today Marker Bar | Crisp white vertical bar marking Today (or active scrub point) | `<line>` in `app.js` |
| Calorie Pulse Strip | Daily calorie adherence beads aligned under the weight axis | `<g>` in `app.js` |
| Empty Graph State | First-run prompt inside empty graph | `#chart-empty` in `index.html` |
| Graph Axis Footer | Start date, pulse legend, and end date row | `.chart-foot` in `index.html` |
| Calorie Pulse Legend | On-target and over-target dot legend | `.axis-center-hint` in `index.html` |
| Calories Card | Bottom card holding accountability stats and monthly calendar | `.calendar-panel` in `index.html` |
| Calories Header | Title, target summary, and month navigation | `.section-header` in `index.html` |
| Calorie Target Summary | Target kcal and monthly on-target summary | `#accountability-line` in `index.html` |
| Month Navigation | Previous/next month arrows and month title | `.month-nav` in `index.html` |
| Previous Month Button | Navigates calendar to previous month | `#prev-month-btn` in `index.html` |
| Month Title | Current displayed calendar month and year | `#month-title` in `index.html` |
| Next Month Button | Navigates calendar to next month | `#next-month-btn` in `index.html` |
| Accountability Stats Slot | Fixed-height slot swapping Weekly Stats and Day Inspector | `.stats-slot` in `index.html` |
| Weekly Stats Strip | 3-column 7d accountability strip | `#stats-strip` in `index.html` |
| 7d On-Target Stat | Rolling 7-day on-target ratio | `.stat-item` in `index.html` |
| 7d Balance Stat | Rolling 7-day net calorie balance | `.stat-item` in `index.html` |
| Streak Stat | Consecutive logging streak in days | `.stat-item` in `index.html` |
| Day Inspector Bar | In-place selected-day readout and edit action | `#day-inspector` in `index.html` |
| Edit Day Button | Opens Log Entry Sheet for selected day | `#inspector-edit-btn` in `index.html` |
| Close Inspector Button | Clears selected calendar day | `#inspector-close-btn` in `index.html` |
| Calendar Weekday Row | Monday–Sunday column headers | `.cal-weekdays` in `index.html` |
| Calorie Calendar Grid | Monthly 7-column accountability ledger | `#calendar-grid` in `index.html` |
| Calendar Day Tile | Individual day cell inside Calorie Calendar Grid | `.cal-cell` in `app.js` |
| Quick-Log Dock | Fixed bottom thumb-zone logging bar | `.log-dock` in `index.html` |
| Morning Weight Button | Opens Log Entry Sheet on Weight tab | `#dock-weight-btn` in `index.html` |
| Night Calories Button | Opens Log Entry Sheet on Calories tab | `#dock-cal-btn` in `index.html` |

## Log Entry Sheet

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Log Entry Sheet | Bottom sheet for logging weight and calories | `#log-sheet` in `index.html` |
| Entry Date Switcher | Previous/next day switcher inside Log Entry Sheet | `.date-switcher` in `index.html` |
| Previous Day Button | Moves entry date back one day | `#sheet-prev-day` in `index.html` |
| Next Day Button | Moves entry date forward one day | `#sheet-next-day` in `index.html` |
| Close Sheet Button | Dismisses Log Entry Sheet | `#log-sheet-close` in `index.html` |
| Log Mode Switcher | 2-way Weight / Calories tab switcher | `.seg-mode` in `index.html` |
| Weight Tab | Switches Log Entry Sheet to Weight pane | `#tab-weight` in `index.html` |
| Calories Tab | Switches Log Entry Sheet to Calories pane | `#tab-calories` in `index.html` |
| Weight Input Pane | Weight numeric input and nudge controls | `#pane-weight` in `index.html` |
| Weight Numeric Input | Direct decimal weight input field | `#weight-input` in `index.html` |
| Weight Nudge Buttons | Quick ±0.1 / ±0.5 weight adjustment buttons | `.nudge-row` in `index.html` |
| Weight Nudge Button | Single weight step button | `[data-weight-delta]` in `index.html` |
| Calories Input Pane | Calorie numeric input and budget meter | `#pane-calories` in `index.html` |
| Calories Numeric Input | Direct integer calorie input field | `#cal-input` in `index.html` |
| Calorie Budget Meter | Live daily budget progress bar with target marker | `.budget-meter-wrap` in `index.html` |
| Calorie Target Line | Solid vertical target marker at 80% along the calorie track | `#budget-meter-marker` in `index.html` |
| Clear Entry Button | Clears active weight or calorie value for the chosen date | `#sheet-clear-btn` in `index.html` |
| Save Entry Button | Commits weight or calorie entry | `#sheet-save-btn` in `index.html` |

## Settings Sheet

| Plain name | What it is | In code |
| :--- | :--- | :--- |
| Settings Sheet | Bottom sheet for daily calorie target and reset | `#settings-sheet` in `index.html` |
| Close Settings Button | Dismisses Settings Sheet | `#settings-close-btn` in `index.html` |
| Calorie Target Setting | Daily calorie budget row | `.setting-row` in `index.html` |
| Decrease Target Button | Lowers daily calorie target by 50 kcal | `#target-dec` in `index.html` |
| Calorie Target Input | Direct numeric input for daily calorie target | `#target-input` in `index.html` |
| Increase Target Button | Raises daily calorie target by 50 kcal | `#target-inc` in `index.html` |
| Trend Line Setting | Row controlling optional 7-day EMA trend overlay | `.setting-row` in `index.html` |
| Toggle Trend Line Switch | Toggles 7-day EMA trend line on or off | `#toggle-trend-btn` in `index.html` |
| Calendar Calories Setting | Row controlling optional calorie numbers inside calendar tiles | `.setting-row` in `index.html` |
| Toggle Calendar Calories Switch | Toggles calorie numbers inside day tiles on or off | `#toggle-cal-nums-btn` in `index.html` |
| Erase All Data Button | Two-tap destructive reset for logged entries | `#reset-all-btn` in `index.html` |
| Version Footer | App version label inside Settings | `#settings-version` in `index.html` |

## Colour roles
`--bg`, `--surface`, `--surface-2`, `--surface-3`, `--text`, `--text-dim`, `--text-muted`, `--border`, `--border-strong`, `--accent`, `--accent-text`, `--accent-soft`, `--ok`, `--ok-bg`, `--ok-border`, `--over`, `--over-bg`, `--over-border`
