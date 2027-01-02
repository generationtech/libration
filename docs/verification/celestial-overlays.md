# Lunar locus, lunar horizon, planets, and Milky Way

Feature checklist for [visual verification](../VISUAL_VERIFICATION.md). Scenario ids are defined in [`scenarios.md`](scenarios.md); `http://localhost:1420/?scenario=<id>` below is `./dev shot <id>` in the harness.

## Lunar horizon (LIB-122)

Scenario `lunar-horizon`; switch it on under Config → Layers → Show or hide.

- One line around the area where the Moon is up. Moonrise is west of the Moon and Moonset east, each name on the Moon's side of the line and never cut off at the edge.
- The tint lies between the line and the dark side of twilight, never over daylight. Around new Moon it is gone; around full Moon it is nearly the whole night.
- With the Moon far north or south the tint runs to that pole with no vertical seam at the map's edge. Check while tracking the Moon and zoomed in.
- Off, nothing changes on the map.

## Lunar locus nodes (LIB-123)

Scenario `lunar-locus`, also with `&locusEpoch=standstill` and `&locusEpoch=minor`.

- One triangle up (ascending) and one down (descending), each on the line, named away from the figure and never cut off at the edge.
- `standstill`: the ascending node names a solar eclipse and the descending one a lunar eclipse. `minor`: the two are almost on each other and both names can be read.
- Off in Config → Layers → Astronomy paths, only the line is left.

## Lunar locus cycle continuity

The figure must be plain to see at normal viewing size, over ocean, land, and night, without knowing where to look. A baseline that matches does not show this; look at the capture.

When the lunar locus is in view, accelerated demo playback through at least one complete Moon traversal of the figure must show no migrating cusp, hook, zigzag, visible seam, or endpoint tail on the exposed line. The one-cycle seam belongs under the Moon glyph. Pause at northern and southern extremes, the crossing, the lobes, and near the dateline.

## Planetary objects (`planetary-objects`)

Use `http://localhost:1420/?scenario=planetary-objects`. Confirm the DEV banner id and UTC `2026-08-19T15:30:00.000Z`. Open Config → Layers → Space objects. Each control must change the map on the next frame. These are geographic sub-object visualizations, not orbits around Earth and not solar analemmas.

- All eight bodies plus Pluto: distinct glyphs/labels at plausible subpoints; astronomical-symbol glyphs; no projection NaNs.
- Show current subpoints OFF: glyphs/labels gone; enabling a locus still shows that body's trace. ON restores glyphs.
- Show planet labels OFF/ON.
- Glyph Astronomical symbol → Dot → Astronomical symbol; size Small / Medium / Large / Extra large. Immediate; no astronomy hitch.
- Mars color magenta: Mars glyph, label, track, and locus follow; other bodies unchanged.
- Planet ground tracks ON with Mars, Venus, Jupiter: 1 day past/future; smooth westward motion; future fainter than past; no world-spanning seam lines. 7-day horizon remains readable.
- Planetary loci: Mercury 1y/2y; Venus 1y/2y/5y; Mars 1y/2y/5y; at least Jupiter, Saturn, Neptune, Pluto at 1y/5y/10y. Uniform locus color (no past/future split). Daily same-time sampling; current glyph sits on the figure when current subpoints are on.
- Per-body locus: all loci OFF, then Mercury locus only, then add Venus, then Mercury locus OFF (Venus remains). Body master OFF hides that body's glyph/track/locus and restores the locus checkbox when turned back ON.
- All-loci 10-year stress: all bodies and loci on; map remains interactive after the first cache fill; no giant dateline segments.
- Demo 1950 / present-ish / 2050 reconstruct; dates outside 1600–2500 show “Planetary positions unavailable outside 1600–2500.” and hide planetary features.
- Moderate Demo acceleration: current glyphs/short tracks move; loci do not shudder from per-frame rebuilds.

Factory defaults keep Planets off. ISS presentation in the same topic must remain unchanged.

## Milky Way (`milky-way`)

Use `http://localhost:1420/?scenario=milky-way`. Confirm the DEV banner id and UTC `2026-08-19T06:00:00.000Z`. Open Config → Layers → Space objects → Milky Way. Each control must change the map on the next frame.

The ribbon is a **zenith projection**: it shows where Galactic-plane and approximate-band directions are directly overhead. It is not “where the Milky Way is visible.” Night-side emphasis is not an observing-quality forecast.

Galactic-center **altitude contours** are a second line presentation: a point on the 60° contour sees the Galactic center 60° above the geometric horizon at this instant. They are nested small circles around the GC marker. Higher altitude → smaller circle. No fill. Astronomical-night emphasis strengthens segments where the Sun is low; moonlight de-emphasis quiets moonlit segments using the existing moonlight model. This is still not a single visibility score.

