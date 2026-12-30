# LIB-114 — A lunar locus that can be seen

| Field | Value |
|-------|-------|
| ID | LIB-114 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

The owner enabled the lunar locus in Config and saw no path. It was drawn, in near-black at half strength over a dark map. Make it visible.

## Scope

**In**

- The default lunar locus color, and saved configurations that hold the old default.

**Out**

- The figure's geometry, line width, and opacity, which are unchanged.

## Approach

The default `#1c2638` was chosen to match the Moon's unlit disc. The map is darker since LIB-107, and the color was not revisited. The new default is `#c5d4e8`, the silver the libration mark already uses; [ADR 0041](../decisions/0041-visual-language.md) says the Moon is silver.

A scene writes its colors out in full when saved, so a new default alone would not reach anyone's existing setup. When a configuration loads, a saved `#1c2638` becomes the current default. The cost: someone who picks exactly that color gets silver after a reload. Any other color is kept.

## Acceptance criteria

- Ticking Lunar locus in Config shows a path that is plain over ocean and at night.
- A configuration saved with the old default shows the same.
- A color the user chose is kept.

## Completion record

**Summary** — new default color, a load-time replacement of the old one, and tests for both.

**Verification** — Type-check and production build clean; 3045 of 3045 tests; baselines 28 of 28 match after accepting `lunar-locus`, the only one that changed (1753 px). Frame budget: the first run, straight after the tests with the machine loaded, had two of five over; a second run was 5 of 5 at the usual figures (4.2, 7.1, 10.0, 28.1, 54.8 ms). Neither failing scenario draws the locus.

**Visual** — Reproduced by ticking the checkbox in the ordinary app at the current time: the path was drawn but barely distinguishable. After the change, captured with the old color placed in saved storage, with the Moon over the Pacific, Africa at night, Africa by day, and the Indian Ocean. The path is plain in all but one; over the bright daytime Sahara it is soft but can be followed, as is the solar analemma.

**Discovered, not done** — The `lunar-locus` baseline passed throughout, because it was accepted with the path already faint. The checklist now says to look for the figure itself.
