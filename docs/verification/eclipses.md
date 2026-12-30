# Eclipses

Feature checklist for [visual verification](../VISUAL_VERIFICATION.md). Scenario ids are defined in [`scenarios.md`](scenarios.md); `http://localhost:1420/?scenario=<id>` below is `./dev shot <id>` in the harness.

## Reference-city eclipse circumstances (E4)

Existing eclipse scenarios accept optional DEV `observerCity=` (same catalog ids as LIB-011). Production reference-city resolution still uses chrome `displayTime.topBandAnchor`. Do not add a second observer control to the production bundle.

## Eclipse product polish (E6)

Reuse the existing eclipse catalog. Do not add a second scenario family for labels, event information, or styling.

## Eclipse reconciliation (LIB-020)

## Lunar eclipse visual reconciliation (LIB-021)

When inspecting the post-LIB-020 visual reconciliation:

- Confirm Layers during `lunar-eclipse-forecast-total` or `lunar-eclipse-total` contains only controls and helper copy — no Event / Date / Greatest eclipse / magnitude readout rows.
- Confirm Event information ON shows a compact lower-right map panel; OFF removes it. Labels and persistent status stay independent.
- Confirm the panel does not overlap the lower-left HUD. When Config is open, the panel sits left of the Config shell.
- Confirm `lunar-eclipse-total&eclipsePhase=pre` is an ordinary near-full Moon; `penumbral` is a soft one-sided darkening; `partial` keeps a bright uneclipsed region with a curved umbral bite; `total` is restrained red/brown with readable libration; `egress` restores.
- Confirm night-side moonlight does not brighten when the eclipse begins; totality is darker than pre-eclipse; there is no terrestrial Moon-visible fill lifting or darkening a hemisphere.
- Confirm `Total lunar eclipse` map text does not run through the Moon glyph/halo, and that Event labels OFF still removes it.

When inspecting the post-E6 reconciliation:

- Confirm Event labels OFF removes on-map eclipse text immediately on a solar forecast scene and a lunar forecast scene; Event information and Persistent eclipse status may remain.
- Confirm Event information OFF hides the inspectable panel while labels and persistent status follow their own toggles.
- Confirm Persistent eclipse status OFF removes the lower-left contextual row and restores the ordinary two-line date/time spacing.
- Confirm the eclipse status row sits below date/time with a clear gap for short (`Eclipse · Partial 89%`), medium (`Lunar eclipse · Total · visible`), and long (`Eclipse not visible from Knoxville`) copy.
- Confirm factory/reset Solar and Lunar masters are checked, and an ordinary no-event date stays clean.
- Confirm `lunar-eclipse-forecast-total` then `observerCity=tokyo`: global Moon presentation unchanged; local status says not visible.
- Confirm forecast → active by jumping to `lunar-eclipse-total`: Earth-shadow and alignment appear; the GE forecast region is replaced by live geometry.

When inspecting E6:

- Confirm `baseline` (ordinary supported date, factory eclipse masters on) has no eclipse geography, no empty chrome, and no empty event panel.
- Confirm the 2024-04-08 workflow: outside the 7-day horizon → no solar effects; `solar-eclipse-forecast` → corridor + event information + Knoxville partial; `solar-eclipse-total` → live footprint + corridor context + alignment + label; after last contact → no stale event UI.
- Confirm `lunar-eclipse-total` then `observerCity=tokyo`: global Moon treatment unchanged; local status becomes not visible.
- Confirm `solar-eclipse-forecast-multiple`: multiple restrained corridors, nearest event emphasized, one primary label.
- Confirm product UTC outside 1900–2100 shows “Eclipse data unavailable outside 1900–2100.” when Solar or Lunar eclipses are enabled, and does not imply that no eclipse exists.
- Confirm Layers groups disable child controls when the parent is off, and that forecast corridor/partial disable when the horizon is Live only.
- Confirm hybrid events say Hybrid solar eclipse and penumbral events say Penumbral lunar eclipse.

## Eclipse presentation semantics + label placement (LIB-042)

