# LIB-107 — Refine the look of the whole product

| Field | Value |
|-------|-------|
| ID | LIB-107 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |
| Branch | `claude-era-visual-refinement` |

## Objective

The owner finds the current presentation sterile and amateurish, and wants one refined enough to hang on a wall on a large screen, including the controls. This is an exploration on its own branch; `claude-era` keeps the current look until the owner decides.

## What is wrong now

- The default map is a 1280-pixel image with a double graticule and a black frame drawn into it. It is blurred on every modern screen.
- Night is a pale teal wash. Land stays fully readable, and city lights barely show, so the picture has no depth.
- The top band is saturated navy and teal blocks with bold system-font numerals and heavy ticks. It competes with the map.
- The clock is the smallest thing on the screen.
- Text and controls are capped in pixels, so on a 4K wall everything but the map shrinks.
- The controls are separate white pills over the map, and the panel is a translucent light sheet with wrapped tabs and long explanatory prose. The style sheet still contains the Vite template's.

## Direction

An observatory instrument: a quiet dark surround, one good photograph of the Earth, and thin, exact type. The rules are in [ADR 0041](../decisions/0041-visual-language.md).

## Scope

**In** — default base map; night, twilight, and city lights; graticule; a bundled typeface; the top band; the clock readout; pins and labels; the controls, the configuration panel, and the information panels; one layout at every screen size.

**Out** — new features; the meaning or position of anything on the map; eclipse and Milky Way artwork beyond what the new surroundings require.

## Acceptance criteria

- At 1920×1080 and 3840×2160 the composition is the same.
- City lights and the terminator are the most striking things on the map, and day-side land and sea separate at a glance.
- One accent colour, one display face, one text face.
- `./dev check` passes, including the frame budget. Every changed baseline has been looked at.
- Stored documents that name an older map or font still show it.

## Completion record

**Summary** — four commits.

- One layout at every screen size: the scene is composed for 1920×1080 and scaled as a whole.
- Blue Marble with topography is the default map; deep night, blue twilight, and city lights at full resolution.
- Jost on dark surfaces for the top band and the clock, one brass accent, finer graticule and markers.
- The controls: one toolbar that fades when left alone, a dark configuration panel with one row style, switches, grouped layers and much shorter notes, an eclipse panel without its repeated rows, and all of it scaling with the screen. The Vite template's styles and icons are gone.

**Verification** — `./dev tsc`, 2956 tests, the production build, 27/27 baselines, and the frame budget. New tests cover the root scale and the idle timer.

**Visual** — all 27 baselines looked at after each step. Every configuration tab and topic at 1920 wide, though the longest topics were not scrolled to the end; an eclipse at 3840×2160; and a 390-pixel phone. The idle state was only confirmed by its class name here; it was looked at in [LIB-108](LIB-108-visual-refinement-follow-up.md).

**Not verified** — a real wall display, viewing distance, any browser other than Chromium, and a touch screen.

**Discovered** — the first, second, third, and fifth were fixed in [LIB-108](LIB-108-visual-refinement-follow-up.md).

- NASA's Blue Marble source images have a pale fleck at the top-right corner. Removing it means re-encoding the set.
- On a phone-width screen the hour numbers overlap. They already did before this work.
- A stored configuration keeps its old map and top-band settings, and there is no control to return to the factory look.
- `earthquakeMarkerHover.test.ts` has a 20 ms wall-clock limit and can fail when the machine is busy: it did once with a build running beside it (21.5 ms), and passed alone.
- Labels in the Chrome topics ("24-hour indicator entries", "Realization") are still developer language.
