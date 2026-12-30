# LIB-145 — Pins from the map

| Field | Value |
|-------|-------|
| ID | LIB-145 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Own pins without typing coordinates. Custom pins exist, but only by latitude and longitude in Config → Pins.

## Scope

**In** — the card of a clicked place says which city is near, and has an Add pin button; the pin takes the name of a city it is at, or else its position.

**Out** — dragging pins, icons and colors of single pins, searching for a place by name.

## Approach

The nearest place comes from the bundled cities of [LIB-144](LIB-144-city-labels.md), loaded with the first click. The pin is an ordinary `pins.custom` record, so the Pins tab edits it and undo takes it back. Adding one also shows the city pins layer, or it would seem that nothing happened.

## Acceptance criteria

- Clicking near a city names it, with its distance when the place is not in it.
- Add pin puts a pin there that survives a reload and can be renamed or deleted in Config → Pins.
- Every baseline is unchanged.

## Completion record

- The card says "Paris", or "91 km west of Sassari", or no city beyond 500 km.
- Add pin at a reference city shows that city's own pin, so the two are not doubled; anywhere else it adds a custom pin.
- Checks: type-check and build pass, 3445 tests, 38/38 baselines unchanged, frame budget 5/5.
- Looked at: the card at a city and out at sea, and the map after Add pin. A reload is covered by a test of the saved config, not tried in the app.
