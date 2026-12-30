# LIB-122 — The lunar horizon and moonlit night

| Field | Value |
|-------|-------|
| ID | LIB-122 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show on the map where the Moon is up, where it is rising and setting, and where it stands in a dark sky. Second item of phase 7 of the [plan](../ROADMAP.md#planned-phases).

## Scope

**In**

- A line where the Moon is on the horizon, with its moonrise and moonset halves named.
- A tint where the Moon is up and the sky is dark enough for the map's moonlight.
- A switch, color, thickness, and a switch for the tint. Off by default: it explains, and the ambient map should not have to carry it.

**Out**

- Any change to the illumination raster.
- Contours of moonlight strength or Moon altitude.
- The eclipse overlays. A current-instant Moon-up area was removed from them on purpose (LIB-046), and stays out.

## Approach

A scene layer, `lunarHorizon`, drawn above the clouds and below eclipses, places, and markers. `src/core/lunarHorizon.ts` treats both conditions as caps of a sphere, so the tinted area is convex and its edge is at most one arc of each circle. Sampling by bearing keeps the line exact at any declination, including near zero, where solving for latitude by longitude fails.

The tint starts at the solar altitude where the raster lets moonlight begin, read from the same constant, so the two cannot drift apart.

## Acceptance criteria

- The tinted area holds exactly the places with the Moon up and the Sun below that altitude, through a month.
- No seam or stray line at the map's edge, when a pole is inside the area, or while tracking the Moon.
- With the layer off, no baseline changes.

## Completion record

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3153 of 3153, `./dev baselines check` 29 of 29, `./dev perf --check` 5 of 5 within budget. The new scenario's baseline was added; none of the other 28 changed. The tinted area was checked point by point against both conditions across a month. The geometry takes 0.17 ms a frame.

**Visual.** `lunar-horizon` at 1280×720 and 390×844, tracking the Moon by position, and zoomed over the Caribbean; `lunar-eclipse-forecast-total` three days before full Moon with the layer switched on in Config, also zoomed on the north. A first version cut a name off at the right edge and set names on the equator's grid line; both were fixed.

**Not verified.** The perf budget has no scene with this layer on. The settings under Astronomy paths were tested, not looked at. New Moon, and full Moon itself, were not looked at.
