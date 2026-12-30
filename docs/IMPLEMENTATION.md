# Libration implementation

This document describes **how the current code actually works**. It is the reference a developer or agent should read before modifying the application: this page for orientation, then only the subsystem file the change touches.

Scope of ownership:

- This document and the files under [`docs/implementation/`](implementation/) own current implementation truth: entry points, control flow, module responsibilities, and the concrete behaviour of each subsystem.
- [`ARCHITECTURE.md`](../ARCHITECTURE.md) owns the durable boundaries and invariants that this implementation is required to respect. Where an invariant is relevant here, it is linked rather than restated.
- [`docs/PROJECT_STRATEGY.md`](PROJECT_STRATEGY.md) owns product intent.
- [`docs/STATE.md`](STATE.md) owns current development state. This document deliberately contains no status, phase, or scheduling information.

Everything here was established by reading the source at the time of writing. Where the code contains a transitional or surprising arrangement, that is described as it is, not as it ought to be.

## Subsystems

| File | Covers | Former § |
|------|--------|----------|
| [`platform-and-startup.md`](implementation/platform-and-startup.md) | Application model, development environment, Tauri shell, offline behaviour, startup, DEV scenario mounting | 1–2 |
| [`rendering-and-chrome.md`](implementation/rendering-and-chrome.md) | Per-frame control flow, `RenderPlan`, Canvas backend, chrome coordinate models and vertical layout | 3–5 |
| [`scene-and-layers.md`](implementation/scene-and-layers.md) | Layer contract, registry and factory, default stack, what each layer does | 6 |
| [`camera-and-tracking.md`](implementation/camera-and-tracking.md) | Zoom, pan, scene reference frame, tracking targets and modes | 6 |
| [`illumination.md`](implementation/illumination.md) | Day/night raster, moonlight, emissive lights, overlay readability | 6 |
| [`eclipses.md`](implementation/eclipses.md) | Solar and lunar eclipse geometry, footprints, forecast, circumstances, beam, configuration | 6 |
| [`astronomical-events.md`](implementation/astronomical-events.md) | Seasons, supermoons, conjunctions: how they are found, played, listed, and announced | — |
| [`configuration-and-ui.md`](implementation/configuration-and-ui.md) | Config documents, storage keys, commit lifecycle, registry rebuilds, normalization, Config panel, event playback | 7, 11 |
| [`time.md`](implementation/time.md) | Canonical instant, demo time, civil time | 8 |
| [`dynamic-data.md`](implementation/dynamic-data.md) | Live acquisition, store, resolution; clouds, earthquakes, ISS | 9 |
| [`maps.md`](implementation/maps.md) | Base-map catalog and substrates | 10 |

This was one numbered document until LIB-095. "Implementation §N" in an older work item or spec refers to the last column; §12–14 are the sections below.

## Areas requiring care

Not a defect list. These are places where the code is doing something subtle for a reason, and where an ordinary-looking change is likely to be wrong.

