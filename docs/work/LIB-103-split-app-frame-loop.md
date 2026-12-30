# LIB-103 — Split the frame loop and pointer input out of `App.tsx`

| Field | Value |
|-------|-------|
| ID | LIB-103 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Take the frame loop, clock, camera, and pointer input out of one React effect, so each can be read, changed, and tested alone. Last item of phase 2, structural debt.

## Scope

**In** — `src/App.tsx`, about 1,810 lines, most of them in one effect.

**Out** — Any change to what is drawn, to timing, or to interaction. The page markup and the preset handling, which stay in `App.tsx`.

## Approach

All under `src/app/`:

- `productClock.ts` — the frame's one instant: wall clock, Demo playback and transport, event playback.
- `mapView.ts` — camera, cover policy, tracking selection, reference frame, pointer position.
- `scenePointerInput.ts` — wheel, drag, click-to-track, and the cursor.
- `liveDataStatus.ts` — the live-data status shown in the panel.
- `appFrame.ts` — `AppSession`, and `renderAppFrame`, which draws one frame.
- `canvasSession.ts` — backend, resize, and the animation loop for one canvas.
- `useEventPlayback.ts` — the event-playback controls.

The frame reports to React through one `AppFrameListener`, and only when a value changes, except for the product instant.

## Acceptance criteria

- `App.tsx` holds React state, configuration commits, and markup only.
- Clock, map view, and pointer input have tests that need no React and no renderer.
- Zoom, pan, tracking, hover, Reset view, and event playback behave as before.
- `./dev check` passes with every baseline unchanged.

## Completion record

**Summary** — `App.tsx` is 484 lines. Three small intended differences: a tour-jump branch that nothing could reach is gone; the session is built once instead of on every render; and a drag in progress is cleared when the canvas is released.

**Verification** — Type-check, 291 files / 2907 tests (17 new), and the production build pass. The old effect was read line by line against the new modules.

Interaction was compared with the previous commit in a fixed-time browser session: cursor scans on a 12 px grid, synthetic click-to-track sequences (Mars, Uranus, Jupiter, Sun, Saturn, Moon), Reset-view state, and event-playback steps gave the same results.

**Visual** — All 27 baselines are pixel-identical. Of the interaction captures (zoom, pan, drag leaving the scene, reset, tracking, playback), all but one are byte-identical to the previous commit. The exception, Moon position lock with wheel zoom, varies between runs of the same code at the edge of the HTML Target control. The previous commit also varies there, the map canvas is byte-identical, and the DOM and computed styles are equal.

**Not verified** — Touch input, and a live ISS or earthquake feed; the comparisons used the recorded fixtures.

**Discovered** — Two `--ref HEAD` captures at the same time share one worktree, and one of them fails. Run them one after the other.
