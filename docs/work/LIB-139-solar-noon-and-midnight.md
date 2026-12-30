# LIB-139 — Solar noon and midnight

| Field | Value |
|-------|-------|
| ID | LIB-139 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer that shows where it is noon and midnight by the Sun. Last of the three "Time" layers the owner asked for ([backlog](../FUTURE_FEATURES.md#map-layers-not-yet-built)).

## Scope

**In** — a line at the meridian of the Sun and one opposite, with names, color, and thickness. Off by default.

**Out** — sunrise and sunset lines: the edge of the shading shows them. Noon by the clock.

## Approach

The noon meridian is that of the subsolar point, so it runs through the Sun marker and agrees with the solar time of a clicked place. The lines are drawn like those of the other Time layers.

## Acceptance criteria

- Noon runs through the Sun marker; midnight is 180° away.
- With all three Time layers on, their lines and text can be told apart.
- The frame budget holds.

## Completion record

## Completion record

- The layer `solarMeridians` is off by default, with names, color, and thickness under Config → Layers → Time.
- New scenario and baseline `solar-noon-midnight`, with all three Time layers on; no other baseline changed. `timeZoneMapItems.ts` now also draws strokes that do not come from the map.
- Looked at: the scenario at 1920×1080, with the settings closed and with the Time topic open. Noon runs through the Sun marker, no text covers another, and there is one credit.
- Gate: type-check and build clean, 3361 tests, 33 of 33 baselines, frame budget 5 of 5. Frame work with all three layers on: 5.8 ms median, paused.
- Measured outside the browser: working out the clocks again takes about 1.5 ms for time zones and 1.8 ms for dates, each quarter hour of map time. The first time for dates took 44 ms.
- Not checked: the three layers on screen while time plays, at 4K, or while following the Sun.
