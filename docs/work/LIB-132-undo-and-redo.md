# LIB-132 — Undo and redo for settings

| Field | Value |
|-------|-------|
| ID | LIB-132 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Any change to the settings can be taken back and put in again, for as long as the page is open. The rest of phase 9 replaces many settings at once (presets, files, the first run), so this comes first.

## Scope

**In** — Undo and Redo buttons in the panel header; Ctrl+Z, Ctrl+Shift+Z, and Ctrl+Y with the panel open or closed; one slider drag is one step.

**Out** — keeping the steps after a reload; undoing the time shown, the map view, or the Sky panel, which are not settings.

## Approach

[ADR 0050](../decisions/0050-undo-reverses-the-settings-a-change-touched.md). `src/app/configHistory.ts` compares the documents before and after a commit. The Factory look section loses its own undo.

## Verification

- Unit tests for the history; app tests for the keys, the buttons, and the text-field exception.
- The panel header captured and inspected.

## Completion record

**Summary.** Undo and Redo stand in the panel header and answer to Ctrl+Z, Ctrl+Shift+Z, and Ctrl+Y. A step holds only the settings a change touched. The Factory look's own undo is gone, since this one covers it.

**Verification** (2026-12-30). Type-check and build clean; 3267 of 3267 tests; 30 of 30 baselines match, none changed. The header was captured and inspected.

**Not verified.** The Mac's Command key, which is handled but was not pressed on one.
