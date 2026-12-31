# ADR 0054 — Aurora is light over the shaded map, from a grid of numbers

Status: accepted (2026-12-30).

## Context

The aurora forecast is a chance in percent at every whole degree. The kinds of live data so far are pictures, points, and tracks. It is also the first light on the map that does not come from the Sun, the Moon, or the ground, while [ADR 0002](0002-single-upstream-planetary-illumination-rasterpatch.md) keeps all illumination in one raster.

## Decision

- A fourth snapshot kind, `scalarGrid`, holds one byte for every whole degree. It is stored as numbers, not as a picture, because what is drawn also depends on where the Sun is at the time shown.
- The aurora is a scene layer of its own, not part of the illumination raster. It does not light the ground; it is something in the sky above it. Its picture is resolved upstream, darkness included, and reaches the renderer as one `rasterPatch` per copy of the world.
- A `rasterPatch` may carry `alpha` and `blend: "screen"`. Both are decided upstream. The renderer applies them and does not know what they are for.
- The forecast is not turned with the Earth between two issues. Only darkness moves. A forecast more than 90 minutes from the time shown is not drawn.

## Consequences

- Another grid of numbers, such as a precipitation rate, can use the same kind.
- The illumination raster and its cost do not change when the aurora is on.
- There are no past auroras. The feed has none, and the layer says so.
