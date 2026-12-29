# Scale — Engineering & Design Learnings

Numbered root-cause lessons from real bugs and on-device testing. Cite by number in commits and PRs.

1. **Single-screen lock requires `overflow: clip` + dynamic `1fr` rows (v1.0.1):** Fixed `aspect-ratio: 1` calendar tiles overflowed iPhone viewports and `overflow: hidden` still allowed finger panning to a blank region. Locking `html`/`body`/containers with `overflow: clip`, using `grid-auto-rows: 1fr` on the calendar grid, and swapping the Day Inspector in-place over the Weekly Stats Strip eliminates all vertical scrolling and layout shift.
2. **Never rely on CSS `:active` for mobile button press states (v1.0.2):** Mobile Safari keeps `:active` matched even after a finger drags outside the button bounds (sticky `:active`). Managing `.is-pressed` via Pointer Events with `pointermove` bounds hit-testing (+8 px slop) and `pointercancel`/`blur` cleanup replicates native OS `touchDragExit`.
3. **Always pass `{ updateViaCache: 'none' }` to `serviceWorker.register` and delay foreground checks by 4 s (v1.1.0):** Without `updateViaCache: 'none'`, iOS Safari can serve a stale `sw.js` from HTTP cache; checking immediately on `visibilitychange` can race iOS app resume.
4. **Never bundle Developer Mode into the default runtime (v1.1.0):** Keeping `dev-mode.js` and `debug-log.js` lazy-imported guarantees zero runtime cost when Developer Mode is off while allowing richer diagnostics (`<canvas>` hitboxes, colour-token scanning, frame graph, live safe-area readout) when on.
5. **Keep interactive hit areas ≥ 44×44 pt even for compact icons (v1.1.0):** Visual glyphs can stay crisp and small while their button box or `::before` hit area meets the 44 pt floor.
6. **Animate `transform` and `opacity` only (v1.1.0):** Removing `border-radius`, `background-color`, and `border-color` transitions and avoiding permanent idle `will-change` keeps all animations on the 120 Hz GPU compositor.

## 2026-12-19 — Haptics, Dev Mode Freeze, Toast Placement, and iOS Viewport Lock (`v1.1.1`)
- **Never nest `<input type="checkbox" switch>` inside `<button>` or stretch it `100% × 100%`**: On iOS WebKit, a stretched native switch inside a button is invalid HTML, composites a large UIKit switch layer, hijacks touch/drag gestures, and makes buttons feel sluggish. Use a single off-flow `<label id="hx-trigger"><input type="checkbox" switch></label>` (`1×1px`, `opacity: 0`, `pointer-events: none`) and invoke `hxTrigger.click()` synchronously inside the user-gesture `click` handler (falling back to `navigator.vibrate(10)` on Android).
- **Never observe `document.body` from Dev Mode's `MutationObserver` without excluding `#scale-dev-root`**: Calling `updateReadout()` inside a `MutationObserver` on `document.body` mutates `#sd-readout`'s text node, which synchronously re-triggers the observer in an infinite microtask loop and freezes the entire main thread (including on every subsequent launch if `localStorage['scale.dev']` was saved). Observe `.app-shell` only, guard against `root.contains(m.target)`, and only write `textContent` when the string changes.
- **Never position non-interactive toasts over the Top Bar**: Putting `.toast` at `top: env(safe-area-inset-top)` with `pointer-events: auto` covered the Scale logo during the 5-tap Dev Mode unlock countdown. Position `.toast` above the bottom dock with `pointer-events: none` by default (only `pointer-events: auto` when `.is-actionable`).
- **Keep `overflow: hidden; height: 100%;` on `html, body` + defensive `window.scrollTo(0, 0)`**: On iOS standalone PWAs, `overflow: clip` on `html`/`body` can leave the viewport shifted off-screen after input focus or reload; keep `overflow: hidden` on `html, body` (`overflow: clip` on inner containers) and reset scroll on `pageshow`, `visibilitychange`, and `focusout`.

## 2026-12-22: Day rollover, saving and the service worker (`v1.12.1`)
- **Never fix "today" at launch.** A Home Screen app can stay open for days. Read the date again on `visibilitychange`, `pageshow`, `focus` and a 30 s timer, then move every value derived from it.
- **Treat damaged data and empty data differently.** Returning an empty state on a parse error lets the next save erase everything.
- **Never await `client.navigate()` inside `activate`'s `waitUntil`.** The navigation waits for activation and activation waits for the navigation. Start recovery outside it, and only for visible pages that do not answer a ping.
- **Never swallow a failed precache request.** A half-filled cache that activates also deletes the complete one before it, and the app cannot open offline.
- **Only delete caches with the app's own prefix.** Every GitHub Pages project of one account shares an origin.

