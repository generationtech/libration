# LIB-161 — Fuller earthquakes

| Field | Value |
|-------|-------|
| ID | LIB-161 |
| Status | complete |
| Created | 2027-01-01 |
| Completed | 2027-01-01 |

## Objective

The owner chose earthquakes as the first map layer to fill out. A day of earthquakes shows little of where the Earth moves; a week or a month does, if age and depth can be read from the map and a click says what an earthquake was like.

## Scope

**In**

- A maximum age of 7 or 30 days, in the present and at past times.
- Fading by age.
- Color by depth: shallow, intermediate, deep.
- A card for a clicked earthquake: time, depth, how many felt it, shaking, expected damage, tsunami notices, and the USGS page.

**Out**

- A list of the newest, a ring that spreads from a new one, alerts, and the great earthquakes of the past.

## Approach

The live feed stays the last day, read every 5 minutes. What is older comes from the USGS catalogue in whole UTC days, read a few times a day, and is joined to the last day behind `getPreparedPointFeatures`; the same join serves past times. Age, depth, and color stay display policy over what was read. The card is the one for a clicked place that aircraft, storms, volcanoes, and fires already share.

## Acceptance criteria

- With 30 days chosen, the map shows a month of earthquakes now and at a past time, and the newest stand out.
- Names stay few enough to read.
- Shallow and deep earthquakes can be told apart, and the settings say which color is which.
- A click on an earthquake says what it was like, and only what USGS says.
- With a maximum age of a day or less, nothing more is requested than before.
- The gate passes.

## Completion record

Built as planned. Three things came up on the way:

- A month has too many earthquakes to name. One older than a day must be one magnitude larger for its label, one older than a week two.
- A click on the great earthquake of 2011 picked one of its hundreds of aftershocks. Inside the ring of a larger earthquake a smaller one is drawn as a mere dot, and there the larger one is now meant, for the pointer as for a click. The overlap test of LIB-060 had two earthquakes one inside the ring of the other; they were moved apart, so that it still tests that the nearest wins.
- Color by depth and fading are on from the start, also for a single day.

**Checked**

- On the final code: type-check, 3,930 tests, production build, 51 baselines, and frame budget 6 of 6, run as the parts of the gate. Two parts failed once while the machine was busy and passed when run again: the cache timing test in `milkyWayEventLabel.test.ts` (LIB-149), next to the build, and the frame budget (3 of 6, in scenes without earthquakes), at a load of 18 from other programs.
- The baseline of `earthquake-presentation` changed (0.19% of its pixels), since older earthquakes are now fainter. That of `earthquakes-month` is new.
- Looked at, from the recorded month: the whole world, the card of the M7.1 off Hokkaido, the Andes close up, and the settings with their key.
- Live, in headless Chromium: now with 30 days (two requests to the catalogue, 0.5 MB with the feed); now with 24 hours (the feed only); 20 March 2011 with 30 days (6 requests, 1.3 MB), and a click on the M9.1; 21 September 1985 with 7 days. No page errors.
- `./dev perf earthquakes-month`: 19.4 ms of work a frame on average for 2,154 earthquakes, against 5.5 ms for the scenario with a day of them. Of this the layer itself takes about 8 ms; the rest is drawing some 4,000 circles in software.

**Not verified**

- Frame time on a real graphics card. Without one, a month of earthquakes at 1 day/s took 100 ms a frame in the median, a day of them 67 ms.
- The reading again every 6 hours, over a whole day.
- A live earthquake flagged for tsunami notices; only tests cover that line of the card.

**Discovered, not done**

- Nothing new. What earthquakes still lack is in [`LAYERS.md`](../LAYERS.md#live-the-ground).
