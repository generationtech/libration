# LIB-130 — An event browser

| Field | Value |
|-------|-------|
| ID | LIB-130 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

A panel that lists a year's astronomical events. Picking one takes the map to that moment, and it can be played from shortly before.

## Scope

**In** — an **Events** button and the `E` key; one calendar year at a time, following the shown time until the user pages to another; filters by kind; going to an event and playing through it; an offer to turn on the layer an event needs.

**Out** — Milky Way windows, which happen most nights; marks on the timeline; saving anything about the panel.

## Verification

- Unit tests for the list, the filters, and the clock stopping after an event.
- Driven in the browser at 1920×1080 and 390×844, and inspected.

## Completion record

**Summary.** The Events button or `E` opens a list of the year's eclipses, solstices, equinoxes, supermoons, and conjunctions. A click goes to one; Play runs through it and leaves the clock at real speed. The toolbar has one more button, so up to 64rem wide it now leaves out its labels and the controls that cannot be used, to stay on one row.

**Verification** (2026-12-30). Type-check and build clean; 3252 of 3252 tests; frame budget 5 of 5. All 30 baselines changed, only in the toolbar's corner, and were updated; 30 of 30 match since. In the browser, the June 2030 solstice played to twelve hours after it and went on at real speed, the eclipse of 25 November 2030 played with its shadow path, and Back to now returned to the present.

**Visual.** The panel at 390×844, 844×390, 1280×720, and 1920×1080, with the Sky panel and the timeline open on the last.

**Not verified.** A real phone or a touch screen.