## 2026-12-22: What Safari runs at 120 Hz (`v1.25.1`)
- **Touch events and `requestAnimationFrame` run at 60 Hz in Safari on ProMotion iPhones by default** (the "Prefer Page Rendering Updates near 60fps" setting, on unless the owner turns it off). Anything that follows the finger through JavaScript, such as a sheet drag, updates at most 60 times a second.
- **Native scrolling and compositor animations can use the display's rate.** WebKit asks Core Animation for a high frame rate on the `transform` and `opacity` animations it hands off (`PlatformCAAnimationRemote.mm`, `setPreferredFrameRateRange`), and current WebKit also runs threaded time-based animations at a high frame rate on iOS. For something the finger drags, use a scroller with snap points instead of pointer events. This was read in WebKit's source and is not yet measured on the iPhone.
- **Correction (2026-12-23, measured on the owner's iPhone 17 Pro, iOS 27.3): the 60fps setting caps more than JavaScript.** With "Prefer Page Rendering Updates near 60fps" on, Settings, which moves by native scrolling with a scroll-driven dim, felt 30 to 60 Hz. With it off, it felt noticeably smoother and Developer Mode's Frames meter read 120. The line above came from reading WebKit's source; the phone showed the setting also limits how smooth native scrolling and compositor animations feel. When anyone reports choppiness, first ask whether that setting is off and whether Frames reads 120.


## 2026-12-23: Home Screen apps can be told the screen is shorter than it is (`v1.36.2`)
- **In an iOS Home Screen app with `viewport-fit=cover` and `black-translucent`, `innerHeight`, `100%`, `100dvh` and `position: fixed; inset: 0` can all stop short of the bottom of the screen by the status bar's height** (WebKit bug 313800: 812 in place of 874 on a 402 by 874 iPhone). `100vh` still spans the whole screen. Size every full-screen layer with `height: 100vh` (and `bottom: auto`) inside `@media (display-mode: standalone)`, and pin bottom sheets with `bottom: calc(100% - 100vh)`, which is 0 when there is no gap. StandBy found the gap on a phone on 2026-12-18; Scale's sheets got the fix in v1.36.2. Measure heights from one of those layers, not from `documentElement.clientHeight`.

## 2026-12-23: What a finger can move at 120 Hz in Safari, and what holds it back (`v1.36.5`)
- **Never drive a visual from a `scroll` event when a scroll-driven animation can do it.** Scroll events reach the page at its rendering rate (60 Hz on ProMotion iPhones by default, and fewer during a flick), so anything set from them steps while the native scroll glides. `animation-timeline` with a named `scroll-timeline` (and `timeline-scope` on a shared ancestor to reach an element outside the scroller) animates `opacity` or `transform` from the scroll position itself. Safari runs these in the UI process since 26.4 when the scroller has its own scrolling node (`ScrollTimeline::canBeAccelerated` in WebKit). Read in WebKit's source and Apple's release notes; not measured on an iPhone.
- **Before taking a scroll-driven animation off, freeze its current value** (read `getComputedStyle().opacity`, set it inline with no transition, flush), so the closing transition starts from there and not from the base value.
- **A non-passive `pointerdown`, `mousedown`, `touchstart` or `gesturestart` listener on the document makes every touch start wait for the page** before iOS may scroll (`WebPageProxy::updateTouchEventTracking`). Pass `{ passive: true }` wherever the handler never calls `preventDefault()`.

## 2026-12-24: A page that scrolls under controls that drag (`v1.44.0`)
- **`touch-action: pan-y` alone does not keep the page still once a sideways drag drifts up or down.** It only decides what the browser may start. The graph therefore also calls `preventDefault()` on `touchmove` (a non-passive listener) as soon as it reads the finger, and waits up to 90 ms, or 4 px sideways, before it starts, so a pull that begins on the graph never flashes the marker. Reasoned from the specification and WebKit's gesture handling, checked in Chromium, not on an iPhone.
- **Keep one total, not two.** The day's `calories` stays the whole total and the typed part is worked out (`typedRest`), so the graph, calendar, dock, backup and every older version read a day the same way with or without foods.

## 2026-12-24: Telling "go back" from "pass over" on a drawn line (`v1.46.0`)
- **Position alone can't tell an undo from a crossing.** With targets in rows, the way to a third food often runs over one already picked. What separates them is what the finger does there: it rests, lifts or turns to go back, and carries on straight to cross. Compare the direction of travel over the last 18 px before the target with the direction over the last 18 px as it leaves, not the angle to the target's centre, which reads a crossing 15 px off centre as a turn.
- **Test each step as a segment, not a point.** A fast finger moves 40 px or more between two touch events, so a small target must be tested against the line between them.

## 2026-12-24: Reading a barcode on a phone (`v1.50.0`)
- **Many poor frames beat one good photo.** On 481 real photos of packets, the best open reader (ZXing) read 40 and Scale's own 41; most photos were too blurred or too far for either. A live camera gives a try every tenth of a second at slightly different focus, distance and angle, so the reader can be simple. Compared on this computer, not on an iPhone.
- **Test a reader upside down.** A line of light and dark runs read backwards must also begin with a light run; when the line ended in the dark it silently didn't, and those packets were never read.

## 2026-12-24: Touches that were not meant (`v1.54.0`)
- **A gesture that can start by moving can also start by accident.** Sliding an amount began after 9 px sideways, so every thumb that slipped off a food logged it. A hold first (250 ms, within 10 px) leaves movement free to mean "never mind".
- **Every gesture that saves on letting go needs a way out that shows itself before the finger lifts:** here, moving off to the side (until v1.57.0, above or below the foods) dims the amount and says "Let go to cancel."
- **Don't leave the drag-away rule to the browser's click.** It allows a drag inside a large button. Watch the finger from `pointerdown` and drop the click yourself.

## 2026-12-24: Pulling a sheet from anywhere on it (`v1.59.0`)
- **Let each control decide first, then ask it.** The sheet listens above its controls and only takes a finger that none of them holds (`isFingerTaken`), so the rules for each control stay in one place and a new one needs one more question, not a new exception.
- **Don't capture the pointer on `pointerdown` for a drag that may never start.** The click then goes to the sheet in place of the button. Capture once the drag has begun.
- **Don't stop a list's first `touchmove` to keep it from scrolling.** From memory of WebKit, not tested: a stopped `touchmove` also costs the tap, so rows touched by a thumb that rolls a little would stop opening. A list with `overscroll-behavior: none` that is at its top doesn't move when pulled down, so the sheet can follow the touch events whether or not the browser thinks it is scrolling.
- **Speed is read over the last 80 ms, and is 0 if the finger stopped before it lifted.** The last movement alone called a finger that had stopped a flick.

## 2026-12-24: An invisible layer that made a list scroll (`v1.57.0`)
- **`opacity: 0` with `pointer-events: none` is not out of the way in Chromium.** The update curtain, a clear fixed layer over the whole app, sat on top when Chromium decided whether a touch may be stopped, so `preventDefault()` in the food list's `touchmove` was ignored (`cancelable` was false) and the list scrolled away under a held food. Found by hiding things one at a time. Give a layer that only shows sometimes `visibility: hidden` as well. Not known whether Safari does the same.
- **A slide along the direction a list scrolls needs a hold first and a refusal on every `touchmove` after it.** `touch-action: none` on the amount would also work, but then no scroll could start on that column, right where a thumb scrolls.

## 2026-12-24: A grid of sixteen foods that hid the food you wanted (`v1.64.0`)
- **Finding the food is the slow part, not logging it.** The grid, the line drawn through it and the slide on its tiles were built around how few touches a known food takes. The owner found drawing "pretty nice" but "hard to find the item", and asked why a food they never had was on it. A plain list of what they really log, and a search that looks like any other search, cost one tap more and are usable.
- **Don't fill an empty place with an example.** Starter foods in the grid read as the app claiming "you eat this". An empty list says how it fills.
- **A control you set by hand must not travel with the hand.** The amount's readout follows the finger's row, which was fine for one quick slide and wrong for setting a number. The dial now has one place, by the search line, and a Cancel you can see.

## 2026-12-24: A mark on every row marks nothing (`v1.64.2`, `v1.64.10`)
- **Show a badge only for the exception.** The protein balance stood on every logged food, grey and tipped nearly the same way on most, and the owner only read the one with a number. Kept for foods rated 1 or more, it points at something. Since v1.117.0 the tally that replaced it stands on most foods again, because its levels can be told apart without a number.
- **Check that a warning is seen, not only that it is sent.** "Couldn't save" was raised inside the save and covered in the same instant by "Weight saved.", so a full phone claimed success. Anything that reports a result must ask the save how it went.

## 2026-12-25: A page that grows out of a button by scrolling (`v1.78.0`)
- **To let a swipe start on a bar that stands still, put the bar inside the scroller** (`position: sticky; bottom: 0`), and the browser scrolls from it as from anywhere else. Following the finger by script from the button would have been limited to the page's own rate.
- **A snap page that ends above such a bar needs `scroll-margin-bottom` of the bar's height.** Safari's engine lets a tall page scroll freely only while it covers the whole scroller; in the last 80 px it no longer did, and the page jumped back to its top. `scroll-padding-bottom` fixed that in Chromium but not in WebKit. Seen in WebKitGTK 2.52.
- **`overflow-x: clip` with `overflow-y: visible` can leave part of a scaled layer unpainted in Safari's engine.** Half of the food card stayed blank after it had grown, also at rest. `overflow: clip` both ways, on a box that reaches as far down as anything inside it moves, painted all of it. Seen in WebKitGTK 2.52 and not in Chromium, so look at every new layout in both. Not known whether the iPhone would have shown it.
- **Snap to a box that is not itself transformed or sticky.** The card scales inside a plain wrapper, and the first page's resting point is a 1 px mark, so the resting points never move.

## 2026-12-25: The food card and the Add food screen as one card (`v1.80.0`)
- **Two cards that lead to each other must be the same card.** The food page kept its own size, under the logo and above the dock, while its + opened a full sheet, and the owner read that as "bigger than the previous card. So that doesn't make sense". They now share one value for the top edge and the same corners, colour, handle and bottom row. A test compares their boxes.
- **"Swipes up from the button" meant picking a card up, not a button turning into one.** v1.78.0 scaled the card out of the button, as the mockup did. A thing under a finger should keep its size and stay under the finger.
- **A card moved down by `transform` makes its scroller longer.** While it was still 80 px lower than its place, WebKit's scroll length was 80 px more, and shrank during the swipe. `overflow: clip` on the page around it keeps the length fixed; room for the card's shadow is padding taken back by a negative margin, `scroll-margin-top` and `view-timeline-inset`.
- **Round corners on a sticky head let the list show through beside them.** With the corners on the card (`overflow: clip`) and on the scroller itself, the head can be square and nothing shows.
- **With nothing standing over the end of the scroller, `scroll-margin-bottom` is not needed** (see v1.78.0): the end of a long day is reached in both engines.

## 2026-12-25: A scale that left the screen (`v1.80.1`)
- **Something that belongs to a row must stand in the same box as the row.** The amount's readout was a fixed layer of its own, placed once from the row's `getBoundingClientRect()`. The Add food screen follows `visualViewport.offsetTop`, the readout did not, so when iOS moved the page during the slide only the readout left. Inside the same card there is nothing to keep in step.
- **With the keyboard up, a touch's `clientY` changes when iOS moves the page, even if the finger rests.** Take `visualViewport.offsetTop` off before deciding that a finger has moved away.
- **To imitate it in Chromium,** override `visualViewport.offsetTop`, send its `scroll` event and move the touch by the same amount, then compare places on the screen (`top - offsetTop`), not on the page. Checks with a keyboard that stays still passed all along.
- **Also move the page without sending the event** (`v1.137.1`). A place worked out from `visualViewport.offsetTop`, read fresh, and from a card that follows its last event disagreed by the move, and the amount went under the thumb. Work out a place inside a card from the card alone.

## 2026-12-25: One food, one card (`v1.85.0`)
- **A card that only shows a thing makes the owner look for its Edit button.** The amount was editable by a second card, reached from another spot on the row. One card with the amount in it needed no button and less code.
- **A margin doesn't shrink.** The meal's list kept a bottom margin as high as the keyboard, and once that no longer fitted, flexbox pushed the button below it under the keys. A part that must stand at the bottom while the rest may be covered belongs at `position: absolute; bottom: 0`.
- **To glide a layout change together with a moving parent, measure before the parent is told to move.** Reading a place after setting `--search-lift` already gave the new layout, and the card dropped 55 px before it rose.

## 2026-12-25: A key that disappeared (`v1.85.1`)
- **Never change an input's value inside `beforeinput` and let the key go on.** Safari's engine then inserts nothing, without an error and without an `input` event. Cancel the event, set the value to the key's `data` and send `input` yourself. Chromium inserts the key either way, so only a check in WebKit shows it.

## 2026-12-25: A camera inside the app (`v1.91.0`)
- **iOS has three faults around a live camera to build around** (read in WebKit's bug reports, not seen on the owner's phone). A Home Screen app is asked for the camera again on each launch (215884, 280394). A stream asked for upright gets its width and height mixed up (323550), so ask for it lying down and use only `videoWidth` and `videoHeight`. On iOS 27 a second stream in the same `<video>` shows smaller (330932), so make a new element each time.
- **Safari picks the ultra wide front camera on iPhones that have one** (iPhone 17 on; `v1.92.2`). Tell it by its square sensor (`width.max` equals `height.max` in `getCapabilities()`), not by its name, which follows the phone's language, and open the other front camera by its `deviceId`. Stop the first one before that.
- **`getUserMedia` can answer after the camera is no longer wanted.** Closing the card while iOS still asks would leave the camera on. Count the starts, and stop any stream that belongs to an earlier one.
- **A mouse let go after a drag still sends a click; a finger doesn't.** Only a check by mouse shows a drag on the time-lapse's photo also starting playback.

## 2026-12-25: A press taken by something you can't see (`v1.91.1`)
- **A layer that moves by `transform` still takes presses where it goes, even with nothing drawn there.** The time-lapse's sliding window covered the play button. Layers that only show something get `pointer-events: none`.
- **Test a button from every state it can be pressed in.** Play had been checked at the end of the strip, where the window happens to be out of the way.

## 2026-12-25: A bar at the wrong end (`v1.102.0`)
- **`position: sticky; top: 0` does not hold in a `flex-direction: column-reverse` scroller in WebKit** (seen in WebKitGTK, v1.102.0): the bar stood at the bottom edge, while Chromium showed it right. To open a scroller at its end without a jump, set `scrollTop` in a script straight after it in the HTML.

## 2026-12-25: A tick for a finger that holds still (`v1.115.0`)
- **`label.click()` on a hidden switch does not tick.** In WebKit's source (main, read 2026-12-25) a click made by a script is untrusted (`Element::dispatchSimulatedClick`), and only a trusted click during a user gesture reaches `performSwitchHapticFeedback`. The `ios-haptics` library reports the same change from iOS 26.5. A long press opened from a timer has no gesture either.
- **What can tick is a real finger that landed on a real switch**: when it is steered past the middle on a `touchmove`, or when it lifts off a switch still in the layout, which WebKit treats as a tap. So a tick for a hold is asked for as the menu opens, lands on the finger's next movement, and at the latest when the finger lifts (`tick(true)`). Read in the source, not felt on an iPhone.
- **A switch over the month takes the touch from the browser**, so taps, holds and the swipe to the next page are read in `app.js` there. The swipe sets `scrollTop` from touch events, with `scroll-snap-type` off until the glide has ended, or the snap would jump.

## 2026-12-25: A held food that stayed on the screen (`v1.117.1`)
- **`setPointerCapture` does not catch a `pointercancel` that comes before the finger moves again.** In WebKit's source (2.52.6) capture is only pending until the next pointer event, and `cancelPointer` clears it and sends the cancel to whatever is under the finger. If the hold has just put something there, a listener on the first element never hears it. Listen for `pointerup` and `pointercancel` on `window`, matched by `pointerId`.
- **A state that covers the screen must not depend on one event to end.** End it on `blur` and `visibilitychange` too, and when a new primary pointer comes down.

## 2026-12-26: Lining up a large digit with the words under it (`v1.133.1`)
- **`measureText().actualBoundingBoxLeft` can't tell where a character's ink starts in Safari's engine.** It answered 0 for every digit in WebKitGTK, where Chromium answered the room before it. Draw the character on a canvas and read the first column with ink instead.

## 2026-12-26: A card knocked off the screen by the keyboard (`v1.192.1`)
- **On an iPhone Safari centres a tapped field even if it is in sight already** (`_zoomToFocusRect` in WebKit's `WKWebViewIOS.mm`, read 2026-12-26: `forceScroll` is set when the keyboard has its bar). A sheet that also raises itself by the keyboard's height moves twice. Focus the field yourself in `mousedown` with `preventScroll: true`, which WebKit honours, and work out the sheet's place from the row being typed in, less `visualViewport.offsetTop`.

## 2026-12-27: AutoFill Contact over a field that isn't about a person (`v1.218.1`)
- **Safari ignores `autocomplete="off"`** (Apple's "Improving AutoFill experiences for your forms") and guesses from the words on and around a field, so a meal's "Name" got the iPhone's contacts. A field with `name="search"` and `autocomplete="off"` is left alone: found in Safari's own script and seen to work in the iPhone simulator by another project (github.com/block/builderbot/pull/1104), not yet by us on an iPhone. Any new text field that says "name", "address", "phone" or "email" and means something else needs it.

## 2026-12-29: A list crushed by a keyboard counted twice (`v1.239.4`)
- **Don't build a layout on `visualViewport.height` unchecked.** On the owner's iPhone the Add food list had no height left after the keys went from digits back to letters. A height of two keyboards missing gives exactly that in Chromium; that iOS really said so is inferred from the screenshot. Refuse a height no keyboard can have, keep the last good one, and ask again on a timer, since the right one may come without an event.
