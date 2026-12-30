# 0038 — Layer plans decide registry rebuilds

- **Status:** Accepted
- **Date:** 2026-12-29
- **Work item:** [LIB-099](../work/LIB-099-automatic-layer-registry-rebuilds.md)

## Context

A layer reads its settings once, when it is constructed. Changing a setting therefore needs a new layer. The commit path decided when to rebuild with about 200 lines of hand-written comparisons listing the fields each layer was believed to capture.

Nothing tied that list to what the constructors actually read, so an omission produced a layer that kept old values until something unrelated forced a rebuild. It happened for ISS presentation (LIB-039), and again for the Milky Way layer, whose reference city and time zone were captured but not compared: with the Moon layer off, moving the reference city left the layer showing the old place, and changing the time zone left it stale in every case.

## Decision

1. **Configuration resolves to a layer plan.** `planSceneLayers(config)` returns one plain-data `{ kind, input }` spec per enabled layer, in composition order.
2. **Layers are built from their spec alone.** `createLayerFromSpec` and the creators it dispatches to do not read configuration documents. A test scans `src/layers/` for that.
3. **The registry is rebuilt exactly when the plan changes**, by deep comparison of the previous and next plans. There is no list of fields to maintain.
4. **A rebuild replaces the whole registry.** Reusing unchanged layers individually was not needed: construction is cheap and expensive geometry is cached outside the layers.

## Consequences

**Good.** What a layer captures and what is compared are the same data, so this class of stale layer cannot be reintroduced by forgetting a field. Edits that affect no enabled layer no longer rebuild; before, any scene-row change did.

**Costs.** Every commit resolves two plans and compares them, which is small next to normalizing the document. Plan inputs must stay plain data: no functions or class instances.
