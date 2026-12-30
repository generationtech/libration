# LIB-146 — Own routes along great circles

| Field | Value |
|-------|-------|
| ID | LIB-146 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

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

## Completion record

- A route is a list of two or more pins. It is drawn as great circles, with its name (or those of its ends) and its length; the length is that of a sphere, within about 0.5 % of the true one.
- A stop whose pin is deleted falls out of the route. Between two exactly opposite places every way is equally short; the one over the north pole is drawn.
- Labels keep clear of pins, lines, each other, and the clock; one without room is left out.
- `pins.routes` is part of the "Pins" part of a settings file. A test caught that it was missing.
- `librationConfig.ts` may now import `../pinRoutes`, so its import test lists it.
- Checks: type-check and build pass, 3457 tests, 38 baselines unchanged and `own-routes` added, frame budget 5/5. The settings-file fix came after the baselines and build; type-check and all tests were run again after it.
- Looked at: the scenario, and the Routes section with a route added. The route color and thickness controls under Config → Layers were not looked at.
