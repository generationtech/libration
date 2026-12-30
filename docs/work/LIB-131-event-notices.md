# LIB-131 — Announce seasons, supermoons, and conjunctions

| Field | Value |
|-------|-------|
| ID | LIB-131 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The lines above the clock that announce eclipses also announce solstices, equinoxes, supermoons, and conjunctions.

## Scope

**In** — a line from a day before the event until six hours after it, following the time shown; one switch in Config, on by default.

**Out** — a switch for each kind; changes to how eclipses and the Milky Way are announced.

## Verification

- Unit tests for the window, the wording, the order among other notices, and the saved switch.
- Captured and inspected with a season, and with an eclipse and a supermoon at once.

## Completion record

**Summary.** Solstices, equinoxes, supermoons, and conjunctions get a line above the date from a day before until six hours after. One that has passed gives way to anything still to come. "Tomorrow" in these lines and in the event browser goes by the calendar of the display zone.

**Verification** (2026-12-30). Type-check and build clean; 3259 of 3259 tests. Six baselines changed, only by the new line, and were updated; 30 of 30 match since. Frame budget 5 of 5, once another program had stopped using most of the processor; a run during that failed four of five.

**Visual.** The lines in all six, among them an eclipse with a supermoon, the pair again at 390×844, and the setting in Config.

**Found, not changed.** Eclipse and Milky Way lines still say "tomorrow" by the UTC calendar, so an eclipse later the same evening can be called tomorrow.

**Not verified.** A real phone.
