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

