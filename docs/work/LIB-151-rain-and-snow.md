# LIB-151 — Rain and snow

| Field | Value |
|-------|-------|
| ID | LIB-151 |
| Status | complete |
| Created | 2026-12-30 |

## Objective

Show where it rains and snows, now and in the past, from NASA's half-hourly satellite images.

## Scope

**In** — a scene layer from NASA IMERG through GIBS (open data), in this map's own colors, with its opacity, a color key, and its status; the same for past times back to 1998.

**Out** — radar, forecasts, storms, wind, lightning, totals over days, and every other live layer. The owner's word covers rain and snow only.

## Approach

The newest image is five to eight hours old, so "now" is only a recent past time. One archive loader therefore serves the present and the past, and there is no live feed. NASA's colors are turned back into millimeters an hour and painted anew, in a worker.

## Acceptance criteria

- With the layer on, rain and snow are where NASA has them, told apart, and readable over day, night, sea, and snow.
- The panel names the time of the image, and says how far behind the shown time it is.
- Past times show their own image; times without one show nothing and say why.
- Nothing is fetched while the layer is off, and the same image is not fetched twice in a row.
- The layer is off by default, and the existing baselines are unchanged.
- The frame budget holds.

## Completion record

**Delivered** — the layer Rain and snow (Config → Layers → Show or hide → Live data), off by default, with its opacity, a color key, and its status under Weather. Rain runs from blue to yellow and orange, snow from violet to white. The present shows NASA's newest image, five to eight hours old, and the panel says so; past times back to 1998 show their own. One archive serves both ([ADR 0055](../decisions/0055-rain-and-snow-from-one-archive.md)). The worker code of the past clouds is now shared.

**Verified** — `./dev` gate: type-check, 3535 tests, build, 44 baselines (`precipitation` is new, the other 43 unchanged), frame budget 5 of 5. Against NASA in the headless browser: a first image about 2.5 s after switching on and the detailed one about 4 s later; 28 August 2005 with Hurricane Katrina in the Gulf; playback at 3600× with a new image every 3 hours; 1995 and 2030 empty with the reason. In the production build, past clouds and rain of 29 August 2023 together, with the storms in the same places. Every color in three of NASA's images was found in the table.

**Not verified** — the message for a source that cannot be reached is tested, not seen. A long run in the present, with new images arriving, was not watched.

**Found, not done**

- The card of a clicked place could say how hard it rains there.
- Past images change at once; a fade between them would look calmer, as for the clouds.
