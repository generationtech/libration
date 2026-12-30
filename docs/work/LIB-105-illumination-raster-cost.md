# LIB-105 — Bring down the cost of the illumination raster

| Field | Value |
|-------|-------|
| ID | LIB-105 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

LIB-104 found that building the illumination raster takes about 150 ms of a 155 ms frame. Bring the frame's work well under 16.7 ms with no visible change.

## Scope

**In** — how the raster is computed, when it is recomputed, and how often it is uploaded.

**Out** — moving illumination to the GPU; the look of twilight, moonlight, or city lights; other steps of the frame.

## Approach

1. Make the per-texel code allocation-free, with no change in output.
2. Tabulate the parts that depend only on solar altitude or only on moon incidence, and resample the night-lights image once.
3. Evaluate the illumination state once per second of product time, and rebuild the raster only when an input changes.

Step 3 brings back a time step that LIB-044 removed. That one mixed fresh solar geometry with a stale lunar value and made the shading shudder. Here the whole state steps together, by about 1/45 of a pixel.

## Acceptance criteria

- Median frame work under 16.7 ms in every `./dev perf` scenario.
- Any difference from the old raster is explained and invisible.
- Panning and zooming do not rebuild the raster.

## Completion record

**Summary** — as in the approach. `moonlightStrength`, which nothing in production called any more, was removed; its tests now run against the raster code that does the work.

**Timings** (headless, 1920×1080, i9-9900K host, ms, frame work)

| Scenario | Before, median | After, median | After, p95 |
|----------|------:|------:|------:|
| baseline | 155 | 3.9 | 4.7 |
| night | 156 | 3.6 | 4.5 |
| solar-eclipse-2017 | 177 | 4.1 | 4.8 |
| clouds | 159 | 3.7 | 4.3 |
| milky-way | 162 | 7.2 | 8.5 |
| planetary-objects | 159 | 3.8 | 4.8 |

Scenarios hold product time still, so these never rebuild the raster. The production build in live time measured 3.4 median and 23.6 p95: one frame a second carries the rebuild. Accelerated playback rebuilds on every frame, at about 23 ms, or 35 during a solar eclipse.

The interval between frames fell from about 200 ms to 47, not to 16.7. The rest is outside the measured work and is probably software compositing in headless Chromium, which was not confirmed.

**Verification** — `./dev tsc` clean; `./dev test` 293 files, 2938 tests passed; `./dev build` succeeded; `./dev baselines check` 22/27 match, five accepted as below. 120 random configurations against the previous code: identical after step 1; after step 2, 122 of 16 million channels differ, each by one level.

**Visual** — five baselines updated. `lunar-eclipse-horizon`: 5 pixels by one level, from the tables. The four solar-eclipse scenarios: at most 0.31% of pixels, by one level (two in `solar-eclipse-partial`), from the one-second step; their product times are not whole seconds, and with a 1 ms step all four matched exactly. `solar-eclipse-partial` was inspected and looks the same.

**Not verified** — a machine with a GPU, or the look of accelerated playback in motion.

**Discovered**

- City lights jump by 12% where the Sun reaches −18°: `emissiveSolarVisibilityGate01` goes from 0.88 to 1 there. Kept as it was.
- With cloud participation on, the raster costs about 200 ms. Clouds v3 forces it off, so nothing reaches that today; it would need the same treatment before being turned back on.
