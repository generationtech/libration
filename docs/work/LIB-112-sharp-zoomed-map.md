# LIB-112 — A sharp map when zoomed in

| Field | Value |
|-------|-------|
| ID | LIB-112 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The map zooms to 8× on images made for 1×, and looks soft. Terrain, city lights, and the day-night shading should be sharp at every zoom.

## Scope

**In**

- Finer tiles of the default map, for every month, and of the city lights.
- Illumination worked out for the part of the world in view.
- A zoomed DEV scenario, with a screenshot baseline and a frame budget.

**Out**

- Tiles for the other map families, more than one level of tiles, and clouds.
- Zooming past 8×.

## Approach

[ADR 0043](../decisions/0043-zoomed-maps-are-sharpened-by-bundled-tiles.md). Both sources are the NASA products already in use, at a larger size.

## Acceptance criteria

- No seam between tiles, at the date line, or between tiles and the whole image.
- Every existing baseline is unchanged.
- A missing or failed tile leaves the ordinary image.
- Zooming with the wheel does not stutter more than a frame or two.

## Completion record

**Summary** — as described above. `tools/maps/prepareDetailTiles.ts` makes the tiles; [map assets](../implementation/maps.md#detail-tiles) and [illumination](../implementation/illumination.md#zoomed-views) describe how they are used.

**Verification** — type-check and build pass; 3042/3042 tests in 306 files; the 27 existing screenshot baselines match and `zoomed` was added; frame budget 5/5 (4.2/10, 7.1/10, zoomed 9.7/15, 28.6/45, 54.3/70 ms). Zooming in and out by wheel for 80 steps in headless Chromium, main-thread tasks over 90 ms: 3, the longest 128 ms. The unchanged code had none in the same run. The first version of this work had 14, the longest 346 ms.

**Visual** — before and after at 8× over the Alps and the eastern United States and 4× over the Nile; 4× over the date line; tracking the Moon; 3× beside a tracked Sun; the `zoomed` scenario, where four tiles meet at 45° N, 0° E. No seams, and no bar at the date line.

**Not verified** — a real GPU, a phone, and a 4K screen. Safari and Firefox.

**Discovered**

- Large cities read as flat patches of light at 8×. That is how brightly the lights are presented, not their resolution.
