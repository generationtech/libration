# LIB-163 — The sea in color

| Field | Value |
|-------|-------|
| ID | LIB-163 |
| Status | complete |
| Created | 2027-01-01 |

## Objective

The sea is the largest part of the map and shows nothing of its own but the yearly mean of its currents. The owner asked for the sea in color: how warm it is, where it is warmer or colder than usual, and where it is ice.

## Scope

**In**

- Three layers, off by default, for now and for past times.
- A color key for each, and which day is shown.
- The values at a clicked place.

**Out**

- Waves, currents of the day, and sea level, which need the weather field kind.
- Lakes in particular. They are shown where NASA's maps have them.
- The normal temperature itself, and a forecast.

## Approach

NASA GIBS has all three as daily pictures, from the same service as the rain. The layers use the same kind of archive, and differ in the table of colors and in what a click says.

## Acceptance criteria

- Each layer shows the newest day there is, and names it.
- Past days show their own map: the El Niño of 2015 is warm along the equator.
- A time without a map shows nothing, and the settings say why.
- The pictures of other layers do not change.
- The gate passes.

## Completion record

**Built.** The layers Sea temperature, Warmer or colder sea, and Sea ice, off by default, with a topic Sea for their opacity, color keys, and the day shown. A click on the sea names the temperature, how far it is from usual, and the ice, for the layers that are on. Why it is so: [ADR 0064](../decisions/0064-the-sea-in-three-layers-of-our-own-colors.md).

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,027 tests pass; build passes; 55 of 55 baselines match, two of them new (`sea-temperature`, `sea-warmer-colder`), so no other picture changed; frame budget 6 of 6.
- Live from NASA, now: the maps of 2026-12-31 for temperature and ice, "2 days before the time shown", small ones first and then detailed, 2.3 MB for both layers. All answers 200, no errors. 30.4 °C at 1.2° S, 142.5° W.
- Live at past times: 2015-11-20 shows El Niño, with "At least 3.0 °C (5.4 °F) warmer than usual" at 1.2° S, 123.8° W; 1998-01-15 shows the temperature from the older series, and says since when the other two are known. 1975 and 2031 ask NASA for nothing and say why.
- At 1 day/s from 2023-09-01, Sea ice asked for one small map every 4 days of the time shown, about 58 KB each.
- Looked at: both scenarios, the panel with its keys, the cards, and the live maps of now, 1998, and 2015. The colors around "as usual" were made stronger after the first look.
- A frame with temperature and ice on (`sea-temperature`) takes 3.6 ms of work (median).

**Changed on the way.** The hint that two sets of colors mix came up where one of the two had no map, as in 1998. It now needs both to be shown.

**Not verified**

- The layers on the wall display. Playback with a map on was measured only in the software renderer of the test browser, where a frame came every 100 ms with Sea ice and every 67 ms without.
- The values against a second source, such as buoys.
