# LIB-104 — Frame profiler and performance overlay

| Field | Value |
|-------|-------|
| ID | LIB-104 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Say where the time in a frame goes, on any machine and in any build. No measurement exists, and the first raw CPU profile (headless, 1920×1080) shows about 200 ms per frame, most of it the illumination raster.

## Scope

**In**

- A frame profiler that times the steps of a frame and, per scene layer, building the plan and drawing it.
- An overlay showing it, toggled with `P`, in development and production builds.
- `./dev perf`: the same numbers per scenario, as a table.
- Separate plan building from drawing in `CanvasRenderBackend`, so each can be timed.

**Out**

- Making anything faster (LIB-105).
- A budget and its enforcement (LIB-106).

## Approach

The profiler lives on `AppSession`. `renderAppFrame` and the backend report to it through a one-method `FrameProbe`; when the overlay is off the probe only calls through. The overlay is a DOM readout like the DEV scenario banner, not chrome: it reserves no layout and never enters a `RenderPlan`. `./dev perf` opens the overlay and reads it, so the tool and the person see the same figures.

## Acceptance criteria

- Pressing `P` shows and hides frame interval, work per frame, and the most expensive steps, without changing the scene.
- `./dev perf <scenario...>` prints the same figures.
- With the overlay off, all baselines are identical.

## Completion record

**Summary** — `FrameProfiler`, `PerformanceOverlay` (`P`), and `./dev perf`. `CanvasRenderBackend` now builds each layer's plan in one step and executes it in another; the per-type methods return a plan instead of drawing.

**Findings** (headless, 1920×1080, median ms; i9-9900K host)

| Scenario | Interval | Work | Illumination plan |
|----------|---------:|-----:|------------------:|
| baseline | 200 | 155 | 150 |
| night | 200 | 156 | 150 |
| solar-eclipse-2017 | 221 | 177 | 171 |
| clouds | 224 | 159 | 154 |
| milky-way | 209 | 162 | 154 |
| planetary-objects | 203 | 159 | 154 |

Every other step together is 5 to 9 ms, of which chrome layout is about 2.3. The production build, ordinary startup, measured 142 ms of work and 138 ms of illumination, so this is not a development-build artefact.

**Verification** — `./dev tsc` clean; `./dev test` 293 files, 2914 tests passed; `./dev build` succeeded; `./dev baselines check` 27/27 match. A comment was moved after that run; type-check and the backend tests were repeated.

**Visual** — `milky-way` with the overlay open: legible, clear of the top band, the scene date and time, and the bottom-right controls. The first placement, bottom left, hid the date and time and was moved.

**Not verified** — timings on a machine with a GPU.
