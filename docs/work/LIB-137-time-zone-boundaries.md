# LIB-137 — Time zone boundaries

| Field | Value |
|-------|-------|
| ID | LIB-137 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer that shows where the clocks change: a line between places that keep different time, and the time each side keeps. First of the three "Time" layers the owner asked for ([backlog](../FUTURE_FEATURES.md#map-layers-not-yet-built)).

## Scope

**In**

- A map of lines made from the time zone grid already bundled, with the sea in 15° bands
- A layer with lines, labels (UTC offset, local time, or none), color, and thickness; off by default
- The clicked place's clock at sea following the date line, as the map does

**Out**

- Civil dates and the date line as such (LIB-138); solar noon and midnight (LIB-139)
- The date line as it was before Samoa (2011) and Kiribati (1995) moved it

## Approach

The grid cannot be drawn as lines in a frame, so a tool traces it once into a second bundled file, loaded only when a layer needs it. A line is drawn only where the clocks on its two sides differ at the time shown, so daylight saving and past changes count. At sea the clock is the whole hour nearest the longitude, on the side of the date line the place is on. [ADR 0052](../decisions/0052-clocks-at-sea-follow-the-date-line.md).

The layer resolves offsets, lines, and text; the render plan only places them. The file reaches layers through `TimeContext`, as prepared live data does.

## Acceptance criteria

- With the layer on, every border between places with different clocks is drawn, and none between places with the same.
- The clicked place and the map give the same offset everywhere.
- Nothing is loaded or drawn while the layer is off.
- OpenStreetMap is credited on the map while the layer is drawn.
- The frame budget holds.

## Completion record

- The layer `timeZones` is off by default, with labels, color, and thickness under Config → Layers → Time. New scenario and baseline `time-zones`; no other baseline changed.
- The lines are traced from the bundled grid into `time-zone-map.bin` (102 KB), loaded when the layer is first on.
- `createTimeContext` copied only the fields it knew and dropped the map without a word. It now passes on every optional field.
- With labels off, disputed places kept a lone " / ". Found by a test and fixed.
- Looked at: the scenario at 1920×1080 and 3840×2160, zoomed on Africa and Europe, panned across 180°, and the settings topic. The settings panel covers the credit while it is open.
- Cost: about 3 ms a frame (median 1.5 ms to plan, 1.5 ms to draw).
- Gate: type-check and build clean, 3333 tests, 31 of 31 baselines. The frame budget was missed in two scenarios right after the parallel run, then passed 5 of 5 twice; the previous commit gives the same times.
- Not checked: local time labels on screen, though tests cover their text.
