# LIB-135 — Search the settings

| Field | Value |
|-------|-------|
| ID | LIB-135 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The panel has six tabs, three of them with topics of their own. A search finds a setting by a word and goes to it.

## Scope

**In** — a search field in the panel, the `/` key, results that say where each setting is, and going to one with the row marked.

**Out** — changing a setting from the results; finding settings that another setting hides.

## Approach

The index is read from the panel itself: every tab and topic is rendered out of sight and its labels, headings, hints, and choices are collected. A list kept by hand would go stale with the first new setting.

## Verification

- Unit tests for matching and ranking; a component test that every tab and topic is indexed and that a result leads to its row.
- Captures of results and of a found row, wide and narrow.

## Completion record

## Completion record

- A search field sits above the tabs, and `/` opens the panel with it in use. Results give the setting's name and place, and the choice that matched when neither explains the result. Going to one opens its tab and topic, scrolls to it, marks it for a moment, and puts the focus on its control.
- The index is read from the rendered panel when the field gets the focus, so nothing is listed by hand. A test checks that every tab and topic is found.
- Changing the topic still scrolls its tab to the top; arriving on a topic no longer does.

**Evidence** — type-check and build clean; 30 of 30 baselines match, none changed (none has the panel open). 3296 tests pass. The first full run had one failure, in a test this change does not touch: `lunarEclipseVisibilityFootprint.test.ts` allows 200 ms of wall time and took 210 on a busy machine. In a browser, six searches each ended on the right row; captured and inspected at 1600×900 and 390×844. Building the index held the page for about 0.1 to 0.2 seconds, in the development build with software rendering.

**Not verified** — a screen reader; the production build's index time. The frame budget is run at the end of the phase.
