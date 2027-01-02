# LIB-166 — Wind and the jet stream

| Field | Value |
|-------|-------|
| ID | LIB-166 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

## Objective

Show how the air moves, near the ground and at the height of airliners, over the whole world, at the time shown: now, in the past, and some days ahead. The movement should be seen, not read from symbols.

## Scope

**In**

- Wind ten meters above the ground: streaks that run with it, longer and in another color where it is stronger. Speed, direction, and gusts on a click.
- The jet stream: the same for the fast winds at 250 hPa, some 10 km up, and nothing where the air there is slower than 110 km/h (30 m/s).
- Settings for both: how dense, moving or still, how solid, and a key.
- Times as for temperature and pressure: 1940 to nine days ahead. Gusts from November 2024, when the forecasts began to have them.

**Out**

- Waves and sea currents, wind at other heights, wind at cities and pins.

## Approach

[ADR 0067](../decisions/0067-wind-as-streaks-that-stay-in-place.md). The worker of LIB-165 reads two fields for each time, eastward and northward. The jet stream of the past is in files of 118 MB that hold all heights; only the blocks of one height are read from them. Each streak belongs to a fixed place, so that wind that changes bends and stretches the streaks instead of replacing them.

## Acceptance criteria

- Both layers are off by default, and each has its settings and a status line that says what is shown.
- Speed and direction at several places match the decoded source values, for forecasts and ERA5.
- A still picture shows which way the wind goes.
- The frame budget holds with Wind on, and motion stops for whoever asks their system for less of it.
- The gate passes, with a scenario and a baseline for each layer.

## Completion record

**Built.** The layers Wind and Jet stream, off by default, from 1940 to nine days ahead: arrows that run along the wind, with settings, a key, a status line, and speed, direction, and gusts on a click. Why it is so: [ADR 0067](../decisions/0067-wind-as-streaks-that-stay-in-place.md).

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,245 tests in 478 files pass; build passes; 63 of 63 baselines match, two of them new (`wind`, `jet-stream`); frame budget 7 of 7, with a new check for Wind: 11.1 ms of 18.
- Readers against independent ones, 8 places each: eastward and northward wind and gusts at 10 m, and both winds at 250 hPa, of a forecast, and the four fields of ERA5 for 1 February 1953, all within 0.005 m/s, which is the rounding.
- Live, the forecasts: now, Wind 8 requests and 3.7 MB with gusts, Jet stream 6 and 2.3 MB, both from the run of 18 UTC; 9 January 2027, both 5.8 MB.
- Live, ERA5: 1 June 2023, Wind 6.7 MB, no gusts on the card; 1 February 1953, the North Sea flood storm with strong wind from the north, both layers 13.9 MB. 31 December 1939 asks for nothing and says "known from 1940 on".
- Playback of June 2025 in the container, which draws without a graphics card. 1 h/s with Wind: never behind the time shown, frames of 100 ms (median). 1 day/s with both: mostly within 25 hours, frames of 117 ms, one of 1.2 s. 1 day/s in October 1987 with Jet stream from ERA5: 16 to 73 hours behind, frames of 83 ms.
- The first two again after gusts were left out of fast playback, while other work kept the computer busy: no request for gusts; 1 h/s still never behind, 1 day/s 20 to 65 hours behind, frames of 183 and 233 ms. Air pressure, which did not change, was slower by the same factor then.
- Movement seen in successive pictures. Looked at: both scenarios, each also zoomed in, the live maps, the settings, and the cards. A lone arrow over the South Atlantic against the direction of all others was checked in the source: it is right.

**Changed on the way**

- One path for all arrows took the canvas 375 ms a frame. They now go in paths of at most 24, and the dark edge is a wider arrow beneath instead of a stroke: 11 ms of work a frame.
- Gusts are read only while a map stands for an hour or less.

**Not verified**

- The layers on the wall display, and their playback with a graphics card.
- The arrows against a published weather map.

**Known limits**

- Arrows are faint over the white of Antarctica. They cross the names of cities, which are drawn above them.
- Before March 2024 one time costs some 7 MB for each of the two layers.

**Left for later:** wind at other heights, and at cities and pins ([`LAYERS.md`](../LAYERS.md)).

