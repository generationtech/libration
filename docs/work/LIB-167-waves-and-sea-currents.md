# LIB-167 — Waves and sea currents

| Field | Value |
|-------|-------|
| ID | LIB-167 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

## Objective

Show the sea in motion at the time shown: how high the waves are and where they run, and how the water itself flows from day to day, now, in the past, and some days ahead.

## Scope

**In**

- Waves: the sea in colors by the height of its waves, with arrows that run the way they go. Height, direction, and the time between two of them on a click. 1940 to nine days ahead.
- Sea currents: arrows that run with the water at the surface, colored by its speed, fine enough for the Gulf Stream and its eddies. Speed and direction on a click. Each day from 1993 to 2023, and the forecasts from November 2024 to nine days ahead.
- Settings for both in the Sea topic: how dense, moving or still, how solid, a key, and a status line.

**Out**

- Swell apart from the waves of the local wind, tides, currents below the surface, and waves at ports.
- Joining this layer with Ocean currents, which shows the usual flow of a whole year by name.

## Approach

[ADR 0068](../decisions/0068-the-sea-in-motion-with-the-arrows-of-the-wind.md). The forecasts of LIB-165 hold both: waves in files of their own, currents beside the wind. Past waves are in ERA5. Past currents come from ARCO-OCEAN, a day to a file, made of the GLORYS12 reanalysis (CC BY 4.0). The arrows are those of LIB-166, made to serve anything that flows. Fields of the sea have no numbers over land, which the readers must now allow.

## Acceptance criteria

- Both layers are off by default, and each has its settings and a status line that says what is shown, also for the months of 2024 that no source covers.
- Height, direction, period, speed, and flow at several places match the decoded source values, for forecasts and for the past.
- No arrow crosses land, and land and ice have no color.
- The frame budget holds with either layer on.
- The gate passes, with a scenario and a baseline for each layer.

## Completion record

**Built.** The layers Waves and Daily sea currents, off by default, with settings, keys, and status lines under Layers → Sea, and a line for each on the card of a click. Why it is so: [ADR 0068](../decisions/0068-the-sea-in-motion-with-the-arrows-of-the-wind.md).

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,281 tests in 481 files pass; build passes; 65 of 65 baselines match, two of them new (`waves`, `sea-currents`); frame budget 8 of 8, with a new check for Daily sea currents: 14.7 ms of 20.
- Readers against independent ones, on 16 real files, 400 places each: forecasts of 2024, 2025, and 2027, ERA5, and ARCO-OCEAN. Values and gaps agree.
- Live, now: both layers 3.8 MB, from the run of 18 UTC. In the Gulf Stream at 38.1° N, 63.8° W the card said waves of 3.8 m from the northeast, 8 s apart, and a current of 2.9 km/h toward the north. 9 January 2027: 3.9 MB.
- Live, the past: 29 August 2005, both 10.2 MB, with the waves of hurricane Katrina off Louisiana; 1 February 1953, waves of 5.9 m off Norway, 5.1 MB, and currents "known from 1993 on" without a request. 1 June 2024: waves only, and the status of the currents names the gap. 31 December 1939 asks for nothing.
- Switched on and off again, then the time changed: no request after that.
- Playback in the container, which draws without a graphics card. 1 h/s with currents of June 2015: never behind, frames of 117 ms (median). 1 day/s with both, June 2025: waves 21 to 65 hours behind the time shown, currents 0 to 54, frames of 133 ms; 142 MB in under half a minute.
- Looked at: both scenarios, each also zoomed in on coasts, the live maps, and the settings. No arrow reaches inland, and land and ice have no color.

**Changed on the way**

- A path was first kept off land only where the field was exactly 0 between grid points, and arrows reached a step inland. The nearest grid point decides now.
- Reading a number from a field takes half the time it took, which also helps Wind: its paths for a new field take 28 ms instead of 55.

**Not verified**

- The layers on the wall display, and their playback with a graphics card.
- Heights and currents against buoys or a published map.

**Known limits**

- No currents from 1 January to 12 November 2024. Before 2024 they are means of a day.
- At 1 day/s the waves are up to three days late, and both layers together load some 140 MB in half a minute.
- Arrows are hard to see on the night side.

**Left for later:** swell apart from the waves of the local wind ([`LAYERS.md`](../LAYERS.md)).
