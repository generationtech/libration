# ADR 0053 — Fixed maps of Earth are bundled as lines

Status: accepted (2026-12-30).

## Context

Country borders, plates, and ocean currents do not change while Libration runs. They could be raster overlays like the base maps, live requests, or lines in the bundle. A raster blurs when the camera zooms in, cannot be recolored, and cannot follow the reference frame without resampling. A live request adds an outside service for data that is the same every day.

## Decision

- Bundle them as lines, in one compact format for all (`src/core/earthMap.ts`), one file for each layer. Each is loaded when its layer is first switched on.
- Work out everything the source allows beforehand, in tools under `tools/earth/`: joining, smoothing, sorting into kinds, and the places of names. The app only draws.
- Take only sources in the public domain or under a licence that asks for no more than credit. Where credit is asked for, the layer draws it on the map.
- Where no source has usable terms, compute the map from ones that do, and say that it is computed. The shipping lanes are shortest ways by sea along public-domain coasts, not records of ships.
- Keep to what the source says. Borders show who holds the land, as Natural Earth has it, and disputed ones are drawn apart. Libration does not judge claims.

## Consequences

- The layers work offline and take part in the camera, reference frame, and color settings like any other line.
- They are as old as the source. An update means running the tool again.
- Borders are today's, whatever time the map shows.
