# ADR 0062 — Fires are thinned by strength on a grid fixed to the Earth

Status: accepted (2027-01-01, [LIB-160](../work/LIB-160-wildfires.md)). Follows [ADR 0055](0055-rain-and-snow-from-one-archive.md): one archive serves now and the past.

## Context

NASA's satellites report 30,000 to 114,000 places with heat a day. Drawn one by one they cover Africa and Brazil in red, and a great fire looks like a hundred small ones on farms. NASA's own picture of them has that fault, and it cannot be thinned after the fact. The same service gives the sightings themselves as vector tiles, each with its place, minute, and power in megawatts.

## Decision

- **Sightings, not a picture.** Two tiles a day hold the world. A worker decodes them.
- **One fire is the heat within an eighth of a degree** (up to 14 km), as strong as all that one pass saw there. Passes are not added up, since each sees the same fire again. So a fire has the same strength at every scale.
- **A map shows the strongest fire in each cell of a grid** that gets finer as the map grows, with cells at least 8 pixels wide. The weakest are left out while cells are large. The grid is fixed to the Earth, so nothing flickers or jumps while the map moves.
- **Size says strength.** A disc grows with the power; strong fires have a bright middle, the strongest a glow. Nothing stands for a count.
- **The last 24 hours before the time shown**, since a satellite sees each place about twice a day.
- **The best satellite that has the day**: NOAA-20, NOAA-21, Suomi NPP, then MODIS, which reaches back to July 2002. NASA's list of days is asked first: its answer for a missing day cannot be read by a browser, which would take it for a broken connection.
- **Small files when time runs fast.** From 1 to 6 hours a second only MODIS is read, a fifth of the size. Faster than that, nothing.

## Consequences

- Fires in the past come from different satellites. MODIS sees about a quarter as many as the others, so numbers of fires must not be compared across years, and the layer never states one.
- Files of recent months do not tell fires from volcanoes, gas flares, and factories. The card says "Fire or other heat", and the status says what else counts.
- In the present the layer reads about 55 MB in a day that it is left on, since each hour it reads the day's file again.
- One fire on the border of two cells of an eighth of a degree counts as two.
- Anything that wants one named wildfire with its area needs another source.
