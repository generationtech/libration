# LIB-097 — Remove the page margin around the canvas

| Field | Value |
|-------|-------|
| ID | LIB-097 |
| Status | active |
| Created | 2026-12-29 |
| Completed | |

## Objective

The document keeps the browser's default 8 px body margin, so the canvas is inset by a page-coloured border and the page overflows vertically. Remove it so the instrument fills the viewport.

## Scope

**In** — the body margin, and documentation that describes it.

**Out** — any change to chrome or scene layout rules. They already derive from the canvas size.

## Acceptance criteria

- At 1920×1080 the canvas is exactly 1920×1080 at (0, 0), and the document does not scroll.
- Every scenario still lays out correctly at the new size; no clipping, seam, or missing content.
- The Config panel and tracking controls are unaffected.
