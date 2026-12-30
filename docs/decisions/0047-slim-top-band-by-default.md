# ADR 0047 — The top band is slim by default, and the full one is a setting

Status: superseded by [0048](0048-ticks-in-the-hour-row.md) (2026-12-30). The slim default and the full style as a setting stand; the ruler design does not.

## Context

The top band took 94 px of a 1080 px screen for three stacked rows with their own backgrounds. The owner found it too dominant, and asked for its parts to be merged into something quieter that keeps the essence of what they say, not only for smaller text.

Four designs were drawn over the real map: a slim ruler with the zone letters in the map; hours floating with no band at all; hours written inside the ruler; and a band tinted by daylight. Floating hours could not be read over Arctic ice. The needle ran through hours written inside the ruler. A daylight tint did not line up with the Sun on the map, because the band shows civil time.

## Decision

- The default is the slim ruler: hours and ticks on the edge of the map, in about a third of the height.
- Each part that went is carried by something already there. Brightness tells day from night in place of the boxed 12s. The date at midnight shows where the day changes. Fine ticks appear only around the needle.
- The zone letters lie over the map and reserve no height, because they name map columns.
- The full band stays, unchanged, as the other style. Its styling settings apply only to it, and the panel says so.
- Setups saved before this get the slim band, because a missing style means the default.
- Each style has its own size, so switching back restores the full band as it was.

## Consequences

- The map gains the height the band gave up.
- Anyone who had styled the full band sees the slim one until they choose Full. Their styling is kept.
- Two drawings of the band have to be kept working. They share the time and longitude math, not the drawing.
- The band still reserves its height before the scene viewport. Only the letters overlap the map.
