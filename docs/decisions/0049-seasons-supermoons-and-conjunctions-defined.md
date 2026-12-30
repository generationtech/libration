# ADR 0049 — What counts as a season, a supermoon, and a conjunction

Status: accepted (2026-12-30).

## Context

Phase 8 lists astronomical events by name. Two of the names have no single accepted meaning. "Supermoon" is used with several thresholds. "Conjunction" can mean equal right ascension, equal ecliptic longitude, or the least separation, and most planetary conjunctions are either wide or hidden by the Sun. A list that shows them all says nothing about which are worth looking at.

## Decision

- **Seasons** are the two equinoxes and two solstices, named by month ("June solstice") because the season they begin depends on the hemisphere.
- **A supermoon** is a full Moon at 90 % or more of the way from its orbit's apogee distance to its perigee distance, using the nearest perigee and apogee. This is the rule in Fred Espenak's published tables, so our list agrees with the one most almanacs copy. A fixed distance limit was the alternative; it gives a different list in most years.
- **A conjunction** is the moment two of Mercury, Venus, Mars, Jupiter, and Saturn have their least apparent separation, when that is 3° or less and both are at least 12° from the Sun. Least separation is what a person sees. The Sun limit drops pairs that nobody can see without aid.
- Everything is worked out offline with `astronomy-engine`, geocentrically, for 1900 to 2100: the span of the eclipse catalog and of the time controls.
- Meetings of the Moon with planets, planets with stars, oppositions, and meteor showers are left out. The Moon passes every planet each month, which would bury the rest.

## Consequences

- There are 2 to 5 supermoons and usually 2 to 9 conjunctions a year.
- A conjunction that is wide or near the Sun is missing even if an almanac lists it.
- Events are kept by UTC calendar year. Working out a year takes about 30 ms, once.
- Changing a limit changes which events exist, and so what playback visits.
