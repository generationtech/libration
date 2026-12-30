# LIB-117 — Past ISS

| Field | Value |
|-------|-------|
| ID | LIB-117 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show the ISS track and position at the time on screen, from archived orbital elements. Part of phase 6.

## Acceptance criteria

- The ISS is where it was at past times back to its launch, and at times a short way ahead.
- Tracking the ISS holds while time is moved.
- A time too far from any known elements shows no ISS and says so.

## Approach

A second source for the loader of [ADR 0045](../decisions/0045-archives-followed-by-product-time.md), using the archive of the live feed's second provider. [`dynamic-data.md`](../implementation/dynamic-data.md#other-times) says how it works.

## Completion record

**Summary.** The ISS and its track are shown at any time since its launch and up to about a day ahead, from elements archived near that time. A tracked ISS stays the target while time is moved, including through times without one, and on return to the present. Above 6 h/s it is not drawn.

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3086 of 3086, baselines 28 of 28 unchanged, `./dev perf --check` within budget. The position on 2017-08-21 at 18:00 UTC agrees with the provider's own to half a degree.

**Visual.** Against the real provider at 1920×1080: 1998-12-10, 2012-08-06, 2017-08-21, 2026-12-30 (earlier the same day), 1990 and 2027-02 (none, and says so), tomorrow morning (none: the newest elements were 25 hours old), playback at 1 min/s and 1 h/s, tracking through all of it, and back to live. No page errors.

**Not verified.** CelesTrak refused this host (403) throughout, so live elements came from the second provider. A time a few hours ahead was not seen in the browser.

**Discovered, not done.** The provider sometimes takes three seconds to answer, and the ISS is missing for that long after a jump.
