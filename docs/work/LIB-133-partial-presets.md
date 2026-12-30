# LIB-133 — Presets that hold part of the settings

| Field | Value |
|-------|-------|
| ID | LIB-133 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

A saved configuration replaces everything, so a look cannot be kept apart from a place. Presets now hold only chosen parts of the settings and can be used one on top of another. A few come with the program.

## Scope

**In** — choosing which parts a preset holds; using presets in any order, the last one winning; seeing which are in use; renaming, updating, and deleting; presets that come with Libration, the factory look among them; reading what earlier builds saved.

**Out** — saving a list of presets as a stack: saving the combined result does the same. Files are LIB-134.

## Approach

[ADR 0051](../decisions/0051-presets-hold-parts-of-the-settings.md).

## Verification

- Unit tests for the parts, the built-in presets, migration, and storage; component tests for the section.
- Each built-in preset captured and inspected.

## Completion record

## Completion record

- Settings are divided into seven parts (`configParts.ts`); a preset holds the ones chosen for it. Six presets come with Libration: Factory look, Quiet map, Sun and Moon, Night sky, Live Earth, and Large text.
- The General tab lists both kinds, says which are in use, and lets saved ones be updated, renamed, and deleted, with a way to put the last one back. "Saved configurations", "Factory look", and "Format version" are gone from it.
- Night sky turns on the five bright planets when no planet is on. Every planet is off at first, so the planets layer alone would have been empty.
- Removed the four unreachable configurations in `displayPresets.ts`.

**Evidence** — type-check and build clean; 3280 tests pass; 30 of 30 baselines match, none changed. Captured and inspected: the General tab, Quiet map, Sun and Moon, Night sky, and Large text at 1600×900, and saving and renaming at 390×844.

**Not verified** — Live Earth was not captured, since a scenario has no live data; its layers are covered by a test. Presets saved by a real earlier build were not read in a browser, only in a test. The frame budget is run at the end of the phase.

**Found, not done** — switching on Planets under Layers shows nothing until a planet is chosen under Space objects.