Use `?scenario=solar-eclipse-2017` (7-day horizon) plus `eclipseStation=`. The 2017 showcase still defaults Event labels **OFF**; turn Event labels ON to inspect map text.

When inspecting:

- Confirm HUD, placard, and map label tell one story with different verbosity. HUD is local/reference-city. Placard distinguishes global vs local. Map label is global identity plus `upcoming` or `active` only.
- Confirm upcoming (`eclipseStation=upcoming`, 14:51Z / ~10:51 AM Knoxville): HUD `Eclipse · Partial 99.8% · begins 1:04 PM` (not `Partial 100%`, not a vague `in 50m` when C1 is known). Placard: heading “Total solar eclipse” with the time until it (`In …`) beneath; Forecast path; **no** Current shadow row. Knoxville Local type Partial. Map: `Total solar eclipse · upcoming` near the Sun/Moon cluster, on the side opposite the US corridor, not printed on the path.
- Confirm early central (`earlyCentral`, 16:58Z / 12:58 PM): map `Total solar eclipse · active`; HUD still local Partial 99.8% with `max 2:34 PM`; placard “Happening now” with Current shadow appropriate to the live umbra.
- Confirm GE (`ge`, 18:25:29.700Z / 2:25 PM): placard Current shadow Totality (central shadow); Knoxville Local type Partial; HUD `Eclipse · Partial 99.8% · max 2:34 PM`; map `Total solar eclipse · active` next to the Pacific glyph, opposite the corridor.
- Confirm late central (`lateCentral`, 18:48:44Z / 2:48 PM): HUD `ends 3:58 PM`; map still `· active`; path/marker/beam remain readable.
- Confirm after (`after`, 21:10Z): geography gone; no `· ended` map label; HUD eclipse row gone.
- Confirm `observerCity=tokyo` at GE: HUD `Eclipse not visible from Tokyo`; placard local not-visible; global event/path/lifecycle unchanged.
- Confirm Event labels OFF removes map text while HUD/placard stay. Event information OFF hides the placard while HUD/map label stay. Persistent eclipse status OFF removes the HUD row while placard/map label stay.
- Confirm `solar-eclipse-dateline`: label stays with the glyph cluster; no opposite-hemisphere jump from ±180°.
- Confirm `solar-eclipse-partial`: `Partial solar eclipse · active` near the glyph; no fabricated central corridor.
- Confirm `lunar-eclipse-forecast-total` / `lunar-eclipse-total`: `Total lunar eclipse · upcoming` / `· active` near the Moon glyph; HUD remains lunar wording; do not apply solar path-opposite placement.

## Lunar eclipse presentation (LIB-043 / LIB-044 / LIB-046)

Use `?scenario=lunar-eclipse-2029` plus `eclipseStation=`. Preserve world framing and config across stations.

Stations (product UTC): upcoming `2029-06-25T18:00:00.000Z`; pre-active `2029-06-26T00:29:32.000Z`; early `00:50:00.000Z`; deep partial `02:20:00.000Z`; totality `03:22:05.000Z`; egress `04:40:00.000Z`; after `06:20:00.000Z`.

When inspecting:

- Confirm there is **no** giant dark Moon-visible terrestrial overlay and **no** white geometric lunar-horizon line at any station.
- Confirm the map label is `Total lunar eclipse · upcoming` then `· active`, anchored near the Moon, not through the glyph/halo, and not concatenated with São Paulo at GE (zenith ~23°S 50°W). Label placement must not depend on a painted horizon.
- Confirm ordinary solar/night illumination remains. Eclipse moonlight attenuation remains physically visible where applicable.
- Confirm no geographic lunar alignment line, “beam”, or ribbon on the map. The Earth-shadow cue is short, local to the Moon, origin on the shadow side, tip at the disc, behind Moon details.
- Confirm upcoming and after have no cue and no Earth-shadow Moon treatment; penumbral/early cue is faint; totality strongest but restrained; egress weaker.
- Confirm Knoxville vs Tokyo at the same UTC: Moon glyph, cue, illumination, and event label stay identical; only HUD/placard local rows differ. No visibility-map overlay exists in either case.
- Confirm Layers → Eclipse → Lunar eclipses has no Moon-visible region or Moon-visible boundary controls, and no Lunar visibility fill/opacity. Eclipse appearance has **Lunar visibility footprint color** / **thickness** for the event-static line only.
- Confirm the placard still describes visibility at greatest eclipse as event information and does not list “Moon-visible now” or “Boundary: geometric lunar horizon now”.
- Confirm `lunar-eclipse-partial` and `lunar-eclipse-total&eclipsePhase=penumbral` do not invent totality wash.
- Confirm accelerated demo or a dense station sweep does not show large-area shading shudder, tearing, or a snap from missing geography around upcoming→active or the contacts. Legitimate solar-terminator motion over hours is not the defect.

