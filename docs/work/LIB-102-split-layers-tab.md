# LIB-102 — Split `LayersTab.tsx` by topic

| Field | Value |
|-------|-------|
| ID | LIB-102 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Give each Layers topic its own module built from shared control rows, so a new setting is a few lines in one small file. Fourth item of phase 2, structural debt.

## Scope

**In** — The 1,812-line `LayersTab.tsx`, and the scene-update helper that six section files each defined for themselves.

**Out** — Wording, layout, or behaviour of the panel. Rewriting the section files (Eclipse, Milky Way, planets, ISS, earthquakes, weather) onto the shared rows.

## Approach

- `LayersTab.tsx` keeps the topic selector and chooses the topic; the topics move to `src/components/config/layersTopics/`.
- `ConfigFieldRows.tsx` holds the checkbox, select, colour, slider-with-number, and button rows.
- `sceneEdit.ts` holds the one way a panel edits the scene. A read-only panel has no editor, so its controls have no change handler.
- Base-map and overlay-readability edits move out of the component into `src/config/v2/scene/`, beside the other scene edits.

## Acceptance criteria

- Every topic renders the same as before, editable and read-only.
- Every control writes the same document as before.
- `./dev check` passes with every baseline unchanged.

## Completion record

**Summary** — `LayersTab.tsx` is 181 lines, the six topic modules are 47 to 179 lines, and the shared rows are 200. Astronomy paths used to render as two sibling blocks and is now one; the test id `layers-topic-astronomy-paths-style`, which nothing used, is gone.

**Verification** — A temporary test rendered the previous tab beside the new one: equal element trees for all ten topics across three configurations, three status states, and both editable and read-only, and equal documents after each of 1,866 driven edits, including empty, non-numeric, and out-of-range numbers. A planted fault made it fail. The test and the old copy were then deleted. Type-check, 287 files / 2890 tests, and the production build pass.

The comparison used the edited section files on both sides, so their change to the shared helper is covered by the existing tests, not by the comparison.

**Visual** — All 27 baselines are pixel-identical. The open panel on Illumination, Advanced, Astronomy paths, and Moon & libration is byte-identical to the previous commit.

**Discovered** — The section files repeat the same row markup and could move onto `ConfigFieldRows.tsx`; worth doing when one of them is next changed.
