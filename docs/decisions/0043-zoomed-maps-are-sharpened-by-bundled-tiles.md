# 0043 — Zoomed maps are sharpened by bundled tiles over the whole image

- **Status:** Accepted
- **Date:** 2026-12-30
- **Work item:** [LIB-112](../work/LIB-112-sharp-zoomed-map.md)

## Context

The camera reaches 8×, but the map, the city lights, and the shading were made for 1×. The map images are 5400 pixels wide, the lights 3600, and the shading half the width of the view, so a zoomed view was soft. The camera specification accepted that for the first version.

## Decision

1. **A catalog entry can name finer tiles** of the same picture (`detail`): a grid that covers the world 2:1, 10800 pixels wide for the assets that have it today. Tiles are bundled files. Nothing is fetched from another server.
2. **The whole image stays, and tiles go over it.** It is drawn first, so a tile that is late or missing leaves a soft patch, never a hole. A tile that fails is not a reason to give up the map.
3. **The plan chooses the tiles** from how large the world is drawn on the device. The backend gets ordinary image items and knows only that a frame should take on one new tile at most.
4. **Illumination is still one `rasterPatch`** ([ADR 0002](0002-single-upstream-planetary-illumination-rasterpatch.md)). From 1.5× it covers the view rather than the world, at a finer size that grows in steps. Texels already worked out are carried over while the view moves. During a zoom the raster in hand is kept while it covers the view, and is sharpened when the zoom rests.
5. **City lights are averaged from tiles upstream,** into that same raster.

Which tiles are drawn is never saved: configuration still holds the family id only.

## Consequences

**Good.** Any map family can be given tiles by adding files and a catalog entry. Unzoomed views draw exactly what they drew before.

**Costs.**

- 42 MB more in the repository and the build. A browser fetches only the tiles a view needs, for the month shown.
- Gamma-adjusted copies of drawn tiles are kept, up to about 290 MB for someone who visits the whole Earth zoomed in.
- Only the default map family and the city lights have tiles. The other families are as soft as before.
- At 8× on a large screen the tiles are themselves enlarged. Going further means larger sources and more levels of tiles.
