# LIB-119 — Click to inspect

| Field | Value |
|-------|-------|
| ID | LIB-119 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Click anywhere on the map to read its latitude, longitude, and time. Left over from phase 4.

## Scope

**In** — a mark and a small card on the clicked place, that follow the map as it moves.

**Out** — clock time at the place. It needs time zone boundaries, which the repository does not have. The public-domain Natural Earth set dates from 2012 and gives no zone name for 33 of its 120 areas. The better sets derive from OpenStreetMap, under the ODbL, whose terms need the owner's word. The card gives solar time instead.

## Acceptance criteria

- The card names the clicked place in any view: zoomed, panned, tracking, and across the date line.
- The mark stays on its place while the map moves, and is hidden while the place is out of view.
- A click on a trackable object still tracks it. A drag or pinch reads nothing.
- The close button and Escape remove it.

## Approach

`MapView` keeps the clicked place, and `src/core/mapPoint.ts` finds, places, and describes it. The mark and card are page elements over the canvas, not part of the scene, like the other controls. [`camera-and-tracking.md`](../implementation/camera-and-tracking.md#reading-a-place) says how it works.

## Completion record

**Summary.** A click on open map marks the place and shows its latitude, longitude, and solar time.

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3114 of 3114, baselines 28 of 28 unchanged, `./dev perf --check` 5 of 5 within budget.

**Visual.** `baseline` at 1920×1080, 3840×2160, and 390×844. The mark stayed on the clicked pixel through a zoom about it, moved exactly with a drag, and stayed on the Gulf coast when the target changed to the Moon, on the other side of the date line. Escape and the button each removed it.

**Not verified.** Touch was not tried, on a device or emulated. The solar time was checked against the Sun marker's position, not against a published table.

**Discovered, not done.** Clock time at the clicked place, as described under Scope.
