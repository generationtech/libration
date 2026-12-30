# LIB-123 — Perigee, apogee, and nodes

| Field | Value |
|-------|-------|
| ID | LIB-123 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Say how far the Moon is and when it is next nearest, farthest, and crossing the Earth's orbital plane, and show on the map why eclipses happen where they do. Last item of phase 7 of the [plan](../ROADMAP.md#planned-phases).

## Scope

**In**

- In the sky panel: the Moon's distance, apparent size, and whether it is coming closer; the next perigee, apogee, and both nodes; the eclipse at a node, or how far the Sun is from it.
- On the lunar locus: a mark at each coming node, with its eclipse. A switch, on by default, since the locus itself is optional.

**Out**

- Changing the size of the Moon glyph with distance.
- "Supermoon" and "Micromoon". They need a definition first.
- Standstill envelopes.

## Approach

`src/core/lunarOrbit.ts` finds the events with astronomy-engine and keeps each answer until its first event passes, so a frame does not search. Eclipses come from the bundled authority (ADR 0008), so a node never names one the rest of the map does not know.

A node is a time, and the locus is a line through times, so the mark goes where the Moon will stand on that line then. The two marks are the two crossings that make eclipses possible, which is the relationship the map is meant to explain.

The panel shows the orbit even without a reference city, since it is the same everywhere.

## Acceptance criteria

- Times and distances agree with published tables, and the panel claims no more precision than they support.
- Every eclipse of twenty years falls on exactly one passage of a node.
- Marks stay on the line and in the view, at major and minor standstill and on a phone.

## Completion record

**Accuracy.** Against Espenak's tables for 2026 (astropixels.com): nodes within 2 minutes, perigees and apogees within 9 minutes and 14 km. The panel therefore gives times to the hour and distances to 100 km. A test finds every eclipse of twenty years with astronomy-engine and meets each once among the nodes, whose eclipses come from the bundled authority.

**Gate** (2026-12-30): type-check and build clean; 3168 of 3168 tests; 28 of 29 baselines unchanged; frame budget 5 of 5. `lunar-locus` changed by 2246 pixels, all within the box around the two marks and their names; looked at and accepted.

**Looked at.** The locus at 1280×720 at three epochs and at 390×844; the panel at 390×844, 844×390, 1366×768, and measured at 1920×1080. At March 2025 the marks name the solar eclipse of the 29th and the lunar eclipse of the 14th.

**Known limits**

- Near minor standstill the nodes can fall almost together on the equator. Both names stay readable, but they sit on the grid line and one can cross the Sun marker.
- On a phone held sideways the orbit section has to be scrolled to.
- Outside 1900 to 2100 no node names an eclipse, as nowhere else on the map does.

**Not verified.** The panel without a reference city and the new Config checkbox were tested, not looked at. The frame budget has no scenario with the locus on.
