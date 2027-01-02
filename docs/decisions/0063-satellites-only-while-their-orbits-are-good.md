# ADR 0063 — Satellites are shown only while their orbits are good

Status: accepted (2027-01-01, [LIB-162](../work/LIB-162-more-spacecraft.md)). Follows [ADR 0045](0045-archives-followed-by-product-time.md) and [ADR 0055](0055-rain-and-snow-from-one-archive.md).

## Context

CelesTrak publishes the orbits of all known satellites, as measured in the last days, in files for single ones and for groups. It has none of earlier times for free use, and it turns away whoever asks for a file again before its next update, every two hours. Since July 2026 new objects have numbers that the two-line format cannot hold.

An orbit can be worked out for any time, but what comes out is wrong by a few kilometers after a day, and for a low satellite by hundreds or thousands after weeks, since air slows it and it is steered. Nothing in the numbers shows that.

## Decision

- **An orbit counts for 3 days before and after its measurement, and for 14 days above about 2,000 km.** Outside that the satellite is not drawn, and the settings say why. This holds for Demo time too: a wrong place is worse than none.
- **One archive for each group**, for the present as well, and only for groups that are on. Orbits are read again every 6 hours, as CSV. The guard that the ISS has, one request for a file in two hours, also after a reload or a refusal, holds for all.
- **The area is where the satellite is above the horizon**, by its height alone. Hills, light, and how bright it is do not count, so the settings say "above the horizon" and not "visible tonight".
- **Few are large, hundreds are small.** Tiangong, Hubble, and the clicked satellite have a path, an area, and a name. Of the others the areas are off until asked for.
- **One satellite, one mark**, though it may be in several groups. The ISS stays with its own layer, which reaches back to 1998 from another source.
- **Only Tiangong and Hubble can be followed.** A list of hundreds helps nobody.

## Consequences

- There are no satellites at past times, though the ISS has one. A source with a past would need an account.
- A satellite that is steered may be some way off until its next measurement.
- Docked ships are measured apart from their station. A ship within 25 km of it is taken to be docked.
- A group of thousands, such as Starlink, needs another way to draw and compute it.
