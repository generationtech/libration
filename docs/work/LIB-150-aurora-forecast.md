# LIB-150 — Aurora forecast

| Field | Value |
|-------|-------|
| ID | LIB-150 |
| Status | complete |
| Created | 2026-12-30 |

## Objective

Show where the aurora may be seen tonight, as a glow on the night side of the map.

## Scope

**In** — a live scene layer from the aurora forecast of NOAA's Space Weather Prediction Center (OVATION, public domain), its brightness, and its status.

**Out** — past auroras, forecasts for the coming days, the Kp index, solar wind, sounds or notices, and every other live layer.

## Approach

The forecast is a grid of whole degrees with the chance of aurora overhead, renewed about every five minutes and made for the hour ahead. It goes through the same path as the other live feeds: fetched and checked outside the frame loop, kept in the snapshot store, and prepared once. As it is neither a picture nor points, it is a new kind of snapshot, a grid of numbers.

A core function turns the grid and the place of the Sun into a picture, faded out where the sky is too bright. The layer makes that picture at most once a minute. The renderer only places it on the map.

## Acceptance criteria

- With the layer on, the glow is where the feed says, and nowhere the Sun is up or only just set.
- It moves with the Sun between forecasts.
- It is hidden when there is no forecast near the time shown, and the panel says why.
- The glow is off by default, and the existing baselines are unchanged.
- The frame budget holds.

## Completion record

**Delivered** — the layer Aurora (Config → Layers → Show or hide → Live data), off by default, with its brightness and status under Weather. NOAA's forecast is fetched every ten minutes while the layer is on. The glow is brighter where an aurora is likelier, and fades from full where the Sun is 12° down to nothing where it is 4° down. The picture is made again each minute, so the edge of night moves between forecasts. Live data has a fourth kind, a grid of numbers ([ADR 0054](../decisions/0054-aurora-is-light-over-the-shaded-map.md)).

**Verified** — `./dev` gate: type-check, 3512 tests, build, 43 baselines (`aurora` is new, the other 42 unchanged), frame budget 5 of 5. The live feed was fetched in the headless browser: the glow appeared and the panel named the forecast's time; on another day it was gone and the panel said why. The scenario was also looked at zoomed in. Making the picture takes 7 to 24 ms, once a minute.

**Not verified** — a strong aurora and a glow in the south on the screen; both are covered by tests only, as the recorded and the live forecast were quiet and the south has the Sun all day now. The message for a feed that cannot be reached is tested, not seen.

**Found, not done**

- The card of a clicked place could say the chance of aurora there.
- Past auroras would need a model run on the past Kp index.
