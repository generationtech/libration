# LIB-101 — Split `sceneConfig.ts` into modules

| Field | Value |
|-------|-------|
| ID | LIB-101 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Give each part of the scene configuration its own module, so adding a layer's settings touches small files with one job. Third item of phase 2, structural debt.

## Scope

**In** — Moving code out of the 2,094-line `sceneConfig.ts`, and folding the repeated per-layer normalizers and row updates into one of each.

**Out** — Any change to stored data, defaults, or the names other modules import.

## Approach

`sceneConfig.ts` stays as the entry point, so its importers do not change. The implementation moves to `src/config/v2/scene/`. The ten chained source normalizers become one lookup by source, and the ten hand-written row updates become `mergeLayerParameters`.

## Acceptance criteria

- The entry point exports the same runtime names as before.
- The old and new modules return equal results for randomized input.
- `./dev check` passes with every baseline unchanged.

## Completion record

**Summary** — Eight focused modules plus a small guard, the largest 418 lines (the factory rows).

**Verification** — A temporary test loaded the previous file beside the new one: identical runtime export names, equal normalization, cloning, and reads over 6,000 randomized scenes (malformed values, unknown layers, mismatched source kinds), and equal results for 12,000 randomized edits. Removing one line of behaviour made it fail. The test and the old copy were then deleted. Type-check, 287 files / 2890 tests, and the production build pass.

**Visual** — All 27 baselines are pixel-identical.

**Discovered** — Nine other modules each define their own `isPlainObject`; left alone.
