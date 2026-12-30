# LIB-097 — Remove the page margin around the canvas

| Field | Value |
|-------|-------|
| ID | LIB-097 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

The document keeps the browser's default 8 px body margin, so the canvas is inset by a page-coloured border and the page overflows vertically. Remove it so the instrument fills the viewport.

## Scope

**In** — the body margin, and documentation that describes it.

**Out** — any change to chrome or scene layout rules. They already derive from the canvas size.

## Acceptance criteria

- At 1920×1080 the canvas is exactly 1920×1080 at (0, 0), and the document does not scroll.
- Every scenario still lays out correctly at the new size; no clipping, seam, or missing content.
- The Config panel and tracking controls are unaffected.

## Completion record

**Summary** — `body { margin: 0 }` in `src/App.css`. No layout code changed.

**Verification**

- `tsc` clean for `src` and `tools`; `vitest run` 287 files / 2879 tests passed; `vite build` succeeded. The working tree also held the unfinished LIB-098 tooling, which accounts for the one file and four tests more than LIB-096.

**Visual**

- Geometry at 1920×1080: canvas 1920×1080 at (0, 0); document scroll size 1920×1080, so nothing scrolls.
- Old rendering at 1920×1080 against the new one at 1904×1080, canvas only, so the map is the same size in both: 9 of 27 scenarios identical; the other 18 differ only inside a box at the lower right. In `solar-eclipse-2017` that box is the eclipse information panel, which is fixed to the viewport and so moved 8 px relative to the map. The other 17 were judged from their bounding boxes.
- `baseline` and `milky-way` with the Config panel open, at full size: chrome, map, panel, and tracking controls correct.
- All 27 scenarios on a reduced contact sheet: map and chrome reach every edge; no blank border, clipping, or missing content.

**Not verified** — the Tauri webview; viewports other than 1920×1080 and 1904×1080.