**Viewing windows** are one reference-city event family (no Viewing / Strong / Prime product classes). Map labels and the static peak-UTC **viewing footprint** are Layers presentation; sequencing is Data → Event playback. The scenario enables events so labels, footprint, and HUD notices are visible; factory default remains off.

- Galactic plane alone (band and ribs off): one thin great-circle-like curve, not a filled region, not a world-spanning false line.
- Plane + band edges: two flanking curves around the plane; Normal width clearly broader than Narrow and narrower than Wide.
- Ribs on: sparse cross-connectors communicate width and orientation without reading as a grid or fence.
- Galactic center marker and “Galactic center” label offset from the glyph/band; anticenter off by default, quieter when enabled, unlabeled.
- Night-side emphasis: night-side segments stronger than day-side; toggling it off equalizes alpha. This is the overhead projection on Earth’s night side, not visibility.
- Altitude contours (scenario default on): nested 30/45/60/75° circles centered on the GC marker; 75° smallest. Numeric labels such as `60°` are present when **Show contour values** is on (factory on). Turning values off leaves the same lines with no numbers. Southern latitudes near the GC subpoint sit inside the high-altitude rings; northern mid-latitudes sit outside or near 30°. Day-side contour strokes are quiet; astronomical-night stretches are strongest. Horizon 0° off by default.
- Toggle “Show Galactic-center altitude contours” off: rings disappear; ribbon remains. Toggle the ribbon structures off with contours on: rings remain.
- Demo jumps ~six hours apart: the ribbon **and** the contours rotate westward with the GC marker. 1600 / 2000 / current / ~2500 remain geometrically coherent.
- Combined Planets + Milky Way: planets remain readable; Milky Way stays under planetary glyphs.
- Combined eclipse scenario with Milky Way on: eclipse geography remains the event overlay; neither ribbon nor contours become a shading layer.
- **A.** Knoxville, `?scenario=milky-way` at 2026-08-19T06:00Z: upcoming map label near the GC marker (`Knoxville · Milky Way · tonight` or `in 1d`); rose/lavender **viewing footprint** closed line(s), thicker than 30/45/60/75° contours, no fill. Layers has no Viewing/Strong/Prime checkboxes and no Go to next Prime.
- **B/C.** `?scenario=milky-way&mwEvent=active` (2026-08-20T02:27:16Z): active label `Knoxville · Milky Way viewing` at the same GC-subpoint family — no geographical jump. Footprint geometry is the same peak-UTC snapshot as upcoming. HUD: `Milky Way viewing`.
- **D.** After the window (step Demo past the end): map label gone, footprint gone, MW HUD notice gone unless another window is in horizon.
- **E.** Show viewing footprint OFF: boundary gone; label may remain. ON restores the same line.
- **F.** Viewing footprint color `#ff00ff`: stroke recolors immediately; no geometry rebuild hitch. Restore `#c97ba8`.
- **G.** Knoxville event: Knoxville lies inside the footprint.
- **H.** `?scenario=milky-way&observerCity=sao_paulo`: southern latitude; higher peak GC; city copy and event times change; footprint is that city’s peak-UTC geography.
- **I.** Near-new-Moon nights in the August 2026 cluster: windows exist; footprint is broader where GC geometry and astronomical night still qualify — not the entire night side.
- **J.** Bright-Moon non-event: high GC with the Moon up and bright does not open a window; contours can still show elevation.
- **K.** Data → Event playback: one **Include Milky Way viewing windows** checkbox; Start / Next / Previous / Loop / Pause / Reset / Stop cycle solar, MW, and lunar chronologically without freeze.
- **L.** Lower-left HUD: date/time stay dominant; stacked event notices (eclipse + MW) do not overlap; two visible lines plus `+N more event(s)` when overflow applies. Narrow Config/map width: notices stay one line each.

Factory defaults keep Milky Way off. Enabling the master does **not** turn altitude contours or viewing events on. Data Event playback may still tour MW windows while Layers presentation is off.

## Time zones (LIB-137)

Scenario `time-zones`; switch it on under Config → Layers → Show or hide.

- A line runs only between places whose clocks differ. In July there is none between Germany and Italy. Finland and Belarus share a clock in July but not in January.
- Labels stay inside their zone and clear of each other at every zoom. At sea there is one row.
- Lines stay visible on sand and snow, and at night.
- The OpenStreetMap credit shows at the upper right, also with labels off.
- Panned past 180°, lines and labels go on without a gap.
- The offset agrees with that of a clicked place on either side of a line.

## Dates (LIB-138)

Scenario `civil-dates`; switch it on under Config → Layers → Show or hide.

