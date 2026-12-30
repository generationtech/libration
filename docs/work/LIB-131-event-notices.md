# LIB-131 — Announce seasons, supermoons, and conjunctions

| Field | Value |
|-------|-------|
| ID | LIB-131 |
| Status | active |
| Created | 2026-12-30 |

## Objective

The lines above the clock that announce eclipses also announce solstices, equinoxes, supermoons, and conjunctions.

## Scope

**In** — a line from a day before the event until six hours after it, following the time shown; one switch in Config, on by default.

**Out** — a switch for each kind; changes to how eclipses and the Milky Way are announced.

## Verification

- Unit tests for the window, the wording, the order among other notices, and the saved switch.
- Captured and inspected with a season, and with an eclipse and a supermoon at once.
