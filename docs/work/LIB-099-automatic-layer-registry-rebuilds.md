# LIB-099 — Automatic layer registry rebuilds

| Field | Value |
|-------|-------|
| ID | LIB-099 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Decide layer rebuilds from what layers actually receive, so a layer can no longer keep stale settings because a hand-written comparison missed a field. First of five items in phase 2, structural debt.

## Scope

**In**

- A plain-data layer plan, creators that see only their spec, and plan comparison in the commit path.
- The Milky Way layer's stale reference city and time zone, found while reading the predicates.

**Out**

- The legacy layer flags (LIB-100) and file splits (LIB-101 to LIB-103).

## Approach

[ADR 0038](../decisions/0038-layer-plans-decide-registry-rebuilds.md).

## Acceptance criteria

- With the Milky Way on and the Moon off, moving the reference city or changing the reference time zone rebuilds the layers.
- No field-by-field rebuild comparison remains in `workingV2Commit.ts`.
- A test fails if a layer module other than the plan reads configuration documents.
- Every committed baseline is unchanged.

## Completion record

**Summary** — `sceneOverlayLayerFactory.ts` became `sceneLayerPlan.ts` (configuration to plain-data specs) and `sceneLayerCreators.ts` (specs to layers). The commit path compares plans; the field-by-field predicates are deleted. The predicate tests moved to `sceneLayerPlan.test.ts` as plan tests.

Two expectations changed on purpose. A change to a disabled layer, or to the global readability scale (applied every frame by the shell), no longer rebuilds. Tests that edited a disabled row now enable it first.

**Verification** — The two Milky Way tests failed before the change and pass after it. `./dev check`: exit 0, 287 files / 2884 tests, build, baselines 27/27.

**Visual** — All 27 baselines are pixel-identical. The Milky Way fix is covered by unit tests, not a capture.
