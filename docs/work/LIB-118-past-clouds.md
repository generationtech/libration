# LIB-118 — Past clouds

| Field | Value |
|-------|-------|
| ID | LIB-118 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show the satellite clouds of the time on screen, from the archives of the providers already used. Part of phase 6.

## Acceptance criteria

- Clouds match the shown time back to 2021.
- Playback moves through cloud images without blanking or stalling the frame.
- A time with no images says so.

## Approach

A third source for the loader of [ADR 0045](../decisions/0045-archives-followed-by-product-time.md), asking the live feed's own servers for earlier times. [`dynamic-data.md`](../implementation/dynamic-data.md#other-times) says how it works.

## Completion record

**Summary.** Satellite clouds are shown for any time since 6 June 2021, up to 1 h/s. A coarse image comes first and a fine one replaces it. Fetching and joining run in a worker, and the map keeps the image before until the next is ready. EUMETSAT images are now asked for in a smaller format, for the live feed too, and the live timeout is 45 s instead of 15, which the full-size image often exceeded.

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3108 of 3108, baselines 28 of 28 unchanged, `./dev perf --check` within budget.

**Visual.** Against the real providers at 1920×1080: 2021-09-01, 2023-08-29 and 30 (a spiral cloud where Hurricane Franklin was), 2024-06-01, 2026-12-29, 2020-05-01 and 2031-01-01 (none, and says so), playback at 1 min/s, 10 min/s, and 1 h/s, and back to live. The first image took 2 to 6 seconds and the fine one 6 to 12 more. No frame in 25 to 30 seconds of playback at each speed was without clouds. Typical frames took 100 to 117 ms with clouds and 83 without, in a browser drawing without a GPU. No page errors. Past clouds also load in the production build.

**Not verified.** Frame times on a real display were not measured. The place of Hurricane Franklin was compared from memory, not with a published track.

**Discovered, not done.**

- Cloud images change in steps during playback. A fade between them is listed in [`FUTURE_FEATURES.md`](../FUTURE_FEATURES.md).
- The live feed still joins its images on the main thread; it could use the same worker.
- A browser script fails to load its page when another container starts at that moment. [`VISUAL_VERIFICATION.md`](../VISUAL_VERIFICATION.md) now says so.
