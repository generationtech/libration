# Map and substrate model

Part of the [implementation reference](../IMPLEMENTATION.md).

Base-map inventory is declared in a bundled JSON catalog:

```
src/assets/maps/base-map-catalog.json
```

The application does **not** scan `public/maps` at runtime and does not fetch a remote catalog. Ten families are bundled:

| Family id | Kind |
|-----------|------|
| `equirect-world-legacy-v1` | NASA Blue Marble with a light blue sea; the fallback |
| `equirect-world-political-v1` | Natural Earth political |
| `equirect-world-geology-v1` | USGS-lineage geology |
| `equirect-world-bathymetry-etopo-v1` | NOAA NCEI ETOPO 2022 |
| `equirect-world-landcover-modis-v1` | NASA MODIS IGBP land cover |
| `equirect-world-climate-koppen-beck-v1` | Beck Köppen–Geiger present-day climate |
| `equirect-world-population-gpw-v1` | NASA SEDAC GPWv4 population |
| `equirect-world-blue-marble-bm-v1` | Blue Marble, month-aware |
| `equirect-world-blue-marble-t-v1` | Blue Marble topography, month-aware |
| `equirect-world-blue-marble-tb-v1` | Blue Marble topography+bathymetry, month-aware. **Default** |

Persisted configuration stores the **family id**. Concrete rasters are resolved at runtime by `baseMapAssetResolve.ts` and, for month-aware families, `baseMapMonthResolve.ts` using the canonical product instant. A month raster path is never persisted. `equirect-world-topography-v1` and `equirect-world-topo-v1` are legacy resolver aliases for the Blue Marble **T** family; `equirect-world-topography-ne-v1` is an alias for Blue Marble **TB**: that family was removed because its raster was a copy of the October TB image, credited to Natural Earth by mistake.

Catalog entries carry `previewThumbnailSrc`, structured `attribution`, an optional `licenseNote`, up to two `sourceLinks`, and optional `capabilities` hints consumed by the overlay-readability substrate model ([illumination](illumination.md#overlay-readability)). Attribution is catalog-only and is never persisted into `SceneConfig`; `BaseMapStyleControl` renders it in a "Source & license" block.

Presentation overrides (brightness, contrast, gamma, saturation) are per-family and resolved by `resolveEffectiveBaseMapPresentation`. A family can carry its own factory look in the catalog (`defaultPresentation`); `factoryBaseMapPresentationForMapId` supplies it when the family is first chosen, when a stored map has no presentation, and for "Reset display". Gamma is applied through the backend's offscreen cache rather than per frame.

Onboarding a new family uses `npm run maps:prep -- --update-catalog` against a curated source TIFF. Provenance, licensing, dateline-roll handling, and resampling procedure for every asset live in [`docs/maps/MAP_ASSET_SOURCES.md`](../maps/MAP_ASSET_SOURCES.md); the curation policy lives in [`docs/maps/MAP_ASSET_STRATEGY.md`](../maps/MAP_ASSET_STRATEGY.md). Do not duplicate provenance elsewhere.

## Detail tiles

A catalog entry can also name finer tiles of the same picture (`detail`, `src/core/rasterDetail.ts`, [ADR 0043](../decisions/0043-zoomed-maps-are-sharpened-by-bundled-tiles.md)). The default family has them for each month, and so do the night lights: 8 × 4 tiles of 1350 pixels, under `public/maps/detail/`.

`buildBaseRasterMapRenderPlan` draws the whole image first and then, once the world is drawn at 1.25 times that image's width in device pixels, the tiles in view over it. Each picture tile carries two pixels of its neighbours, so no seam shows when it is enlarged. Tiles are left out when the layer is see-through, because both copies would show.

The backend takes on one new tile a frame. A failed tile is asked for again after 30 seconds and is not reported as a failed map.

`./dev npm run maps:detail` makes the tiles; sources are in [`MAP_ASSET_SOURCES.md`](../maps/MAP_ASSET_SOURCES.md).

## Substrates

Base maps are **substrates**. Spatial truth is the projection (`src/core/equirectangularProjection.ts`), never the image. The 2.0.0 view is the identity camera: full world fills the scene strip. Runtime zoom (LIB-080) maps that strip through `SceneCamera` at plan construction; see [`docs/specs/scene/camera-and-reference-frame.md`](../specs/scene/camera-and-reference-frame.md).
