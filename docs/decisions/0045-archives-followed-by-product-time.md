# 0045 — Live layers follow the shown time through archives

- **Status:** Accepted
- **Date:** 2026-12-30
- **Work item:** [LIB-116](../work/LIB-116-past-earthquakes.md)
- **Amends:** [ADR 0013](0013-current-only-internet-data-requires-live-enough-product-time.md). Its rule that current data is never shown as another time's still stands; its consequence that a live layer is always empty at another time does not.

## Context

ADR 0013 hides clouds, earthquakes, and the ISS whenever the shown time is not the present, because a current observation is not a historical one. With a timeline, most of the time someone looks at is not the present. The providers already used also publish their past data.

## Decision

1. **Outside the live window, a layer reads its provider's archive.** Inside it nothing changes: the live feeds, their cadence, and their failure policy are as they were.
2. **The archive is followed, not polled per frame.** `ProductTimeArchive` reads the shown time four times a second and loads the slot of time that contains it. Frames only read what is loaded.
3. **A time being dragged is not loaded until it holds still.** One request runs at a time, a request no longer wanted is cancelled, and each source sets its own least interval between requests.
4. **Faster playback uses coarser slots,** so the request rate stays bounded at any speed.
5. **What is shown is honest.** An archived view is marked as such. Where there is no data — before the archive begins, or a time that has not happened — the layer is empty and Config says why. A view stands in for a neighbouring time only within the span its source allows.
6. **No new provider.** Each archive is the historical endpoint of a provider the live feed already uses.
7. **A DEV scenario never follows an archive,** so baselines do not depend on the network.

## Consequences

**Good.** The layers mean the same thing at every time. A new source needs a plan of slots and a loader, not another scheduler.

**Costs.**

- Fast playback leaves out detail, such as small earthquakes.
- Scrubbing makes requests a live display would not. Slots stay in memory only and are read again after a reload.
