# LIB-135 — Search the settings

| Field | Value |
|-------|-------|
| ID | LIB-135 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

The panel has six tabs, three of them with topics of their own. A search finds a setting by a word and goes to it.

## Scope

**In** — a search field in the panel, the `/` key, results that say where each setting is, and going to one with the row marked.

**Out** — changing a setting from the results; searching cities or presets by name.

## Approach

The index is read from the panel itself: every tab and topic is rendered out of sight and its labels, headings, hints, and choices are collected. A list kept by hand would go stale with the first new setting.

## Verification

- Unit tests for matching and ranking; a component test that every tab and topic is indexed and that a result leads to its row.
- Captures of results and of a found row, wide and narrow.
