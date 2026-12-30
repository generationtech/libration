# 0041 — Visual language: an observatory instrument

- **Status:** Accepted on `claude-era-visual-refinement`; the owner decides whether it becomes the product's
- **Date:** 2026-12-29
- **Work item:** [LIB-107](../work/LIB-107-visual-refinement.md)

## Context

Colours, type, and sizes had accumulated one feature at a time. Each was defensible; together they had no hierarchy. The product should be able to hang on a wall, which means being read from across a room and looked at for years.

## Decision

1. **The Earth is the only picture.** The default map is NASA's Blue Marble with topography and shaded sea floor, by month. Everything else is drawn as thinly as it can be and still be read.
2. **Surrounds are ink, not colour.** Chrome and panels are near-black blue. Panels separate by a small step in lightness, not by borders.
3. **One accent.** Brass marks the present moment, the Sun, and the selected control. The Moon is silver. Nothing else uses brass.
4. **Text is warm white in three strengths:** primary, secondary, and faint.
5. **Two typefaces, both bundled.** Jost, a geometric face in the tradition of instrument dials, for everything on the canvas and for headings; Instrument Sans for reading text in panels. Large type is light, small type is medium.
6. **Night is dark.** Land is only just visible at deep night so that city lights carry it. Twilight is blue, because ozone absorption makes it so, not because it is decorative.
7. **One composition at every size.** Layout is computed for a 1920×1080 screen and scaled up as a whole. Screens smaller than that keep the existing fluid rules.
8. **No glow, gradients, or effects for their own sake.** An effect stands for something physical or keeps text readable.

## Consequences

**Good.** New features have a palette and a hierarchy to fit into. A wall display needs no settings.

**Costs.** The bundle grows by about 330 KB of fonts. The default map loads an image of 1 to 2 MB instead of 200 KB. Anyone who liked the old look must choose the old map and the environment font themselves; both remain available.
