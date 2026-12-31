# ADR 0055 — Rain and snow come from one archive, now and in the past

Status: accepted (2026-12-30).

## Context

NASA's half-hourly images of rain and snow (IMERG, through GIBS) appear five to eight hours after the time they show, and reach back to 1998. The other sources have a live feed for the present and an archive for other times ([ADR 0045](0045-archives-followed-by-product-time.md)). NASA's colors are made for a white page: heavy rain is nearly black, which vanishes on a night map. [ADR 0054](0054-aurora-is-light-over-the-shaded-map.md) suggested its grid of numbers for rain.

## Decision

- The archive serves the present too. The source has no live feed and nothing in the snapshot store. Near now, NASA is asked for its newest time first, and that image stands in for up to 12 hours.
- The status always names the image's time, and says how many hours it is behind the time shown.
- Each of NASA's 220 colors stands for one rate and for rain or snow. They are read back into rates and painted in this map's own colors: the heavier, the lighter and the more solid.
- It is kept as a picture, not as a grid of numbers. The rates are measured every 0.1°, far finer than that grid, and nothing about the picture depends on where the Sun is.
- Image work runs in a worker. The page's side keeps the last few images, so that checking for a newer one costs a small request only.

## Consequences

- Rain and snow are up to eight hours behind live clouds. They are not moved to match.
- If NASA changes its colors, unknown ones are left out and the layer thins or empties. The table has to be renewed then.
- Another source that is late but complete can be served the same way, by adding it to `ALWAYS_FROM_ARCHIVE`.
