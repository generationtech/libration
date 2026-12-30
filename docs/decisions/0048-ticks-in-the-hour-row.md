# ADR 0048 — The slim top band is the hour row with the ticks in it

Status: accepted (2026-12-30). Supersedes [0047](0047-slim-top-band-by-default.md).

## Context

ADR 0047 replaced the hour row with a new ruler. The owner turned that down: keep the hour tape, put the tick marks into it so that they appear only between the hour markers, and keep the larger tick for the current time. Large markers may hide ticks, and the current-time tick may pass in front of the numbers.

## Decision

- The slim band is the full band's own hour row, with its boxed 12s, marker styles, colors, and size setting. It is not a second drawing of the hours.
- Ticks stand in that row wherever no marker is drawn, centered on the numbers. Ticks standing on the bottom edge were tried and read as a separate scale.
- The present-time tick crosses the whole row in front of the hours, with a thinner dark edge than in the full band so that a number behind it can still be read.
- The hour marker size sets the height of the band. The slim band's own size setting is removed.
- From 0047 these stay: slim is the default, the full band is the other style, and the zone letters lie over the map without reserving height.
- From 0047 these go: hours fading with day and night, the date at midnight, and fine ticks only around the needle.

## Consequences

- At 1080 px high the band takes 43 px, where the full band takes 94.
- One size serves both styles, so changing it in one changes the other.
- Anything added to the hour row appears in both styles. A new kind of marker has to be measurable, or be given to `hourMarkerSpans` as a picture, or ticks will run through it.
