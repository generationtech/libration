# LIB-146 — Own routes along great circles

| Field | Value |
|-------|-------|
| ID | LIB-146 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

Show the shortest way over the globe between places the owner cares about, and how far it is.

## Scope

**In** — routes through two or more pins, made and edited in Config → Pins; a scene layer that draws them as great circles, each with its name and length.

**Out** — times and speeds of travel, an object moving along a route, roads.

## Approach

A route keeps the ids of its stops, reference cities or custom pins, so it follows a pin that is moved and never stores a position. The path is computed in `src/core/greatCircle.ts`. The line goes through the same map line and label helpers as the other overlays.

## Acceptance criteria

- A route New York to Tokyo passes north of Alaska's south coast and is about 10,850 km long.
- A route across the date line draws no line back across the map.
- Deleting a pin takes it out of its routes; saved configs without routes still load.
- Every existing baseline is unchanged.
