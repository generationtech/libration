# 0039 — The scene is the only record of layer enablement

- **Status:** Accepted
- **Date:** 2026-12-29
- **Work item:** [LIB-100](../work/LIB-100-retire-legacy-layer-flags.md)

## Context

Whether a layer is on was stored twice: in the scene (`scene.layers[].enabled`, `scene.baseMap.visible`) and in a flat `layers` record left over from before the scene model existed. The scene was documented as authoritative, but normalization let the flat record win when they disagreed. Every writer therefore had to update both, and a writer that updated only the scene had its change silently reverted.

## Decision

1. **The scene is the only record.** `LayerEnableFlags`, `AppConfig.layers`, and `LibrationConfigV2.layers` are removed, and `LibrationConfigV2.scene` is required.
2. **Two helpers read and write it.** `isSceneLayerEnabled(scene, id)` and `applyLayerEnablementToScene(scene, { id: on })`, keyed by scene layer id plus `baseMap`.
3. **Factory defaults live in one place**, the default stack rows. `buildDefaultSceneConfig(enablement?)` starts from them.
4. **Stored documents migrate when revived**, in `reviveLibrationConfigV2FromUnknown`, which serves both the working document and user presets. Flags in the old record are applied over the scene, because they won before; layers it does not mention keep the scene's state. The record is then dropped.
5. **`schemaVersion` stays 2.** The migration is recognised by the presence of the old field.

## Consequences

**Good.** A layer's state cannot disagree with itself, and switching a layer on is one write.

**Costs.** The migration is one way. A build from before this change rejects a document saved without `layers` and starts from its defaults, so running an old build and a new one on the same origin loses the saved configuration in the old one. Named presets and the current build are unaffected.
