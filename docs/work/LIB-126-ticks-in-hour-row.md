# LIB-126 — Ticks in the hour row

| Field | Value |
|-------|-------|
| ID | LIB-126 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The owner turned down the slim ruler of [LIB-125](LIB-125-slim-top-band.md). They want the hour tape kept, the ticks melded into it and present only between the hour markers, and the larger current-time tick kept, even where it passes in front of a number.

## Scope

**In** — the slim band's drawing, and the settings that now apply to it.

**Out** — the full band, and how the hour marker size maps to pixels.

## Approach

[ADR 0048](../decisions/0048-ticks-in-the-hour-row.md) has the design. [`rendering-and-chrome.md`](../implementation/rendering-and-chrome.md#vertical-layout-the-slim-band) says how it is drawn.

## Acceptance criteria

- The hours look as they did before LIB-125, in every marker style.
- No tick touches a marker, and larger markers hide more of them.
- The current-time tick is the largest, spans the row, and is in front of the hours.
- The full band is unchanged.

## Completion record

**Summary.** One row of 43 px at 1080, against 94 for the full band.

**Verification** (2026-12-30). Type-check and build clean; 3201 of 3201 tests; baselines 30 of 30 after updating 29 for the new band; frame budget 5 of 5. The `full-top-band` baseline did not change, so the full band is as it was.

**Visual.** 1920×1080, 1280×720, 390×844, and 3840×2160; 12-hour, 24-hour, and UTC; numbers, clock faces, and wedges; noon as a box, a Sun, and a diamond; marker sizes from 0.7 to 2; a light row background; the tick over a number and between two; hours hidden and ticks hidden.

**Known limits**

- Hour marker size is steep between 1.6, the default, and 1.7: the row grows from 43 px to about 70. Below 1 the numbers are too small to read. Both come from the solver the full band shares, and changing it would resize saved setups.
- On a phone every third hour is labelled and only hour ticks fit.
- In UTC mode three hours are labelled, as before. Ticks fill the rest of the row.
- The overview pictures in the README show an older look.

**Not verified.** A real wall display or phone.
