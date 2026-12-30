# LIB-124 — Clock time at a clicked place

| Field | Value |
|-------|-------|
| ID | LIB-124 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Give the clock time of a clicked place, which [LIB-119](LIB-119-click-to-inspect.md) left out for want of time zone boundaries. The owner approved data derived from OpenStreetMap, under the ODbL.

## Scope

**In** — a bundled grid of time zones, the tool that makes it, and the clock on the card with its credit.

**Out** — drawing time zones on the map.

## Approach

[ADR 0046](../decisions/0046-bundled-time-zone-grid.md) has the choice of data and its terms. [`camera-and-tracking.md`](../implementation/camera-and-tracking.md#reading-a-place) says how the card uses it.

## Acceptance criteria

- The clock is right for known places, at the time on screen, with its weekday and offset.
- A place claimed by two zones that disagree shows both.
- OpenStreetMap is credited wherever a clock from its data is shown.
- The card stays inside the window.

## Completion record

**Summary.** The card gives the weekday, clock time, zone, and offset of any place, and nautical time at sea.

**Verification** (2026-12-30). Type-check and build clean; 3189 of 3189 tests; baselines 29 of 29 unchanged; frame budget 5 of 5. The grid agrees with the zone of every reference city, which were entered separately. It is 164,525 bytes, decodes in about 15 ms once, and the card's text costs 0.02 ms a frame, both measured in Node.

**Visual.** The card at 1280×720 and 390×844: France, Argentina, Nepal, Ürümqi with two clocks, the West Bank, the Atlantic, the Arctic, and Antarctica with and without a zone. It stayed inside the window everywhere.

**Known limits**

- Within about 2 km of a border the zone may be the neighbour's.
- For a place at the very bottom of the map, the toolbar can cover part of the card.

**Not verified.** Touch on a real device. The loading failure path was not exercised. The grid was not compared with the source polygons beyond the places named above and the reference cities.
