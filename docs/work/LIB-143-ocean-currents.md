# LIB-143 — Ocean currents

| Field | Value |
|-------|-------|
| ID | LIB-143 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer of the currents at the surface of the sea. Last of the four "Earth" layers the owner asked for.

## Scope

**In** — lines along the mean flow with arrowheads, thicker where it is fast, colored by whether the water is warmer or colder than the sea is at that latitude, and names of the great currents. Two colors, thickness, and names can be set. Off by default. The credit is on the map.

**Out** — currents of the day or the season, movement, and currents below the surface.

## Approach

The annual means of NOAA's Global Drifter Program (Laurindo, Mariano, and Lumpkin, 2017; CC BY 4.0) come from buoys that drift with the water. The tool smooths them, and traces evenly spaced lines (Jobard and Lefer, 1997), fastest water first, down to 3.5 cm/s. The lines are bundled as ADR 0053 says, in the direction of the flow.

Names and their places are written by hand, and tested against the traced lines: a line must pass near each name, going the way that current is known to go.

## Acceptance criteria

- Known currents run the right way and have the right warmth, by test against the bundled file.
- Warm, cold, fast, and slow can be told apart by day and night.
- Names are clear of each other and of the clock.

## Completion record

- The layer `oceanCurrents` is off by default, with two colors, thickness, and names under Config → Layers → Earth. The credit is drawn on the map.
- The bundled file is 20 KB: 417 lines and 23 names. Five names have little room and show when zoomed in.
- Tests on that file check that each of the 23 named currents runs its known way where its name was put, and that 17 of them have their known warmth. The rest change along the way, and are not tested for it.
- The tool moves names off the lines and off each other, toward the sea. Its first version took 53 s; it now takes 4 s.
- New scenario and baseline `ocean-currents`. The 36 others are unchanged.
- Looked at: the whole world at 1920 × 1080 and 3840 × 2160, the Atlantic zoomed in, the settings, and together with the other three Earth layers and the time zones, whole and zoomed in on Asia. Three credits stand one under the other.
- The layer adds about 1 ms to a frame.
- Gate: type-check and build clean, 3425 tests, 37 of 37 baselines, frame budget 5 of 5.
- Not checked: with the map following an object, and with earthquakes on.

Found, and left out:

- Each layer keeps its own names apart, not those of other layers. With several on, names can overlap, such as "Australia" and "East Australian Current".
- The colors of warm currents and of plates that part are close. Arrowheads tell them apart, and both can be set.
