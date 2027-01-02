# LIB-167 — Waves and sea currents

| Field | Value |
|-------|-------|
| ID | LIB-167 |
| Status | active |
| Created | 2027-01-02 |
| Completed | |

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

The forecasts of LIB-165 hold both: waves in files of their own, currents beside the wind. Past waves are in ERA5. Past currents come from ARCO-OCEAN, a day to a file, made of the GLORYS12 reanalysis (CC BY 4.0). The arrows are those of LIB-166, made to serve anything that flows. Fields of the sea have no numbers over land, which the readers must now allow.

## Acceptance criteria

- Both layers are off by default, and each has its settings and a status line that says what is shown, also for the months of 2024 that no source covers.
- Height, direction, period, speed, and flow at several places match the decoded source values, for forecasts and for the past.
- No arrow crosses land, and land and ice have no color.
- The frame budget holds with either layer on.
- The gate passes, with a scenario and a baseline for each layer.
