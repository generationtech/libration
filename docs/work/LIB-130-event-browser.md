# LIB-130 — An event browser

| Field | Value |
|-------|-------|
| ID | LIB-130 |
| Status | active |
| Created | 2026-12-30 |

## Objective

A panel that lists a year's astronomical events. Picking one takes the map to that moment, and it can be played from shortly before.

## Scope

**In** — an **Events** button and the `E` key; one calendar year at a time, following the shown time until the user pages to another; filters by kind; going to an event and playing through it; an offer to turn on the layer an event needs.

**Out** — Milky Way windows, which happen most nights; marks on the timeline; saving anything about the panel.

## Verification

- Unit tests for the list, the filters, and the clock stopping after an event.
- Driven in the browser at 1920×1080 and 390×844, and inspected.
