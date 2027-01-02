# LIB-165 — Weather field: temperature and pressure

| Field | Value |
|-------|-------|
| ID | LIB-165 |
| Status | active |
| Created | 2027-01-02 |
| Completed | |

## Objective

Show how warm the air is and where the highs and lows are, over the whole world, at the time shown: now, in the past, and some days ahead. This needs a layer of a new kind, made from a field of numbers rather than from a picture, which wind, waves, and the like can use later.

## Scope

**In**

- A reader for the forecast files of ECMWF (GRIB2 with CCSDS packing), which takes only the field it needs from a file of 100 MB.
- Temperature of the air near the ground, in colors, with a key and the number on a click.
- Air pressure at sea level as lines of equal pressure, with highs and lows marked, and the number on a click.
- Times from March 2024 to nine days ahead; the years before that from ERA5, back to 1940.

**Out**

- Wind, jet stream, waves, currents, humidity, snow, air quality: later layers on the same base.

## Approach

ADR 0066. A forecast is a grid of numbers every 0.25° and every three hours. One worker reads the two grids next to the time shown, mixes them by time, and makes what each layer needs: a picture and a coarser grid of numbers for temperature, lines and extremes for pressure. Layers read only what is prepared (invariant 9). The newest forecast made before the time shown is used, so the past is as close to what was measured as forecasts get.

## Acceptance criteria

- Both layers are off by default, and each has its settings and a status line that says what is shown.
- Temperature and pressure at several places match the decoded source values.
- The past, the present, and a week ahead all show; out of range says so.
- Playback stays as smooth as with the other color maps.
- The gate passes, with a scenario and a baseline for each layer.

## Completion record
