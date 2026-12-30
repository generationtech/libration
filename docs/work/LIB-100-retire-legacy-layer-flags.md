# LIB-100 — Retire the legacy layer-flag surface

| Field | Value |
|-------|-------|
| ID | LIB-100 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Remove the second copy of layer on/off state. `scene.layers[].enabled` and `scene.baseMap.visible` are already authoritative, but every writer must also keep a flat `layers` record in step, and where they disagree the copy wins.

## Scope

**In**

- Remove `LayerEnableFlags`, `AppConfig.layers`, and `LibrationConfigV2.layers`; make `LibrationConfigV2.scene` required.
- Migrate stored documents and user presets that still carry `layers`.

**Out**

- Splitting `sceneConfig.ts` and `LayersTab.tsx` (LIB-101, LIB-102).

## Approach

[ADR 0039](../decisions/0039-scene-is-the-only-layer-enablement.md). Readers and writers use small helpers keyed by scene layer id. Migration happens once, where stored JSON is revived.

## Acceptance criteria

- No layer flags type or field remains in the source outside the stored-document migration.
- A stored document or user preset from an earlier build opens with the same layers on and off.
- Every committed baseline is unchanged.

## Completion record

**Summary** — The flat record, its type, and the code that kept it in step are gone. Every reader uses `isSceneLayerEnabled`, every writer `applyLayerEnablementToScene`. Stored documents and presets migrate in `reviveLibrationConfigV2FromUnknown`.

Three dynamic-layer tests passed only because of the old flags argument: their fixtures had no scene `version`, so normalization returned the factory scene and never reached the source id they were written to check. They now carry a version and do reach it.

**Verification** — Type-check, 287 files / 2890 tests, and the production build pass. New tests cover a stored document and a user preset with the old record, missing and malformed records, and the factory on/off set.

**Visual** — All 27 baselines are pixel-identical. Switching Grid off and Lunar locus on in the Config panel gives a pixel-identical page before and after the change. In ordinary startup the saved document no longer contains `layers`.

**Not verified** — A real browser profile saved by an earlier build; the migration is covered by unit tests.

**Discovered** — The factory base map image has a 15° graticule drawn into it, heavier than the Grid layer's own lines, so switching Grid off leaves grid lines on the map. This predates the change.
