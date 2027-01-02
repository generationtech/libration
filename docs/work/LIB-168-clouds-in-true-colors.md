# LIB-168 — Clouds in true colors

| Field | Value |
|-------|-------|
| ID | LIB-168 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

## Objective

Show the Earth as it looks from space at the time shown: land, sea, and clouds in true colors by day, and the clouds of the night above its dark side, now and in the past.

## Scope

**In**

- One picture of the whole world, joined from five weather satellites, a new one every 10 minutes.
- Near the poles, which those satellites do not see, and for times more than three months back, pictures of a whole day, back to February 2000.
- How solid it is, a status line that says when the pictures were taken, and credits.

**Out**

- Changing the infrared Clouds layer, which stays as it is and reads over any map.
- Lights of cities as the satellites see them; the app draws its own.
- Heights of cloud tops, a loop of the last hours, and a fade from one picture to the next.

## Approach

[ADR 0069](../decisions/0069-clouds-in-true-colors-as-a-day-and-a-night-picture.md). A worker reads the pictures, brings their colors closer together, and joins them. What it makes is two pictures: that of the day lies under the shading of the night, that of the night above it. At past times the archive of any other layer does the rest.

## Acceptance criteria

- Off by default, with a setting and a status line that names the times of the pictures.
- Joints between satellites do not draw the eye at ordinary scale, and nothing black shows where a satellite has no data.
- Clouds of the night are visible under the shading of the night, and the lights of cities through them.
- Playback goes on without a blank picture, and asks for nothing where the layer is not shown.
- The gate passes, with a scenario and a baseline.

## Completion record

**Built.** The layer Clouds in true colors, off by default, with its opacity and status under Layers → Weather. Why it is so: [ADR 0069](../decisions/0069-clouds-in-true-colors-as-a-day-and-a-night-picture.md).

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,318 tests in 486 files pass; build passes; 66 of 66 baselines match, one of them new (`true-color-clouds`); frame budget 8 of 8.
- Live, in the container without a graphics card. Now: the first picture 12.9 s after switching on, 6.5 MB, "Clouds from 04:20 to 05:00 UTC. Near the poles, those of December 31, 2026." A time of the day before: a first picture after 5.5 s, then a finer one, 7.1 MB together. 20 November 2026: 19 s, 5.6 MB, as one service was slow.
- Live, whole days: 2 September 2015 after 4.2 s, 2.9 MB; 25 February 2000 after 2.4 s, 1.8 MB, with large gaps that are in the source. 31 December 1999: the status names the first day, and nothing is asked for.
- Playback: 10 min/s with a new picture every 5 to 7 s, 7.6 MB, frames of 117 ms (median); 1 h/s with the pictures of whole days, 1.2 MB, frames of 100 ms; 1 day/s is not shown, and asks for nothing. No request failed, and no picture was blank in between.
- Looked at: the scenario, the live maps of each of these times, the joints up close, and the settings.

**Changed on the way**

- Over the Indian Ocean no satellite gives true colors. They are made from a picture that shows plants in green and ice in cyan, by numbers found where that satellite and its neighbor look at the same place. The joint was moved to 47° E, where the two differ least.
- A time in the past first waited for the full picture. A quick one at half the size comes first now.

**Not verified**

- The layer on the wall display, and its playback with a graphics card.

**Known limits**

- Where the sun is mirrored in the sea the picture is gray, and pictures of whole days have stripes between the passes of a satellite. Both are in the sources.
- Near a pole in its winter there is no daylight and no satellite above the equator, so there is no picture.
- East Asia and Australia are in true colors only for the last four and a half days. Before that they are gray, from red light alone.
- The picture is half an hour behind at best, and each part has its own time.

**Left for later:** a loop of the last hours, and the height of cloud tops ([`LAYERS.md`](../LAYERS.md)).
