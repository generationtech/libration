# ADR 0070 — Lightning is read from two services that each see part of the world

Status: accepted (2027-01-02, [LIB-169](../work/LIB-169-lightning.md)).

## Context

No open source was found that gives lightning for the whole world. Networks of volunteers and companies have it, under terms of their own that are not open. Two public services answer a browser directly. EUMETSAT draws the flashes that its satellite over Africa sees, every 5 minutes, and keeps them since 30 May 2025. NOAA draws the density of strokes that receivers on the ground hear, every 15 minutes, and keeps some six hours. Both give pictures in which a color stands for an amount, on scales that differ. Single flashes with a time and place exist only in large files in formats that need a reader of their own.

## Decision

- The layer reads **pictures back into places**. A worker takes each colored pixel, turns its color into a strength from 0 to 1 on the scale of its service, and keeps the strongest within a quarter of a degree.
- It shows the lightning of half an hour, and **older lightning is fainter**. The age counts from the newest picture of the same service, not from the time shown. Each service is late by its own amount, and the layer would otherwise never show fresh lightning in the present.
- Each service keeps its own time, and the status names both, as [ADR 0023](0023-observational-composites-heterogeneous-observation-times.md) asks. Nothing waits for the slower one.
- On the map one bolt stands for a cell of a grid that is fixed to the Earth and gets finer with the scale: the newest lightning in it, and of that the strongest.
- Bolts do not flash or flicker. The sources do not tell when within five or fifteen minutes a flash was, so a flicker would be made up, and a display on a wall should be calm.
- Where no service looks, the settings say so in words. The map does not mark those areas.
- The present is read through the archive, as [ADR 0055](0055-rain-and-snow-from-one-archive.md) does for rain. When time runs fast, fewer moments are read: one for each hour at 10 min/s, and one for each four hours at 1 h/s. Faster than that nothing is shown.

## Consequences

- The app asks one more host, `nowcoast.noaa.gov`. NOAA states no limits on use and calls the product fit for public distribution.
- At past times only the half of the world that the satellite sees has lightning.
- Strengths of the two halves cannot be compared with each other.
- A change of the colors in either service would change the strengths without an error. The places would stay right.
- NOAA's geostationary satellites have single flashes over the Americas in the past too, in files that need a reader. That would fill the past there, and is left for later.
