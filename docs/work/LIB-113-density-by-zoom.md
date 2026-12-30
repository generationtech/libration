# LIB-113 — A finer grid and more labels when zoomed in

| Field | Value |
|-------|-------|
| ID | LIB-113 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

What the map shows was chosen for the whole world. At 6× only two or three grid lines are in view, and small earthquakes stay unnamed however much room there is.

## Scope

**In**

- Grid lines and earthquake labels that depend on the zoom.
- The bar once seen at the date line while tracking the Moon.

**Out**

- City pins: they are the set the user chose.
- Place names that appear when zoomed in. They need a new dataset.

## Approach

- The grid plan splits its step: 30°, then 10° from 3×, then 5° from 6×. Each grid contains the one before it, so zooming adds lines and moves none.
- The earthquake layer gives each marker the zoom from which it is labelled. The label minimum the user chose holds for the whole map; each doubling of the zoom goes half a magnitude lower. With labels off there are none at any zoom.

## Acceptance criteria

- The whole-world view is unchanged.
- Pointing at an earthquake that is already labelled does not label it twice.
- No bar at the date line.

## Completion record

**Summary** — `equirectGridOverlayPlan.ts`, `earthquakeLabelFromZoom`, and `persistentEarthquakeLabel`, which the plan and the hover code share. The tooltip of the label minimum setting mentions zooming.

**Verification** — type-check and build pass; 3044/3044 tests in 306 files; 28/28 screenshot baselines, of which only `zoomed` was updated, for the finer grid; frame budget 5/5 (4.1/10, 7.2/10, 9.9/15, 28.4/45, 54.7/70 ms).

**Visual** — the grid at 6× over Europe; an M3.2 in Chile named at 4×. Tracking the Moon at 1×, at 2× in two views, and at 4× in four: no bar at the date line. It was probably the pale wedge in the source image, removed by LIB-108; the old build was not checked to confirm it.

**Not verified** — a busy day of live earthquakes. Labels are not moved apart when events are close together, as before.
