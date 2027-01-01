# LIB-160 — Wildfires

| Field | Value |
|-------|-------|
| ID | LIB-160 |
| Status | complete |
| Created | 2027-01-01 |
| Completed | 2027-01-01 |

## Objective

The owner chose Wildfires from the list of live layers: NASA's daily fire data, which is so dense that it needs thinning. The map should show where the world burns and which fires are great ones.

## Scope

**In**

- Fires that satellites saw in the 24 hours before the time shown, now and back to July 2002, off by default.
- Thinning by strength, finer as the map grows.
- Color, an option for strong fires only, a card for a clicked fire, a status line, the credit, a scenario.

**Out**

- Names and areas of single wildfires, smoke, and fire danger.
- EONET's wildfires: mostly North American, mixed with planned burns.
- A separation of fires from gas flares where NASA's files do not make it.

## Approach

[ADR 0062](../decisions/0062-fires-thinned-by-strength-on-a-fixed-grid.md). The source is an archive like those of volcanoes and storms ([ADR 0055](../decisions/0055-rain-and-snow-from-one-archive.md)) that also serves the present. It decodes vector tiles in a worker; `src/core/wildfires.ts` makes fires of sightings and chooses those to show; the plan draws them as few paths and keeps the picture.

## Acceptance criteria

- On the whole world, the great fires of a day stand out from farm burning, and single fires can be told apart.
- Closer, more fires appear, and none changes its strength.
- A day without NOAA-20 falls back to another satellite, and 2005 shows fires.
- Playback works up to 6 h/s; faster, the status says why there are none.
- Nothing is requested while the layer is off.
- The gate passes.

## Completion record

Built as planned. The first version added up all heat within a cell of the display grid, so that on the whole world every cell of Africa looked like a great fire. Making fires first, at a fixed size, and then choosing among them solved it, and gives a fire the same strength at every scale.

**Checked**

- On the final code: type-check, 3,914 tests, production build, 50 baselines (49 unchanged, `wildfires` new), frame budget 6 of 6. Run as the parts of the gate side by side, the frame budget alone.
- `./dev perf wildfires`: 3.7 ms of work a frame, as without fires.
- Looked at, from the recorded day: the whole world, Brazil close up, the card of a clicked fire, the settings, and Strong fires only.
- Live, in headless Chromium: now (NOAA-20, 2.7 MB); 28 August 2005 (MODIS); 22 March 2024, which NOAA-20 lacks (Suomi NPP); 2001 (none, and the status says why); playing at 1 h/s, 6 h/s, and 1 day/s (none, and the status says why). No page errors. After the fires were moved under names and pins, 6 h/s was run live again, a live fire in Brazil was clicked (5,300 MW), and the layer was turned off while time ran at 6 h/s: 15 requests in 8 seconds before, none in the 10 seconds after.

**Not verified**

- Frame time of playback on a real graphics card. Without one, a frame at 6 h/s took 83 ms in the median, against 67 ms at 1 day/s, where there are no fires.
- An hourly refresh over a whole day, and the 55 MB a day, which is worked out from file sizes.

**Discovered, not done**

- Recent files do not mark volcanoes, gas flares, and factories, so those in the Persian Gulf and Siberia show as small fires. A list of places that are hot all year, made from a year of older data, could remove them.
