# Scale — Engineering & Design Learnings

Numbered root-cause lessons from real bugs and on-device testing. Cite by number in commits and PRs.

1. **Single-screen lock requires `overflow: clip` + dynamic `1fr` rows (v1.0.1):** Fixed `aspect-ratio: 1` calendar tiles overflowed iPhone viewports and `overflow: hidden` still allowed finger panning to a blank region. Locking `html`/`body`/containers with `overflow: clip`, using `grid-auto-rows: 1fr` on the calendar grid, and swapping the Day Inspector in-place over the Weekly Stats Strip eliminates all vertical scrolling and layout shift.
2. **Never rely on CSS `:active` for mobile button press states (v1.0.2):** Mobile Safari keeps `:active` matched even after a finger drags outside the button bounds (sticky `:active`). Managing `.is-pressed` via Pointer Events with `pointermove` bounds hit-testing (+8 px slop) and `pointercancel`/`blur` cleanup replicates native OS `touchDragExit`.
3. **Always pass `{ updateViaCache: 'none' }` to `serviceWorker.register` and delay foreground checks by 4 s (v1.1.0):** Without `updateViaCache: 'none'`, iOS Safari can serve a stale `sw.js` from HTTP cache; checking immediately on `visibilitychange` can race iOS app resume.
4. **Never bundle Developer Mode into the default runtime (v1.1.0):** Keeping `dev-mode.js` and `debug-log.js` lazy-imported guarantees zero runtime cost when Developer Mode is off while allowing richer diagnostics (`<canvas>` hitboxes, colour-token scanning, frame graph, live safe-area readout) when on.
5. **Keep interactive hit areas ≥ 44×44 pt even for compact icons (v1.1.0):** Visual glyphs can stay crisp and small while their button box or `::before` hit area meets the 44 pt floor.
6. **Animate `transform` and `opacity` only (v1.1.0):** Removing `border-radius`, `background-color`, and `border-color` transitions and avoiding permanent idle `will-change` keeps all animations on the 120 Hz GPU compositor.
