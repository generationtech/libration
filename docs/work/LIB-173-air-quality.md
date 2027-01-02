# LIB-173 — Air quality

| Field | Value |
|-------|-------|
| ID | LIB-173 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

## Objective

Show how clean or dirty the air is at cities and at the user's own pins, as a number in the color of its class, with what makes it so. It is next in the [suggested order](../LAYERS.md#suggested-order) of map layers.

## Scope

**In**

- One layer, Air quality, off by default: about 200 cities all over the world, and every pin that is on.
- The index of the United States or that of Europe.
- Only where the air is bad, and the reason beside the number, both off by default.
- The time shown: back to August 2022 for the world and to 2013 for Europe, and about four days ahead.
- On a click, the index, its class in words, and the pollutant that is worst.

**Out**

- A picture of the whole world, smoke and dust, and sulfur from volcanoes, which are rows of their own in [`LAYERS.md`](../LAYERS.md).
- An alert for bad air at the user's places.

## Approach

Open-Meteo gives both indices, for every pollutant, for any places in one request ([ADR 0073](../decisions/0073-air-quality-from-open-meteo.md)). A place counts as one call, for up to two weeks. So a slot is two weeks, in the three-hour steps of the world model, and all parts of both indices are asked at once: another scale needs no new request.

Cities and pins each have an archive of their own, so that a new pin does not ask for all cities again. The cities come from the bundled list at run time, the most important first, each well away from those before it. Pins are rounded to a tenth of a degree before they are sent, which is as fine as the models are.

The mark is a small label at the left of the place, since names stand at the right. It always holds the number, so that color is never the only sign.

## Acceptance criteria

- Off by default; nothing is asked of Open-Meteo until the layer is on.
- The number, its color, and the reason fit the time shown, at past times and ahead.
- Changing the scale asks nothing.
- A day on a wall stays well below the free limit of 10,000 calls.
- The panel says that the values are computed, not measured, that the pins are sent to Open-Meteo, and gives the credit that the licence asks for.

## Completion record

**Built.** The layer Air quality, off by default, with its settings, color key, status, and credit under Layers → Weather, and a line on the card of a clicked place.

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,486 tests in 515 files pass; build passes; 73 of 73 baselines match, one of them new (`air-quality`); frame budget 8 of 8.
- Live, in the container. Now: 1.8 s after switching on, three requests, about 120 kB, 209 places. 20 July 2018: 1.4 s, 40 places, in Europe and around it. 11 August 2026 at 1 h/s, and 5 January 2027: shown. May 2012: the status says why there is none, and nothing is asked for.
- A request that was refused is told in the status and asked again after about half a minute, and the pins then have their numbers. The other index asks nothing. A new pin asks for the pins alone. Before the layer is on, nothing is asked.
- Looked at: the scenario on the whole world, live maps of four times, Europe zoomed in with reasons, the settings, and the card of a click.

**Changed on the way**

- A click on a number did not read it, since the reach was counted from the dot. It now counts from the shape that is drawn.
- Dust over Riyadh gave 1,381 on an index that ends at 500. Such numbers are written as 500+.

**Not verified**

- The layer on the wall display, and a whole day of its requests; the some 900 calls a day are computed from the terms and the number of places.
- The numbers against measuring stations.

**Known limits**

- Three fresh pages within a minute pass the free limit of 600 calls a minute.
- The values are those of a model for an area, not of a street.
- On the whole world, cities near a name or near a greater city have no number until one zooms in.

**Left for later:** an alert for bad air at a place, and each pollutant by itself ([`LAYERS.md`](../LAYERS.md)).