## Lunar eclipse visibility footprint color (LIB-055)

Use `?scenario=lunar-eclipse-2029` with the footprint visible, then the other lunar stations below.

When inspecting:

- Confirm Config → Layers → Eclipse → Eclipse appearance has **Lunar visibility footprint color** defaulting to `#6a9aa8`, independent of **Lunar visibility footprint thickness**.
- Confirm changing the color to `#ff00ff` (or another unmistakable hue) repaints the existing closed line immediately: same geometry, no fill, no Demo/Event Playback restart, no product-time advance, no lunar-layer toggle.
- Confirm the same color change on upcoming (`eclipseStation=upcoming`), active/total (`total`), partial (`lunar-eclipse-partial` or `deepPartial`), and a penumbral station if practical (`lunar-eclipse-total&eclipsePhase=penumbral`). Geometry stays the event-static footprint.
- Confirm footprint checkbox off hides the line and disables the color control; after-event (`eclipseStation=after`) has no line regardless of color.

## Live eclipse alignment / beam (E5)

Existing eclipse scenarios enable the alignment field by default (`scene.eclipseAlignment` master / solar / lunar on, intensity normal). Do not add a second scenario catalog for the beam.

When inspecting E5:

- Confirm the solar beam connects the Sun/Moon glyph cluster to the **live** umbra (total) or antumbra (annular), not the forecast corridor and not the reference city.
- Confirm a partial-only solar event has no fabricated central beam.
- Confirm the lunar Earth-shadow cue is a short Moon-local indicator pointing into the Moon from the shadow side, not a solar-style Earth path and not a beam emitted by the Moon.
- Confirm the map, corridor/footprint, city pins, and glyphs remain readable.
- Confirm Moon still paints above Sun when the glyphs overlap.
- Confirm changing `observerCity` does not move the beam.
- Confirm forecast-only scenarios have no beam.
- If checking intensity, use Layers: Subtle / Normal / Dramatic. Each should be useful; dramatic must not obscure the map.

## Solar eclipse lifecycle + shading (LIB-025)

Use `?scenario=solar-eclipse-2017` (7-day horizon) plus `eclipseStation=` rather than live-only 2024 scenes when judging corridor continuity.

When inspecting:

- Confirm the Pacific→Atlantic corridor remains immediately legible at upcoming, pre-central, central, and post-central stations. It must not read as absent during the interesting part of the event.
- Confirm the representative forecast partial fill is present upcoming and gone once globally active; active partial darkening is the physical obscuration field in solar shading, not a competing teal live fill.
- Confirm the vermilion ground marker is absent until the umbra intersects Earth, tracks the live footprint, and disappears after the umbra leaves Earth — including while the event is still globally active.
- Confirm Dramatic alignment is a ribbon to the live marker during central-active stations, and is absent at pre-central and post-central (no stale target, no unexplained glyph-field wash).
- Confirm ordinary day/night shading continues to move with product time and is not rewritten by eclipse overlays.
- Confirm accelerated playback from `eclipseStation=upcoming` through global end has no corridor vanishing, no alpha flash, and no double forecast+live partial stack.
- Confirm `solar-eclipse-dateline`, `solar-eclipse-annular`, and `solar-eclipse-partial` still follow their existing wrap / antumbra / no-fabricated-central checks.

## Solar eclipse visual-semantics families (LIB-026)

