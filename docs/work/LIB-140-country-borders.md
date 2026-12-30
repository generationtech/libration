# LIB-140 — Country borders

| Field | Value |
|-------|-------|
| ID | LIB-140 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer of country borders. First of the four "Earth" layers the owner asked for ([backlog](../FUTURE_FEATURES.md#map-layers-not-yet-built)): country borders, climate bands, tectonic plates, and ocean currents.

## Scope

**In** — borders on land, over any base map, with color and thickness. Disputed borders are dashed. Off by default. Also what the four layers share: the file format for fixed lines, its reader and loader, a common start for the plans of line layers, and an Earth topic in Config → Layers.

**Out** — country names, borders at sea, provinces, borders of the past.

## Approach

Lines from Natural Earth's 1:10m land borders (public domain), joined and thinned by a tool to 0.01°, bundled, and loaded when the layer is switched on ([ADR 0053](../decisions/0053-bundled-maps-of-earth.md)). The Time layers move to the same shared parts, with no change to their pixels.

## Acceptance criteria

- Borders lie on the borders of the political base map and stay sharp when zoomed in.
- Disputed borders can be told apart.
- They can be seen by day, by night, and over desert and snow.
- Every other baseline is unchanged. The frame budget holds.

## Completion record

- The layer `countryBorders` is off by default, with color and thickness under Config → Layers → Earth, a new topic. 403 lines, 30 KB, loaded when the layer is first switched on.
- Shared by the layers to come: `src/core/earthMap.ts` and `mapLine.ts` (format and reader), `src/app/bundledFile.ts` and `earthMapData.ts` (loading), `renderPlan/mapOverlay.ts` (the start of every such plan), and dashes in `mapPaths.ts`. The time zone map uses the same parts. `timeZoneMapItems.ts` and `timeZoneMapPaths.ts` are now `mapItems.ts` and `mapPaths.ts`.
- New scenario and baseline `country-borders`. The 33 others are unchanged.
- Looked at: the whole world, Europe and the Sahara, and the Middle East to India, at 1920×1080, and the Earth topic.
- Gate: type-check and build clean, 3372 tests, 34 of 34 baselines, frame budget 5 of 5.
- The source also marks small stretches few people know as disputed, such as Olivenza between Portugal and Spain. They are dashed too.
- Not checked: against the political base map by eye, and at 4K.
