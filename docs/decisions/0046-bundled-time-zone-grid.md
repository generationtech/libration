# ADR 0046 — Time zones come from a bundled OpenStreetMap grid

Status: accepted (2026-12-30). The owner approved the data and its licence. The clock at sea is amended by [ADR 0052](0052-clocks-at-sea-follow-the-date-line.md).

## Context

A clicked place should give its clock time, which needs time zone boundaries. The public-domain Natural Earth set dates from 2012 and leaves 33 of its 120 areas without a zone name. timezone-boundary-builder is current and complete, and derives from OpenStreetMap under the ODbL. Its polygons are 173 MB.

## Decision

- Bundle a grid of 0.02° cells made from its comprehensive set, 160 KB compressed. That is about 2 km, one screen pixel at the camera's closest, so finer data could not be clicked.
- Use the comprehensive set, not "same since now", because Libration shows past times.
- Take only the boundaries from it. Offsets come from the browser's own time zone data, at the time on screen.
- Keep every zone that claims a cell. Where two claim one and disagree, show both. Libration does not settle disputes.
- At sea, use nautical time by longitude.
- Keep the data in its own folder with its licence and origin, and credit OpenStreetMap on the card.

## Consequences

- Clocks near a border can be wrong within about 2 km, and enclaves smaller than a cell can be missed.
- The grid ages as borders and zones change, and needs rebuilding from a new release now and then.
- Changes to the grid must stay under the ODbL. The code's licence is unaffected.
- A zone newer than the browser's data gives no clock, only solar time.