Use the exact Knoxville-captured 2017 UTC stations (EDT = UTC−4). Do not substitute nearby lifecycle stations.

| Id | Knoxville wall | UTC | `eclipseStation=` |
|----|----------------|-----|-------------------|
| A | 10:42:59 AM EDT | `2017-08-21T14:42:59.000Z` | `stationA` |
| B | 11:56:19 AM EDT | `2017-08-21T15:56:19.000Z` | `stationB` |
| C | 1:05:58 PM EDT | `2017-08-21T17:05:58.000Z` | `stationC` |
| D | 1:52:57 PM EDT | `2017-08-21T17:52:57.000Z` | `stationD` |
| E | 2:36:03 PM EDT | `2017-08-21T18:36:03.000Z` | `stationE` |
| F | 3:55:15 PM EDT | `2017-08-21T19:55:15.000Z` | `stationF` |

Showcase config for this sequence: Extra Large Moon, Event labels OFF, Alignment Dramatic, Ground marker ON Large, solar shading ON.

When inspecting:

- Confirm each visible translucent region belongs to one family: violet event path, informational teal forecast partial (upcoming only), compact indigo central shadow, warm gold alignment ribbon, vermilion marker, ordinary cool night raster, plus a continuous charcoal daylight-attenuation field while the eclipse is active.
- Isolate families at D or E with production toggles (solar shading only; then corridor; then central footprint; then alignment; then marker). A large changing wedge must be attributable to one family.
- Confirm corridor geometry does not change across A–F; corridor limits remain readable over the moving dark field.
- Confirm B (pre-central) has the dark obscuration field + path, no marker, no targeted beam, and no unexplained alignment wedge.
- Confirm C–F keep marker/beam target agreement; E is the primary near-GE acceptance station.
- Confirm wrap copies do not darken the same geography twice on `solar-eclipse-dateline` and polar 2021 (`2021-12-04`).
- Confirm continuous accelerated playback through the 2017 event: the dark field evolves smoothly, beam follows the marker, path stays put, terminator stays a separate night family.

## Continuous solar-eclipse obscuration shading (LIB-027)

Use `?scenario=solar-eclipse-2017` with Solar shading ON, Active eclipse shading ON, intensity **Normal** first, Event labels OFF, Extra Large Moon, Large vermilion marker, Alignment Normal first.

When inspecting:

- Confirm the active broad effect is a continuous dark field, not a flat teal polygon turning on/off.
- Confirm A upcoming still uses informational teal forecast partial; no physical darkening days early.
- Confirm B pre-central already darkens where the eclipse is partial; corridor visible; no marker; no targeted beam; no umbra on Earth.
- Confirm C central entry is additive: the dark field is already present, then compact umbra, marker, and beam appear without a style-family switch.
- Confirm D–F keep one continuous dark field; marker/beam/umbra remain readable over it; corridor limits remain readable.
- Confirm just after last central intersection: field continues where partial remains; marker/beam/umbra gone.
- Confirm global end clears the field continuously into ordinary daylight.
- Confirm Dramatic shading + Dramatic alignment at 2017 central phases is striking but still readable (do not recapture README media).
- Confirm `solar-eclipse-annular` center is strongly dark but not totality-black; antumbra/marker remain distinct.
- Confirm `solar-eclipse-partial` is explained by the dark field alone (no corridor/marker/targeted beam/umbra).
- Confirm `solar-eclipse-dateline` does not duplicate or seam-darken near ±180°.
- Confirm polar 2021 (`2021-12-04`) stays continuous near the pole with no false cap fill.
- Confirm Solar eclipses overlay OFF with solar shading ON still physically darkens during an active eclipse.

## Solar eclipse obscuration raster boundary (LIB-028)

Use `?scenario=solar-eclipse-2017` with Solar shading ON, Active eclipse shading ON, intensity **Normal** first, Event labels OFF, Extra Large Moon, Large vermilion marker, Alignment Normal first. Diagnostic stations: `eclipseStation=rasterPreStart` (15:39:02Z, before global start), `rasterWest` (16:45:01Z), `rasterMid` (17:06:33Z), `rasterEast` (19:22:59Z), `rasterLate` (19:56:08Z).

