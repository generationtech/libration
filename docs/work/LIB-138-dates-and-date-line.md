# LIB-138 — Dates and the date line

| Field | Value |
|-------|-------|
| ID | LIB-138 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer that shows what date it is around the Earth and where it changes. Second of the three "Time" layers the owner asked for ([backlog](../FUTURE_FEATURES.md#map-layers-not-yet-built)).

## Scope

**In** — the date line; midnight by the clock, which goes around once a day; the date on each side; a tint over every other date; color and thickness. Off by default.

**Out** — solar noon and midnight (LIB-139); the date line as it was before 1995 and 2011.

## Approach

The lines are those of the time zone map from LIB-137, chosen by date instead of by clock. The date line is where clocks more than 12 hours apart meet, so it needs no data of its own. The tint joins the same lines into closed outlines. It alternates by day number: a tint over "the later date" would jump over half the Earth whenever a third date begins or ends.

## Acceptance criteria

- Wherever two dates meet there is a line, and the date on each side is right.
- The date line does not move as time passes.
- The tint meets the lines and has no seam at 180°.
- The credit is shown once.
- The frame budget holds.

## Completion record

## Completion record

- The layer `civilDates` is off by default, with names, tint, color, and thickness under Config → Layers → Time. New scenario and baseline `civil-dates`; no other baseline changed.
- Lines, text, and the credit of both layers now come from one module, `timeZoneMapItems.ts`. The `time-zones` baseline is unchanged by it.
- On the real map a test follows every outline and finds it closed, and all areas together cover the map exactly once.
- The date also changes near the South Pole, between the station on New Zealand time and zones on Argentine time. Drawn as part of the date line.
- Looked at: the scenario at 1920×1080, at 11:00 UTC with three dates, and zoomed on Kiribati and Samoa across 180°.
- Cost: about 0.3 ms a frame. Gate: type-check and build clean, 3355 tests, 32 of 32 baselines, frame budget 5 of 5.
- Not checked: the tint while time plays, and both Time layers together on screen. Tests cover their credit and when the lines are worked out again.
- The strip of a third date is often too narrow for its name when the whole world is shown.
