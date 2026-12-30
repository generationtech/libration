# LIB-147 — Opposite points on the globe

| Field | Value |
|-------|-------|
| ID | LIB-147 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show what lies straight through the Earth from each pin.

## Scope

**In** — a scene layer with a ring at the point opposite every pin on the map, labelled "Opposite London".

**Out** — opposites of a clicked place, lines from a pin to its opposite.

## Approach

The points come from the pins shown on the map, whether or not the pins layer draws names. The ring is open, so that it is not taken for a pin. `oppositePoint` is in `src/core/greatCircle.ts`; labels use the placement of the city labels.

## Acceptance criteria

- The ring of a pin at 40° N, 74° W is at 40° S, 106° E.
- Rings and labels keep clear of pins and of each other.
- Every existing baseline is unchanged.

## Completion record

- Every pin that is switched on has a ring, also when the pins layer is off. A label without room is left out; the ring stays.
- Checks: type-check and build pass, 3462 tests, 39 baselines unchanged and `opposite-points` added, frame budget 5/5.
- Looked at: the scenario, and the rows for places and routes in Config, which are now complete for LIB-146 too.
