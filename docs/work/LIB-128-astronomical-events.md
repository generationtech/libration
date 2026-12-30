# LIB-128 — Seasons, supermoons, and conjunctions

| Field | Value |
|-------|-------|
| ID | LIB-128 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Work out the equinoxes, solstices, supermoons, and close planetary conjunctions from 1900 to 2100, offline, as the base for the rest of phase 8.

## Scope

**In** — the calculation, its definitions ([ADR 0049](../decisions/0049-seasons-supermoons-and-conjunctions-defined.md)), and searches for the next and previous event.

**Out** — anything the user can see: LIB-129 to LIB-131. Moon and planet meetings, planets with stars, oppositions, and meteor showers.

## Completion record

**Summary.** `src/core/astronomicalEvents/astronomicalEvents.ts` gives a year's events in about 30 ms and keeps them.

**Verification** (2026-12-30). 25 new tests. Against published tables:

- Seasons 2025–2027 are within two minutes of the US Naval Observatory times.
- Every supermoon from 2023 to 2032 is on the date in Fred Espenak's table, with none extra. For 2023–2028 the relative distances also agree to three decimals.
- Venus and Jupiter on 9 June 2026 at 1.6° and Mars and Jupiter on 16 November 2026 at 1.2° agree with published guides, the second to within two minutes.

Type-check clean and the full suite passes. No pixels change.

**Not verified.** Published separations for conjunctions before 2026, and any event before 2023 or after 2032, were not compared with a source.
