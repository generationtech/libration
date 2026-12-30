# LIB-127 — Quieter defaults for the top band

| Field | Value |
|-------|-------|
| ID | LIB-127 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The owner set the defaults: zone letters off; hour marker size 1.2, 10 px above, and 5 px below.

## Scope

**In** — those four defaults. The `full-top-band` scenario turns the letters on, because it exists to show all three rows.

**Out** — setups already saved, which keep their own values.

## Completion record

**Summary.** The band is 26 px at 1080, from 43. The defaults are shared, so the full style starts with the same hours and no letters.

**Verification** (2026-12-30). Type-check and build clean; 3201 of 3201 tests, eight of them updated for the new defaults; baselines 30 of 30 after updating all; frame budget 5 of 5.

**Visual.** 1920×1080 and 390×844 in the slim style; 1920×1080 in the full one.

**Known limits.** At this size the current-time tick covers most of a single digit for the few minutes it is in front of it.

**Not verified.** A real wall display or phone.
