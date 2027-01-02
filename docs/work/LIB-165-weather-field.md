# LIB-165 — Weather field: temperature and pressure

| Field | Value |
|-------|-------|
| ID | LIB-165 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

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

**Built.** The layers Temperature and Air pressure, off by default, from 1940 to nine days ahead, with their settings, status lines, and numbers on a click. Under them the readers for ECMWF's forecasts (GRIB2 with CCSDS) and for ERA5 (Blosc with LZ4), and the field of numbers that later weather layers can use. Why it is so: [ADR 0066](../decisions/0066-weather-from-fields-of-numbers.md).

**Evidence, 2027-01-02**

- Gate after each of the three commits, run in its parts. Last: type-check clean; 4,201 tests in 472 files pass; build passes; 61 of 61 baselines match, two of them new (`air-temperature`, `air-pressure`); frame budget 6 of 6.
- Readers against independent ones: a whole forecast of temperature on a grid of 1° within 0.23 °C, which is the rounding of the recording; four ERA5 files (1940, 1953, two of 2024) at 8 places each within 0.005 °C and 0.05 hPa. ERA5 and the forecast for 1 March 2024 00:00 UTC differ by 0.9 °C on average.
- Live, the forecasts: now, 15 July 2024, and 9 January 2027, each 0.7 to 1.1 MB for a layer, and the same time and forecast for both. 1 February 2027 asks for nothing and says why.
- Live, ERA5: 1 January 1940; 1 February 1953, the North Sea flood storm with 974 hPa at the German Bight; 8 August 2003, the heat over France. One file of 2.2 to 2.3 MB for each map. 31 December 1939 asks for nothing and says "known from 1940 on".
- From 29 February to 3 March 2024 at 1 h/s: ERA5 gives way to the forecasts without a blank, and never behind the time shown in 50 samples.
- Playback in the container, which draws without a graphics card: frames of 100 to 167 ms (median). Temperature alone at 1 day/s has a few longer frames than Sea temperature: 95 of 100 within 183 ms, against 133 ms (one run each). Both layers in 1987 at 1 day/s: the lines were always there and the colors in 49 of 50 samples, mostly one to two days behind.
- Looked at: both scenarios, the live maps, the settings, the card, and a window of 900 × 700.

**Changed on the way**

- The host of all archives withdrew a request as soon as its slot had passed. With both layers on at 1 day/s the files arrived and were thrown away, and the lines were missing in more than half of the samples. While time plays, a late one may now finish as long as what it brings could be shown.

**Not verified**

- The layers on the wall display, and their playback with a graphics card.
- The lines against a published weather map.

**Known limits**

- Before March 2024 both layers together at 1 day/s read some 4.6 MB each second.
- Lines and values are faint over the white of Antarctica, and some letters lie under the clock at the bottom left.

**Left for later:** numbers at cities and pins, fronts, and following a low from hour to hour ([`LAYERS.md`](../LAYERS.md)).
