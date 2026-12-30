# LIB-115 — A timeline to scrub

| Field | Value |
|-------|-------|
| ID | LIB-115 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Let the shown time be moved by hand from the main view: dragged, stepped, played at a chosen speed, or set to a date, with one press back to live. First part of phase 6. Until now the only way was a Demo start date in Config.

## Scope

**In**

- A timeline bar opened from the toolbar or with `T`.
- Clock navigation as runtime state, and how it gives way to Demo time and event playback.

**Out**

- Live layers at other times: LIB-116 (earthquakes), LIB-117 (ISS), LIB-118 (clouds).
- Event marks on the timeline; phase 8.
- The shown time in a link.

## Approach

`src/app/timeNavigation.ts` lays a start and speed over the configured Demo time, so the existing playback arithmetic runs unchanged. [ADR 0044](../decisions/0044-time-navigation-is-runtime-state.md).

## Acceptance criteria

- Dragging the dates moves the scene with the pointer and holds the clock until release.
- Play, pause, speed, step, typed date, and Live each work from live and from another time, with no jump.
- Nothing about navigation is saved; a reload is live.
- Editing Demo time or starting event playback takes over from navigation.
- The bar clears the clock, the eclipse panel, and Config at phone, laptop, 1080p, and 4K sizes.

## Completion record

**Summary.** A timeline opens from the toolbar or with `T`. It drags, steps, plays at eight speeds, takes a typed date, and returns to live. The product clock carries the navigation; configuration does not. The toolbar and the timeline share one corner container, and the eclipse panel now sits above whatever height they have.

**Verification.** Type-check clean; production build OK; 3062 of 3062 tests; 28 of 28 baselines after update; frame budget 5 of 5 (4.0, 7.1, 9.6, 28.3, 55.8 ms).

**Visual.** Driven in headless Chromium at 1920×1080, 1280×720, 390×844, and 3840×2160: dragging held the clock and it ran on release; pause, click to jump, 2017-08-21 14:25, one hour a second, Config open, and Live behaved, with no page errors. All 28 baselines changed only where the toolbar gained its Timeline button.

**Not verified.** Touch dragging on a real device. Browsers other than Chromium.

**Discovered, not done.** On a phone, toolbar controls that cannot be used are hidden to make room.
