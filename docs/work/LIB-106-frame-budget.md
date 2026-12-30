# LIB-106 — Set a frame budget and enforce it

| Field | Value |
|-------|-------|
| ID | LIB-106 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Keep what LIB-105 gained: fail the gate when a frame starts to cost much more.

## Scope

**In** — a budget, a check in `./dev check`, and a way to measure frames during playback.

**Out** — making playback faster; measuring on a machine with a GPU.

## Approach

`./dev perf` gains `--play`, which starts Demo playback through the Config panel, and `--check`, which compares four fixed cases with limits. [ADR 0040](../decisions/0040-frame-budget-on-main-thread-work.md) has the reasoning.

## Acceptance criteria

- `./dev check` fails when the illumination raster is rebuilt every frame with time still.
- Repeated runs of unchanged code pass.

## Completion record

**Summary** — `./dev perf --check` runs at the end of `./dev check`.

| Case | Measured, median ms | Limit |
|------|------:|------:|
| baseline | 3.9 | 10 |
| milky-way | 7.5 | 10 |
| baseline, playing at 120× | 27.1 | 45 |
| solar-eclipse-2017, playing at 120× | 52.8 | 70 |

**Verification** — with the raster cache disconnected, `--check` failed on both still cases (27.8 and 29.0 ms) and exited 1; restored, it passes. Before the limits were set, three runs of `baseline`, `milky-way`, and `solar-eclipse-2017` with time still agreed to 0.1 ms; with the test suite running alongside, `baseline` rose to 6.8. The full `./dev check` passed: 293 files, 2938 tests, 27/27 baselines, 4/4 within budget.

**Visual** — nothing drawn changed.

**Not verified** — any other machine.

**Discovered** — during eclipse playback, `layer states` takes 8 ms and `eclipse frame` 5, on top of 35 for the raster. If playback should be smooth, those are the three to work on.