When inspecting:

- Confirm `rasterPreStart` has no physical eclipse field (event has not started; forecast teal may still be present).
- Confirm `rasterWest` has no rectangular west-edge shadow slab. The dark field should fade into ordinary Pacific daylight / night at the true penumbral/horizon limb, not at a longitude column.
- Confirm `rasterMid` remains a continuous field; central progression coherent; no new seam.
- Confirm `rasterEast` / `rasterLate` have no rectangular east-edge shadow slab. The eastern limb fades; do not accept a vertical dark wall.
- Confirm west–east visual transects through the former artifact regions approach transmission 1 smoothly. A physical sunrise/sunset terminator coinciding with high obscuration must merge into ordinary twilight; do not accept a second hard band beside the terminator.

## Solar eclipse horizon / illumination composition (LIB-029)

Use `?scenario=solar-eclipse-2017` with Solar shading ON, Active eclipse shading ON, intensity **Normal** first, Event labels OFF, Extra Large Moon, Large vermilion marker, Alignment Normal first. Horizon stations: `eclipseStation=horizonA` (14:30:00Z), `horizonB` (16:33:24Z), `horizonC` (17:10:15Z), `horizonD` (19:22:26Z), `horizonE` (19:55:32Z). West time steps: `horizonWest1420`…`horizonWest1445`. East time steps: `horizonEast1940`…`horizonEast2005`.

When inspecting:

- Confirm `horizonA` (14:30Z) is still upcoming: no physical eclipse field; ordinary Pacific terminator only. Global start is 15:46Z.
- Confirm `horizonB` has no vertical dark slab beside the western terminator. Eclipsed daylight should fade into ordinary twilight/night without a second hard band. This is the primary west-side acceptance check (the captured 14:30Z wall clock is before the event; the seam appears once the field is active).
- Confirm `horizonC` remains a strong continuous central field; marker/beam/corridor unchanged.
- Confirm `horizonD` has a strong coherent field without a premature eastern horizon wall.
- Confirm `horizonE` has no scalloped/vertical dark wall near the eastern terminator / Africa side. Ordinary sunset/night owns the night side. This is the primary east-side acceptance check.
- Confirm west time steps 14:20–14:45Z (upcoming) do not invent a field; after global start, the west terminator/eclipse intersection must move continuously (use `horizonB` / `rasterWest` plus 5-minute demo steps around 16:30–16:50Z if needed).
- Confirm east time steps 19:40–20:05Z move continuously; no topology switch at the terminator.
- Confirm solar-altitude ±1° numerical behaviour: overlay alpha changes smoothly; E4 visibility may still switch at 0°.
- Confirm `solar-eclipse-partial`, `solar-eclipse-annular`, and `solar-eclipse-dateline` have no terminator seam and no ±180° seam.
- Confirm polar 2021 (`2021-12-04`) has no stair-step horizon mask or false polar cap.
- Confirm a non-eclipse date and Active eclipse shading OFF leave the ordinary terminator unchanged.
- Then inspect Dramatic at `horizonB` and `horizonE` — stronger field, still no horizon seam.
- Confirm `solar-eclipse-dateline` has no ±180° transmission seam or doubled darkening.
- Do **not** accept a visible rectangular transmission-patch or field-bbox bound as “the eclipse edge.”
- Then inspect Dramatic at `rasterWest` and `rasterLate` — stronger field, still no domain rectangle.
- Confirm annular (`solar-eclipse-annular`) and partial-only (`solar-eclipse-partial`) keep smooth outer fades with no bbox line.

When inspecting E4:

- Open the same eclipse scene twice, changing only `observerCity`.
- Confirm **global-path immutability**: solar live footprint / forecast corridor / lunar Moon-shadow stay geographically the same. Only local chrome, Layers details, and other reference-city decorations may change.
- Confirm local copy says the event is not visible from the city when that is true — never that the global event is absent.
- Confirm ordinary `http://localhost:1420/` has no empty eclipse chrome furniture when no eclipse is relevant.
