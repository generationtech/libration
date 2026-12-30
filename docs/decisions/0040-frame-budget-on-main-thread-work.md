# 0040 — The frame budget limits median main-thread work

- **Status:** Accepted
- **Date:** 2026-12-29
- **Work item:** [LIB-106](../work/LIB-106-frame-budget.md)

## Context

A frame took about 155 ms for a long time without anyone noticing, because nothing measured it. After LIB-105 it takes about 4. Something has to notice if that is lost. The only automated environment is headless Chromium, which draws in software, so its frame rate says little about a real machine.

## Decision

1. **The budget limits main-thread work per frame, not frame rate.** Work is plain JavaScript and mostly comparable between headless and real browsers.
2. **It applies to the median frame.** At 1920×1080 the median varied by 0.1 ms between runs; the 95th percentile varies more, and one frame a second legitimately rebuilds the illumination raster.
3. **10 ms with time still.** This leaves the browser the rest of a 60 Hz frame.
4. **Playback has its own, looser limits.** It rebuilds the raster every frame and does not reach 60 Hz. Its limits stop it getting slower; they are not a target.
5. **`./dev check` enforces it.** A scenario over its limit is measured once more before it fails.

## Consequences

**Good.** Losing the raster reuse, or adding a costly layer to these scenarios, fails the gate.

**Costs.** Limits are in milliseconds and were set on one machine, an i9-9900K; a much slower or busier one may fail without a regression. A step that grows from 1 ms to 5 can pass. The check adds about 40 seconds to the gate.

Raising a limit is a decision to make the product slower, so it needs its reason recorded on the work item. Limits should come down when the work does.
