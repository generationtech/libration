# LIB-141 — Climate bands

| Field | Value |
|-------|-------|
| ID | LIB-141 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer of the tropical, temperate, and polar bands. Second of the four "Earth" layers the owner asked for.

## Scope

**In** — the equator, tropics, and polar circles as lines with names and latitudes, a tint over the tropical and polar bands, and names of the bands. Colors, thickness, names, and tint can be set. Off by default.

**Out** — climates by weather: the Köppen base map shows those. The settings say so.

## Approach

The bands follow from the tilt of Earth's axis at the time shown, with the same formula as the Sun marker, so the Sun turns exactly on the tropics. No data is needed.

## Acceptance criteria

- At a solstice the Sun marker is on a tropic.
- No name covers another or the clock, and names can be seen with the settings open.
- The tint is light enough to read the map through, by day and night.

## Completion record

- The layer `climateBands` is off by default, with two colors, thickness, tint, and names under Config → Layers → Earth.
- `subsolarPoint.ts` now gives the tilt it uses, so the tropics and the Sun marker cannot disagree.
- New scenario and baseline `climate-bands`. The 34 others are unchanged.
- Looked at: the June solstice at 1920×1080, whole and zoomed in, and with the settings open. Names first stood at the right edge, where the settings covered them; they are now at a fifth of the width.
- Gate: type-check and build clean, 3380 tests, 35 of 35 baselines, frame budget 5 of 5.
- "Arctic Circle" is harder to read where it lies on snow.
- Not checked: at 4K, and with the map following an object.
