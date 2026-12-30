# ADR 0052 — Clocks at sea follow the date line

Status: accepted (2026-12-30). Amends [ADR 0046](0046-bundled-time-zone-grid.md).

## Context

ADR 0046 gave a place at sea the whole hour nearest its longitude, which puts the change of date on 180° throughout. The date line as it is usually drawn leaves 180° to keep Kiribati, Tokelau, Samoa, and Tonga on the date of Asia, and the Aleutians on that of America. Once zones and dates are drawn, the plain rule would ring every one of those islands with a line of its own.

## Decision

- At sea, take the whole hour nearest the longitude, counted from the side of the usual date line the place is on, up to UTC+14 and down to UTC−12.
- Keep that line as a few corners in code, from Natural Earth (public domain). It is a custom, not a treaty, so more detail would claim more than is known.
- South of 60° S, a place no zone claims has no clock.
- The map of lines and the clicked place use the same rule, so they cannot disagree.
- The map of lines is made from the bundled grid, not from the source again, so both have the same borders. It is under the ODbL like the grid.

## Consequences

- Between 180° and about 150° W, ships are shown a day ahead of what the plain rule gives.
- The line is today's. Before Kiribati (1995) and Samoa (2011) changed sides, their islands show as exceptions in the sea around them.
- Changing the grid means making the map of lines again.