**`src/renderer/displayChrome.ts` (~1,900 lines).** Two coordinate models coexist ([chrome coordinate model](implementation/rendering-and-chrome.md#chrome-coordinate-model)). The band-height fixed-point solve has two documented traps: the seed must not come from the circle stack, and the loop must converge on intrinsic height rather than row height. Seam wrapping must be applied to anything that can straddle the antimeridian. A change that "simplifies" any of these will produce output that looks nearly right and is wrong.

**`src/renderer/illuminationShading.ts`.** The twilight field is continuous, and its constants have been tuned iteratively against visual review (Gaussian sigma for anchor-colour coupling, cooler civil-to-astronomical progression, a capped atmospheric-tint budget, a softened day-side envelope below the daylight-clear cutoff). The constants are interdependent — the tint cap only makes sense against the current sigma and anchor colours. Changing one in isolation shifts the terminator's appearance globally, and the screenshot baselines will report that it moved, not whether it is better. Treat this file as tuned, and change it only with visual review.

**Config normalization and layer construction.** Normalization is idempotent and runs on both sides of every update. Layers keep the values they were built with; the registry is rebuilt exactly when the resolved layer plan changes, so configuration must reach a layer only through `planSceneLayers` ([ADR 0038](decisions/0038-layer-plans-decide-registry-rebuilds.md)). A layer that reads configuration any other way will show stale values.

**Illumination resource realization.** The illumination field is computed on the CPU per frame and emitted as one `rasterPatch`. Emissive sampling decodes a bundled raster; cloud participation decodes a JPEG during materialization, outside the frame. The gamma raster cache is keyed on URL, natural dimensions, and gamma. Work added to this path is per-frame, per-texel work — it is the easiest place in the codebase to destroy the frame rate.

**Backend layer-type dispatch.** The Canvas backend routes by `LayerType`. A missing dispatch arm is silent: the layer computes state, emits nothing, and nothing appears. A new layer type needs a dispatch arm and a test at the backend boundary.


## Module map

| Path | Responsibility |
|------|----------------|
| `src/main.tsx`, `src/App.tsx` | Entry point and application shell: React state, configuration commits, page layout |
| `src/dev/` | Development-only visual-scenario registry and process-local session (not a product subsystem) |
| `src/app/` | Runtime session, product clock, frame, canvas session, map view and pointer input, bootstrap (registry construction), render bridge, config commit path, demo playback, preset lifecycle |
| `src/config/` | Resolvers, defaults, catalogs (base map, presentation), chrome and hour-marker configuration, semantic planning inputs |
| `src/config/v2/` | `LibrationConfigV2`, `SceneConfig`, normalization, `localStorage` persistence, user presets |
| `src/core/` | Product logic independent of rendering: time and civil projection, live-enough product-time policy, solar and lunar geometry, eclipse authority and Besselian geography, projection maths, illumination policies, overlay-readability frame, substrate lift model |
| `src/layers/` | Layer contracts, registry, factory, and one module per layer with its payload type |
| `src/lifecycle/` | Dynamic data: contracts, store, manager, resolver, acquisition (live HTTP and fixture), source catalogs, materializers, app-shell host |
| `src/renderer/` | Chrome layout and rendering, illumination sampling, realization adapters, scene viewport layout, backend interface |
| `src/renderer/renderPlan/` | `RenderPlan` types, the Canvas executor, and one plan builder per product concern |
| `src/renderer/canvas/` | Canvas-specific bridges: fonts, paint, paths, gamma raster cache |
| `src/glyphs/` | Procedural glyph geometry for hour markers |
| `src/typography/` | Font descriptors, metrics, ink measurement |
| `src/color/` | Colour space helpers |
| `src/components/config/` | Configuration panel shell, tab strip, and the six tab implementations |
| `src/assets/` | Bundled catalogs (base maps, emissive composition, solar and lunar eclipse authority) and the generated font manifest |
| `src/data/` | Static reference data (cities) |
| `tools/` | `maps:prep`, `maps:repair-corner`, `fonts:prep`, and `eclipse:prep` asset preparation; `tools/dev/` (container image); `tools/visual/` (headless capture harness and pixel diff) |
| `dev` | Development entry point: runs every toolchain command in the container |
| `src-tauri/` | Tauri desktop shell (present, not load-bearing) |

Tests are colocated as `*.test.ts` / `*.test.tsx` next to the modules they cover.


## Where to read next

- [`ARCHITECTURE.md`](../ARCHITECTURE.md) — the boundaries and invariants this implementation must preserve.
- [`docs/VISUAL_VERIFICATION.md`](VISUAL_VERIFICATION.md) — visual verification procedure and scenario catalog.
- [`docs/decisions/`](decisions/) — why the durable choices were made.
- [`docs/PROJECT_STRATEGY.md`](PROJECT_STRATEGY.md) — what the product is for.
- [`docs/specs/scene/dynamic-data-lifecycle.md`](specs/scene/dynamic-data-lifecycle.md) — the dynamic-data contract in full.
- [`docs/specs/scene/eclipse-system.md`](specs/scene/eclipse-system.md) — Eclipse System architecture; E1–E6 are production. Remaining eclipse ideas stay unapproved in [`docs/FUTURE_FEATURES.md`](FUTURE_FEATURES.md).
- [`docs/specs/scene/camera-and-reference-frame.md`](specs/scene/camera-and-reference-frame.md) — scene camera and map reference frame; zoom (LIB-080), pan (LIB-081), Earth-fixed identity (LIB-082), Moon longitude-lock (LIB-083), Moon position-lock (LIB-084), Sun anchoring (LIB-085), the shared anchored production model (LIB-086), position-lock automatic cover zoom (LIB-087), the trackable-map-object target identity (LIB-088), ISS tracking (LIB-089), Tracking target + Tracking mode (LIB-090), click-to-track (LIB-091), city/planet tracking (LIB-092), and Galactic Center/Anticenter tracking (LIB-093) are implemented. A generic target picker remains unscoped.
- [`docs/maps/MAP_ASSET_SOURCES.md`](maps/MAP_ASSET_SOURCES.md) — asset provenance and licensing.
- [`docs/history/`](history/) — how the system was built, for when the *why* is not in the code.
