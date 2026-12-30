# LIB-129 — Play seasons, supermoons, and conjunctions

| Field | Value |
|-------|-------|
| ID | LIB-129 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Event playback visits the events of [LIB-128](LIB-128-astronomical-events.md) along with eclipses and Milky Way windows, each kind with its own switch.

## Scope

**In** — three more sources and switches. They are on for a new setup and for a saved one that played everything; a saved setup that had turned a type off gets them off.

**Out** — the event browser (LIB-130).

## Completion record

**Summary.** The three kinds join the one stream of [ADR 0020](../decisions/0020-event-playback-merges-enabled-domain-sources.md). The six switches in the panel are now one list.

**Verification** (2026-12-30). Type-check and build clean; 3230 of 3230 tests, four new; baselines 30 of 30. In the browser with only supermoons and conjunctions on, Start went to 22 January 2027 and Next to 20 February.

**Visual.** The panel at 1920×1080.

**Not verified.** The panel on a phone.
