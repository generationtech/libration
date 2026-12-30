# LIB-110 — Pinch to zoom on touch screens

| Field | Value |
|-------|-------|
| ID | LIB-110 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

On a touch screen the map could be dragged but not zoomed. Two fingers should zoom it.

## Scope

**In** — two-finger zoom and pan on the map.

**Out** — rotation, momentum, double-tap zoom, trackpad gestures, gestures over panels.

## Approach

In `src/app/scenePointerInput.ts`, a second pointer turns a drag into a pinch. The camera is always computed from where the fingers started, so pulling past a zoom limit and back does not drift. It uses the existing zoom and pan functions; no camera math is new.

## Acceptance criteria

- The point between the fingers stays between them; 1× and 8× still limit the zoom.
- A pinch never selects a target, and lifting one finger continues as a drag.
- Mouse and wheel behaviour, and every baseline, are unchanged.

## Completion record

**Summary** — as described above. A pinch ends automatic cover scaling in position mode, as the wheel does; Reset view restores it.

**Verification** — `./dev tsc`, 2985 tests, the production build, 27/27 baselines unchanged, and the frame budget 4/4.

**Visual** — `baseline` at 390×844 with emulated touch: spread, drawn together, and reset. The page itself did not zoom, and the frame after Reset was identical to the first.

**Not verified** — a real touch screen. Lifting one finger is covered by a unit test only, because the browser's touch emulation could not do it.

**Discovered** — pinching on a trackpad arrives as a wheel event with small steps, so it zooms, but slowly.