- The date line is stronger than midnight and never moves; midnight goes west by a time zone an hour.
- Each side of a line has its own date. From 10:00 to 12:00 UTC there are three.
- The tint ends exactly at the lines, with no seam at 180° when panned.
- A place changes its tint only at its own midnight, also when time plays.
- With Time zones on as well, the credit is drawn once.

## Solar noon and midnight (LIB-139)

Scenario `solar-noon-midnight`, with all three Time layers on.

- Noon runs through the Sun marker, midnight half the world away, through the middle of the night.
- Both go west 15° an hour. Following the Sun, they stand still.
- Names stay in view, on the left of a line close to the right edge.
- The three layers can be told apart by color, and no text of one covers that of another.

## Country borders (LIB-140)

Scenario `country-borders`; switch it on under Config → Layers → Show or hide.

- Borders lie on those of the political base map, and stay thin and sharp when zoomed in.
- They can be seen on forest, sand, snow, and at night.
- Disputed ones are dashed, with dashes of one length at every zoom: eastern Egypt–Sudan, Western Sahara, Kashmir.

## City labels (LIB-144)

Scenario `city-labels`; switch it on under Config → Layers → Show or hide.

- No name covers another, or that of a pin. A city that has a pin is not named twice.
- Capitals have a ring around their dot. Lagos, Johannesburg, and Sydney have none.
- Zooming in brings more names. Dragging the map brings names in at its edges and changes none in the middle.

## Your routes (LIB-146)

Scenario `own-routes`; make routes under Config → Pins → Routes.

- New York to Tokyo leaves the map at the left edge and comes back at the right, with no line across.
- Routes bend towards the nearer pole. Each label is beside its route, on no line, pin, or other label, and above the clock.
- Moving a pin moves its routes and changes their length.

## Opposite points (LIB-147)

Scenario `opposite-points`; switch it on under Config → Layers → Show or hide.

- Rings are open and pins are filled. A ring at the edge of the map shows on both sides.
- Switching the pins layer off leaves the rings.

## Shipping lanes (LIB-148)

Scenario `shipping-lanes`; switch it on under Config → Layers → Show or hide.

- Lanes keep to the sea except at the two canals. Close in they may touch islets and the approaches to ports, as the coasts they were made from are coarse.
- Ports have names from closer in, and names keep clear of each other and of pins.
- Check the Strait of Gibraltar, the Aegean, Sunda, and the River Plate up close.

## Flight routes (LIB-149)

Scenario `flight-routes`; switch it on under Config → Layers → Show or hide.

- Coasts and names can be read under the routes, over Europe too, and with "How many flight routes" at Many.
- The credit is at the top right, under those of other maps when they are on, and stays when names are off.
- Routes between Asia and America leave one edge of the map and come in at the other at the same latitude.
- More cities have names from closer in. With city labels on, no city is named twice.

## Climate bands (LIB-141)

Scenario `climate-bands`; switch it on under Config → Layers → Show or hide.

- The Sun marker is on the Tropic of Cancer at the June solstice, and on the other in December.
- Names stand on their lines and clear of the clock, and can be seen with the settings open.
- The tints end at the lines, and the map reads through them.

## Computed lines (LIB-172)

Scenarios `twilight-lines`, `season-lines`, `day-length`, `tidal-pull`, `locator-grid`; switch them on under Config → Layers → Show or hide. Settings: Daylight and tides; those of the locator grid are under Places.

- Names stand along their lines, never upside down, clear of each other and of the pins.
- Twilight lines follow the edges of the shading in June, in December, and near an equinox.
- On the day of a solstice or equinox its line and today's are one, with one name.
- At an equinox no 12 h line is on the map outside the polar regions: the day is a little longer everywhere.
- The tide peaks are higher at new and full Moon than at half Moon, and go around with the Moon.
- Zoomed in, the locator grid shows squares, then their names.
- A click on the map tells daylight, tide pull, and locator while the layer is on.

## Ocean currents (LIB-143)

Scenario `ocean-currents`; switch it on under Config → Layers → Show or hide.

- The Gulf Stream, Kuroshio, and Agulhas Current are thick and coral; the California, Humboldt, and Benguela currents are blue and run toward the equator.
- Arrowheads keep their size and spacing when zoomed in.
- Lines can be read by day and at night, and stay off the land.

## Tectonic plates (LIB-142)

Scenario `tectonic-plates`; switch it on under Config → Layers → Show or hide.

- Teeth point inland along the Andes, toward Japan, and to the inside of the arc at the Marianas.
- Earthquakes, when on, lie along the boundaries and can be told from them.
- Teeth keep their size and spacing when zoomed in, and small plates get their names.
- With a Time layer on as well, the two credits stand one under the other.
