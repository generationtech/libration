# LIB-109 — Remove the miscredited map and clear the phone layout

| Field | Value |
|-------|-------|
| ID | LIB-109 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |
| Branch | `claude-era-visual-refinement` |

## Objective

[LIB-108](LIB-108-visual-refinement-follow-up.md) found two faults it did not fix. The owner asked for both to be fixed.

## Scope

**In**

- "World topography (Natural Earth)", which is a copy of NASA's October Blue Marble image under the wrong credit.
- On a phone, the eclipse panel covering the map and the toolbar covering the clock.

**Out**

- Merging the branch into `claude-era`, which is the owner's decision.
- Touch gestures and a phone layout for Config.

## Approach

- **Map.** Remove the family and its two files. Keep its id as a resolver alias for Blue Marble topography with bathymetry, the family it was copied from ([ADR 0003](../decisions/0003-bundled-base-map-catalog-with-durable-family-ids.md)).
- **Toolbar.** Up to 48rem wide it moves to the top of the map. The height of the top band is only known to the frame, so the frame reports it and CSS uses it.
- **Eclipse panel.** On a phone-sized screen it starts closed, as its button.

## Acceptance criteria

- No shipped map carries a wrong credit, and a saved choice of the removed map still shows a map.
- At 390×844 nothing covers the clock or the map until the eclipse button is pressed; at 844×390 the panel starts closed.
- Wide-screen baselines are unchanged, and `./dev check` passes.

## Completion record

**Summary**

- Map: ten families ship instead of eleven, and the build is 3.7 MB smaller. The removed raster was compared with the October image first: every pixel was identical. Someone who had saved it now sees Blue Marble for the current month, not always October.
- Phone: the toolbar sits at the top of the map, and the eclipse panel starts as its button in the corner.

**Verification** — `./dev tsc`, 2982 tests, the production build, 27/27 baselines unchanged, and the frame budget 4/4.

**Visual** — 390×844 with the panel closed and open, and 844×390.

**Not verified** — a real phone; the removed map id in a browser, which only resolver tests cover.

**Discovered**

- Once opened on a phone held upright, the eclipse panel still covers the clock until it is hidden.
