# LIB-116 — Past earthquakes

| Field | Value |
|-------|-------|
| ID | LIB-116 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show the earthquakes of the time on screen, from the USGS catalogue. Builds the archive path the ISS and cloud items reuse. Part of phase 6.

## Acceptance criteria

- Earthquakes appear at any past time, from the same provider as the live feed.
- Live behaviour is unchanged.
- A time with no data says so.
- No request is made from a frame, in a DEV scenario, or faster than the provider allows.

## Approach

A generic loader follows the shown time and holds slots of an archive; the earthquake source is the first to use it. [ADR 0045](../decisions/0045-archives-followed-by-product-time.md) records the decision, and [`dynamic-data.md`](../implementation/dynamic-data.md#other-times) how it works.

## Completion record

**Summary.** Earthquakes of any past time are read from the USGS catalogue, at a detail that suits the playback speed. Config says what is shown, loading, or not available. In a crowded region the largest earthquakes keep their rings and labels. Letter shortcuts now work after a switch in Config is clicked.

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3080 of 3080, baselines 28 of 28 unchanged, `./dev perf --check` within budget.

**Visual.** Against the real USGS service at 1920×1080: 1960-05-23 (Valdivia), 2011-03-11 (Tohoku), 2026-12-29, 2031-01-01 (none, and says so), playback at 1 day/s through March 2011 (three requests in twelve seconds), and back to live. No page errors.

**Not verified.** Behaviour when USGS refuses requests was tested with a fake only.

**Discovered, not done.** Nothing.
