# Clouds, clouds in true colors, rain and snow, lightning, temperature, air quality, the sea, waves and currents, fire danger, drought, aurora, volcanoes, floods, tropical storms, wildfires, earthquakes, ISS, and satellites

Feature checklist for [visual verification](../VISUAL_VERIFICATION.md). Scenario ids are defined in [`scenarios.md`](scenarios.md); `http://localhost:1420/?scenario=<id>` below is `./dev shot <id>` in the harness.

## Ordinary-mode live dynamic layers

DEV `?scenario=` fixtures force Clouds, Clouds in true colors, Rain and snow, Lightning, Temperature, Air pressure, Wind, Jet stream, Air quality, the three maps of the sea, Waves, Daily sea currents, Fire danger, Drought, Aurora, Volcanoes, Floods, Tropical storms, Wildfires, Earthquakes, ISS orbital track, Satellites, and cloud participation **off**, except the named presentation scenarios that turn their own overlay on (`clouds`, `true-color-clouds`, `precipitation`, `lightning`, `air-temperature`, `air-pressure`, `wind`, `jet-stream`, `air-quality`, `sea-temperature`, `sea-warmer-colder`, `waves`, `sea-currents`, `fire-danger`, `drought`, `aurora`, `volcanoes`, `volcanoes-resting`, `floods`, `tropical-storms`, `wildfires`, `earthquake-presentation`, `iss-presentation`, `satellites`). That isolation is intentional and applies only when a scenario is applied.

To verify those overlays live, use **ordinary non-scenario** current-time mode with the network enabled (`./dev shot --online`, no scenario, enabling the overlay through `--do` steps or a `visual-run --online` script). Enable one Show or hide checkbox at a time, wait for acquisition, then confirm a visible map change without toggling unrelated controls. Classify each source as live-provider success, stale live, or unavailable. Production must never look live when the data is a fixture. Clouds status must use an observation-age range (for example `Clouds · observations 5–17 min old`), not “live · now”. Disable must remove the presentation; re-enable must show it again.

Do not treat a DEV scenario session as evidence that live layers work.

## Clouds live provenance and Weather topic

The current-observation IR overlay is the production Clouds path. India/Mumbai hard source seams, GIBS near-gray stipple, and large GEO/ring authority arcs were the last identified corrective defects and are closed. Remaining visual differences at ordinary scale — provider texture, chromatic-vs-grayscale IR, warm/low-cloud ambiguity, and cold-surface/polar ambiguity — are inherent IR/provider limits, not a reason to reopen authority, canonicalization, or blending.

Ordinary non-scenario current time (`http://localhost:1420/` with no `?scenario=`):

1. Open Config → Layers → Show or hide. Check **Clouds**. Expect “Clouds loading…” then a best-current composition (for example `Clouds · observations 8–70 min old` or `Clouds · mixed freshness · 8m–3h old` if the ring backstop is visible). Adjacent sectors may have different observation times; a storm-edge mismatch at a source seam is not automatically a defect. Unavailable is allowed. A black world, rainbow CTT, unlabeled fixture, or a forced common mosaic timestamp is a failure.
2. Open Layers → Weather. Factory Cloud opacity **0.42**. Status is an observation-age **range** of visible components only. Optional “Observation times” lists GOES-East/West, Meteosat, Himawari (and the ring only when it owns composed pixels). Attribution mentions EUMETSAT and NASA GIBS. No source selector or sync-mode control.
3. Confirm white/gray translucent cloud structures over Americas, Europe, Africa, Asia, Oceania, Atlantic, and Indian Ocean; polar holes stay transparent (base map visible, not black, not inferred clear sky). Clear ocean and warm land should not wear a broad pale veil; major frontal systems and deep convection should remain obvious. Some warm low cloud / thin cirrus may be weaker (intentional conservative default).
4. Opacity low (~0.15) / factory / high (~0.80): derived cloud alpha still multiplies; geography remains readable at factory **0.42**. Do not lower opacity to hide wash.
5. Day side and night side of the same composition: clouds remain visible without overpowering illumination. Night must not become a global gray-white wash merely because surfaces are cooler. No day/visible mode switch.
6. With Clouds on, open the timeline and go to a time since June 2021 (2023-08-30 03:00 UTC shows Hurricane Franklin east of the United States): clouds of that time within about ten seconds, then the same in finer detail. Play at 1 min/s and 1 h/s: the images change without a frame in between that has none. 2017-08-21 and a future time: no clouds, and the status says why. Return to Live: the live clouds come back without re-checking the box.
7. Illumination raster must not darken when Clouds is on (physical participation is off). Cloud participation controls must be absent from Illumination.
8. DEV-only source diagnostics: ordinary current time (not a `?scenario=`). `?cloudsSectorDebug=1` or `coverage` tints coverage footprints (paint-order, ignoring quality). `?cloudsSectorDebug=winner` tints the quality-aware selected source (good ring violet; poor ring darker). `?cloudsSectorDebug=ring` shows only ring-owned pixels (good vs poor). `?cloudsSectorDebug=q0ring` marks q=0 regional vs good/poor ring decisions (violet: good ring over q=0; orange: q=0 regional because ring is poor). `?cloudsSectorDebug=quality` tints the selected source with nadir-to-limb brightness. `?cloudsSectorDebug=ringQuality` visualizes inferred ring component-geometry quality as grayscale. `?cloudsSectorDebug=ringComponent` tints the inferred max-quality ring component (MSG / IODC / GOES-East / GOES-West / Himawari); this is diagnostic geometry, not EUMET per-pixel provenance. `?cloudsSectorDebug=signal` is derived cloud-confidence winners. `?cloudsSectorDebug=canonical` shows winner canonical display-IR as grayscale. `?cloudsSectorDebug=gibsGray` classifies GIBS pixels as near-gray warm-branch (cyan-gray) vs chromatic LUT (magenta). `?cloudsTransfer=legacy` (DEV only) reapplies the former Rec.601 path on the same observation slots for comparison. `?cloudsGibsGray=legacy|hybrid` (DEV only) compares WEATHER-5.1 RGB-nearest GIBS LUT vs chroma-aware warm-gray inversion on the same observations; the winner map must not change. `?cloudsRingCalibration=identity|bp56` (DEV only) compares production identity grayscale vs the former ring black-point 56 on the same observations; the winner map must not change. `production` aliases identity. `?cloudsSectorDebug=leak` marks pixels where selected clear coverage suppressed another source’s cloud. Production dist must not include these diagnostics.
9. Coverage vs ghost cloud: find a region where a selected **usable (q>0)** regional is valid-clear and the ring or an earlier regional would have been cloudy. The map must be **clear** there (older cloud must not show through). A nearby region where the selected regional is cloudy must still show cloud. Valid-clear **q=0** regional coverage yields to a **good** (q>0) ring when the ring has coverage; **poor** (q=0) ring yields back to that q=0 regional. q=0 regional still paints where the ring is absent. Polar ring α=0 stays no-data.
10. Quality-aware North Atlantic handoff: the conspicuous Meteosat western disk-edge arc must not be the cloud source transition where GOES-East has substantially better viewing geometry. GOES-East should own the western North Atlantic; Meteosat should take authority farther east where its view becomes competitive. After canonical IR, residual contrast at that geometric handoff should be weaker than the former GIBS-wash vs MSG-binary step. Cyclone structures must not look basin-wide blended. High-latitude cold surface may still resemble cloud (IR limitation). Ring must not intrude on that q>0 overlap.
11. India / southern Indian Ocean / Antarctic: usable q>0 regional disks remain circular. The ring corridor between them should not treat every provider-valid ring pixel as equal quality. IODC-viewed southern Indian Ocean is good ring; far-south poor ring may return to q=0 regional where regionals exist. Large pre-LIB-073 Meteosat WMS circular cuts must not return as the dominant envelope. Remaining ring-native polar scallops are provider-intrinsic and may remain. True polar no-data stays transparent. The India ring→Himawari θ=75° class edge remains the correct authority line; after chroma-aware GIBS near-gray inversion it must not be dominated by salt-and-pepper false cold cloud. Ordinary ring decks west of that line should be visible under identity grayscale, not trapped below the confidence floor. Compare `?cloudsRingCalibration=bp56` vs default identity on the same observations: ordinary-cloud mean step should shrink; Sahara / Arabian Sea / clear Atlantic must not wash; the 25°N chromatic convective-core step need not vanish. Antarctica may brighten existing cold-surface IR (IR-only limit, not a polar special case). Southern Indian Ocean ~70°E 45°S should not stay a zero-confidence dark corridor when other IR sources show cloud.

Use `http://localhost:1420/?scenario=clouds` when live WMS is unavailable. Confirm the DEV banner and UTC `2026-08-21T20:40:00.000Z`. Status must say **Clouds (DEV fixture)**, not live. Polar holes remain transparent.

## ISS fresh-process first paint

Ordinary non-scenario current time, **new process** (`http://localhost:1420/` with no `?scenario=`, ISS unchecked at factory defaults):

1. Open Config → Layers → Show or hide.
2. Check ISS orbital track. Do not wait for a 2-hour tick, resize, or unrelated edit.
3. Expect a concise “ISS orbital track is loading…” hint while there is no usable in-memory TLE.
4. Within a few seconds of a responsive live TLE (or about one 8 s primary timeout plus secondary latency when CelesTrak hangs): ISS marker/track on the map, loading hint gone. Or, promptly, “ISS orbital track is unavailable.” with no fixture orbit.
5. Disable ISS for ~5 s, then re-enable. If a usable live TLE is still in memory, the overlay returns immediately; a background refresh may still run.
6. Historical Demo (for example 2017-08-21) with ISS still checked: “The ISS at the time shown, from archived orbital data.”, and the ISS off Brazil at 22:00 UTC. 1990 and 2031 show none and say why. A tracked ISS stays the target throughout. Return to current: acquisition/reuse starts without re-checking the box.

Every harness run is a fresh process and a fresh page load, so React StrictMode remount is always included.

## Lightning

Scenario `lightning` has half an hour of recorded lightning. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Lightning. Within some five seconds yellow bolts show in the storms of both halves of the world, larger and with a glow where there was much, fainter where it is older. The status names a time for each half, like "Lightning in the half hour up to 05:20 UTC over Europe, …, and up to 05:15 UTC over the Americas, …"
2. Zoom into a storm: more bolts appear, and none moves over the ground.
3. Layers → Weather has the opacity, the color, the same status, and where none is known.
4. 2025-07-10 15:00: bolts only from the eastern Americas to the Middle East, and the status says why. 2025-05-01 and a future time show none and say why.
5. Play at 1 min/s, 10 min/s, and 1 h/s: after the first seconds there is lightning nearly all the time, with a short gap when a service is slow. At 6 h/s the status says that time runs too fast.
6. Turn it off: no more requests to `nowcoast.noaa.gov`, and none to `view.eumetsat.int` for `li_afa`.

## Air quality

Scenario `air-quality` has the recorded air of 200 cities. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Air quality. Within some three seconds numbers in colors stand at cities all over the world, and at the left of each pin. The status says at how many places the air is known.
2. Click a number: the card says "Air at Kolkata: 199, unhealthy, from fine particles (PM2.5)", or the like.
3. Zoom in: more cities have a number.
4. Layers → Weather → Air quality: the other index changes numbers, colors, and color key at once, with no request. Bad air only leaves the worse ones, and What makes the air bad writes the pollutant beside each.
5. 2018-07-20: numbers only in Europe and around it. 2012-05-01 and a week ahead: none, and the status says why.
6. Put a pin somewhere: only the pins are asked for again.
7. Turn it off: no more requests to `air-quality-api.open-meteo.com`.

Three fresh pages within a minute pass the free limit of 600 calls. The status then says that some could not be read, and they come soon after.

## Clouds in true colors

Scenario `true-color-clouds` has two recorded pictures. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Clouds in true colors. Within some 15 seconds the day side shows land, sea, and clouds from space, and the night side clouds in gray with city lights between them. The status reads like "Clouds from 04:20 to 05:00 UTC. Near the poles, those of December 31, 2026."
2. Look along 106° W, 38° W, 47° E, 93° E, and 177° W, where one satellite follows another: colors may change a little, without a hard line. Nothing is black.
3. Layers → Weather has the opacity and the same status.
4. A time of yesterday: a picture within about 10 seconds, then a finer one. A time half a year ago, and 2005-08-28: a picture of the whole day, with stripes near the equator. 1999 and a future time show none and say why.
5. Play at 10 min/s and 1 h/s: pictures follow each other without a blank between them. At 1 day/s the status says that they are not shown.
6. Turn it off: no more requests to `www.jma.go.jp`, and none to `gibs.earthdata.nasa.gov` for `GeoColor`.

## Rain and snow

Scenario `precipitation` has a recorded image. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Rain and snow. "Loading rain and snow…" gives way within a few seconds to "Rain and snow at HH:MM UTC, N hours before the time shown. NASA has none closer yet.", N from 5 to 8. The image sharpens once, a few seconds later.
2. Layers → Weather has the opacity, the color key, and the same status.
3. Demo time 2005-08-28: Hurricane Katrina is a ring in the Gulf of Mexico. At 3600× the images follow each other every 3 hours without a blank between them, and the storm moves to the coast.
4. 1995 and 2030 show none and say why.
5. Turn it off: no more requests to `gibs.earthdata.nasa.gov` for `IMERG`.

## Temperature

Scenario `air-temperature` has a recorded field. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Temperature. Colors come within a few seconds: blue and violet where it freezes, yellow to red where it is warm. Layers → Weather → Temperature names the time shown and the forecast it is from, and has the opacity and the key.
2. Click a place: the card says `Air` with °C and °F. Compare it with a weather report for a flat place; a few degrees off is normal.
3. Demo time eight days ahead: another map. A month ahead, and before 1940: no colors, no requests, and the status says why.
   Demo time 2003-08-08 15:00: the heat wave over France is deep red, and the status says "From ERA5".
4. Playback at 1 h/s: the heat of the afternoon moves westward over the land.
5. Turn it off: no more requests to `storage.googleapis.com` for `ecmwf-open-data` or `arco-era5`.

## Air pressure

Scenario `air-pressure` has a recorded field. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Air pressure. Lines come within a few seconds, with H and L and their pressures. Compare the largest highs and lows with a published weather map for the same hour.
2. Layers → Weather → Air pressure names the time and the forecast. Highs and lows, Values on the lines, color, and thickness each change the map at once.
3. Click between two lines: the card says `Air pressure` in hPa and inHg, between their values.
4. Turn on Temperature as well: both show the same time.
5. Demo time 1953-02-01 00:00: the North Sea flood storm, a low of 974 hPa at the German Bight with close lines over the sea west of it.
6. Playback at 1 h/s: lows travel mostly eastward outside the tropics, without a blank between maps.

## Wind and the jet stream

Scenarios `wind` and `jet-stream` have recorded fields and hold the arrows still. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Wind. Arrows come within a few seconds and run on, faster where they are longer. They go counterclockwise around a low north of the equator and clockwise south of it; with Air pressure on, mostly along its lines.
2. Zoom in: more arrows come between those that were there, and none of those moves to another place.
3. Click a place: the card says `Wind` with km/h and mph, where it comes from, and gusts. Compare it with a weather report.
4. Jet stream: bands of arrows from west to east around both halves of the Earth, pink where they are fastest, nothing near the equator. The card says `Wind 10 km up`.
5. Layers → Weather: the number of arrows, moving or still, opacity, and the key for each.
6. Ask the system for less motion: the arrows stand still, with their heads.
7. Demo time 1953-02-01 00:00: strong wind from the north over the North Sea, without gusts on the card. 1939-12-31: no arrows, no requests, and the status says "known from 1940 on".
8. Playback at 1 h/s: arrows bend and stretch where they are, without a flicker or a blank. No request for gusts.

## The sea

Scenarios `sea-temperature` and `sea-warmer-colder` have recorded maps. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Sea temperature. Colors come within a few seconds and sharpen once. Layers → Sea names the day, one or two days before the time shown, and has the opacity and the color key.
2. Click the sea: the card names the temperature. On land it says nothing of the sea.
3. Turn on Warmer or colder sea as well: a line under it says that the colors mix.
4. Demo time 2015-11-20, Warmer or colder sea only: red along the equator from Peru to the middle of the Pacific.
5. 1998-01-15 shows the temperature only; 1975 and 2031 show none and say why.
6. At 1 day/s Sea ice changes every 4 days without a blank between the maps.
7. Turn all off: no more requests to `gibs.earthdata.nasa.gov` for `GHRSST`.

## Waves and sea currents

Scenarios `waves` and `sea-currents` have recorded fields and hold the arrows still. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Waves. The sea has colors within a few seconds, with arrows that run over them. Land and the ice around the poles have neither. Zoom in on a coast: no arrow reaches inland.
2. Click the sea: the card says `Waves` with meters and feet, where they come from, and the seconds between them. On land it says nothing of them.
3. Daily sea currents: the Gulf Stream along Florida and out into the Atlantic, the Kuroshio past Japan, the Agulhas around South Africa with eddies behind it, and bands along the equator. The card says `Sea current` and where it flows to.
4. Layers → Sea: the number of arrows, moving or still, opacity, the key, and the status of each.
5. Demo time 2005-08-29 12:00: waves above 9 m south of New Orleans, and currents "as the mean of that day".
6. 2024-06-01: waves only; the status of the currents names the months that neither source has. 1953-02-01: high waves in the North Sea; currents "known from 1993 on" and no request for them.
7. Turn both off: no more requests to `storage.googleapis.com` or `ogs-arco-ocean.s3.eu-south-1.amazonaws.com`.

## Fire danger and drought

Scenarios `fire-danger` and `drought` have recorded maps. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Fire danger. Colors come within a few seconds and sharpen once. Layers → Fire danger and drought names the day, and has the opacity and the key.
2. Demo time five days ahead: the map changes to the forecast of that day. Two weeks ahead shows none and says why.
3. Drought: the day named is four to six weeks before the time shown. Ahead of now there is none.
4. With both on, a line says that one covers the other. Click the land: the card has a line for each.
5. 2022-08-11 shows Drought only: fire danger starts in 2024 and asks for nothing.
6. Turn both off: no more requests to `emergency.copernicus.eu`.

## Aurora

Scenario `aurora` has a recorded forecast. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Aurora. "Loading the aurora forecast." gives way to "Aurora forecast for HH:MM UTC.", a time within about an hour from now, and the glow appears without another click.
2. The glow lies in a ring around each magnetic pole, on the night side only. In December and January the south has little or none; in June the north.
3. Layers → Weather → Aurora brightness changes the glow at once, and does not fetch again.
4. Show another day: the glow goes, and the Weather topic says the forecast is for the next hour only.
5. Zoom in: the glow stays smooth, without squares or a seam at 180°.
6. Offline from the start: "The aurora forecast cannot be reached, so none is shown."

## Volcanoes

Scenarios `volcanoes` and `volcanoes-resting` have a recorded list. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Volcanoes. Within a few seconds: "N volcanoes listed as erupting at the time shown, by NASA. Days and places are approximate, and the list is not complete.", N around 35, and that many cones.
2. Click Etna or another cone. The card begins with "Etna, listed as erupting since …" and "Stratovolcano, 3,357 m high", clear of the close button, and Add pin names the pin after the volcano.
3. Layers → Earthquakes, volcanoes, floods, fires has the color, the names, and the same status. Resting volcanoes adds about 1,570 small pale cones. Click Fujisan: "Stratovolcano, 3,776 m high", "Last known eruption: 1700 to 1799". They stay when the time is set to 1975, where NASA lists nothing.
4. 1980-05-18: Mount St. Helens. 2010-04-15: Eyjafjallajökull. The first past time loads the whole list, once; playback at 1 week/s from there asks for nothing more.
5. 1970 and 2030 show none and say why.
6. Turn it off: no more requests to `eonet.gsfc.nasa.gov`.

## Floods

Scenario `floods` has a recorded day. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Floods. Within a few seconds: "N floods listed at the time shown, by GDACS …", and that many marks. In a quiet week N is about 5.
2. 2021-07-28: 16, with red ones in China and India. Click India's: "Flood in India", its days, what red means, and a link that opens its page at GDACS.
3. At 1 day/s from there the marks come and go without a blank, one request for every ten days; at 1 week/s there are none, and the status says why.
4. 1984 and next month show none and say why, and ask for nothing.
5. Layers → Earthquakes, volcanoes, floods, fires: Severe floods only leaves the orange and red ones; Countries of floods turns the names off.
6. Turn it off: no more requests to `gdacs.org`.

## Wildfires

Scenario `wildfires` has a recorded day. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Wildfires. Within a few seconds fires appear, most of them in the tropics, and the status says what they are and that they are not for safety decisions.
2. Zoom in on a dense region: more fires appear, and those that were there stay and keep their strength. Drag the map: nothing flickers. Names and pins stay above the fires.
3. Click a fire: "Fire or other heat, N MW", when it was seen, then the place.
4. 2005-08-28: fires from MODIS, fewer. 2024-03-22: fires although NOAA-20 has none for that day. 2001-01-01: none, "Fires are known from July 2002 on."
5. At 1 h/s and 6 h/s fires keep coming without a blank; at 1 day/s there are none, and the status says why.
6. Layers → Earthquakes, volcanoes, floods, fires: Strong fires only leaves the larger ones; the color changes all.
7. Turn it off: no more requests for `Thermal_Anomalies`.

## Tropical storms

Scenario `tropical-storms` has a recorded day. Live, in ordinary current time with the network on:

1. Config → Layers → Show or hide → Tropical storms. Within about ten seconds the status names the storms, or says there is none, and how many may form, with the time of the forecast. A third of the time there is no storm.
2. 2026-12-07 13:00 UTC: Bertrand, category 3, with its path, dashed forecast, possible paths in a violet glow, and a dotted line for what came after. Click it: name, category, wind, time of the bulletin, "Not a warning service".
3. 2026-04-08: Maila, and Vaianu near 180°, whose paths and glow cross the line without a seam.
4. 2013-11-07: Haiyan at category 5, without possible paths, which begin in August 2023. 1979-12-01: none, and the status says since when storms are on record.
   2005-08-28 18:00 UTC: Katrina at category 5 in the Gulf of Mexico, credit NOAA IBTrACS. From 2005-08-01 at 1 day/s and 1 week/s the season plays without gaps.
5. Layers → Weather → Tropical storms: each part turns off alone, and Look ahead shortens paths and glow.
6. Turn it off: no more requests to `gdacs.org` or `storage.googleapis.com`.

## Live flight

Scenario `live-flight` has a recorded track. Live, with `./dev up` or `./dev preview` and the network on:

1. Press `F` and enter a long flight that is in the air now. After a few seconds the panel has its place, altitude, speed, aircraft, and where its track begins, and "N of 500 lookups left today".
2. The map has the aircraft on the way it came, pointing the way it flies. Where nobody heard it, over an ocean or a desert, the way is dashed.
3. Follow keeps it in the middle, and Target names it. Stop following, or Remove, gives the map back.
4. Enter `XX 9999`: "Nobody hears this flight now." Enter `???`: "This is not a flight number."
5. Hide the page, or show another day: no more requests to `/relay/`.
6. Config → Extras: save a key, and it says so; the field is empty and shows "A key is set". The key is in neither `localStorage`, `document.cookie`, nor an exported settings file. Remove key takes it away.
7. Serve `dist/` with a plain file server: the panel says that flights need the app's own server.
8. `./dev site`, then http://localhost:8080: the panel counts from 25 lookups, not 500. With every live layer on, the browser console has no message about the content security policy.

## All aircraft

Scenarios `live-aircraft` and `live-aircraft-near` have made-up aircraft. Live, with `./dev up` or `./dev preview`, the network on, and an OpenSky account of your own:

1. Press `F` and switch on "Show all aircraft in the world" without an account: the line below says that it needs one, and where to enter it.
2. Config → Extras → OpenSky: enter the API client. Save account waits for the terms to be accepted. A wrong secret is refused by name; the right one empties the fields.
3. Within seconds the map fills, and the line says how many aircraft there are and when they were heard. They move on every 5 seconds.
4. Zoom in: shapes, then call signs. Click an airliner: its card follows it, and Watch this flight finds it in the Flights panel.
5. Switch the layer off, hide the page, or show another day: no more requests to `/relay/aircraft`.
6. The client ID and secret are in neither `localStorage`, `document.cookie`, nor an exported settings file. Remove account clears the map.
7. `./dev site`: Extras says that this site does not offer it.

## Earthquake live provenance and filters

Ordinary non-scenario current time (`http://localhost:1420/` with no `?scenario=`):

1. Open Config → Layers → Show or hide. Check Earthquakes. Expect “Earthquake data loading…” then either live (optionally with snapshot age) or unavailable. Four canned worldwide quakes must not appear as live.
2. Open Layers → Earthquakes. Factory: Minimum magnitude 2.5+, Maximum age 24 hours, Earthquakes only on, Show earthquake labels on, Label minimum magnitude 4.0+, Show label on hover on. The map should read as a global earthquake map, not a wall of micro-event titles. M4+ events stay labeled; smaller visible markers are unlabeled until hovered.
3. Change Minimum magnitude and Label minimum magnitude: markers/labels update on the next frame with no USGS refetch. Zoom in: events below the label minimum gain labels, M3.5 at 2×, M3 at 4×, M2.5 at 8× with the factory minimum.
4. Set Maximum age to 1 hour: only recent markers remain; no refetch. Hover only those remaining markers.
5. Show earthquake labels OFF, hover ON: marker-only map; hovering one visible marker shows one compact `M#.# · place` label; leaving the marker clears it. Hover OFF: pointer produces nothing.
6. Historical time (for example 2011-03-11 20:00 UTC) with Earthquakes still checked: “Loading past earthquakes…”, then the catalogue’s events of that day. The M9.1 off Japan has its label, and the aftershocks around it do not cover it. A future time says earthquakes cannot be shown, and shows none. Return to current: acquisition/reuse without re-checking the box.

7. Set Maximum age to 30 days: "Older ones come from the USGS catalogue.", and within a few seconds a month of earthquakes, fading with age, two more requests to `fdsnws`. Back to 24 hours: they go, and no more such requests follow.
8. 2011-03-20 12:00 UTC with 30 days: a dense cluster off Japan. Click in the large ring: "M9.1 · 2011 Great Tohoku Earthquake, Japan", 9 days ago, its depth, shaking, how many felt it, and a link that opens its USGS page. At 1 day/s earthquakes keep coming without a blank.
9. Color by: One color turns all orange and hides the key. Fade with age off: old and new look alike.

Scenario `earthquakes-month` has a recorded month. Use `http://localhost:1420/?scenario=earthquake-presentation` when USGS is unavailable. Confirm the DEV banner and UTC `2026-08-21T16:00:00.000Z`. Status must say DEV fixture, not live. Factory filters should leave a readable marker set; All + labels same as marker restores dense labels without crashing.

## ISS presentation controls (`iss-presentation`)

Use `http://localhost:1420/?scenario=iss-presentation`. Confirm the DEV banner id and UTC `2026-08-06T01:17:00.000Z`. Open Config → Layers → Space objects. Each control must change the map on the next frame; do not wait for a TLE refresh, resize, or an unrelated edit. Restore factory values after each extreme.

- Orbit track OFF: trajectory lines gone; current glyph and `ISS` label remain. ON: lines return immediately.
- Distinct past (red) and future (green): both on; past off leaves only future; future off leaves only past; each restore is immediate.
- Past horizon 60 min → 15 min → 1 orbit → 3 orbits → 6 orbits (and matching future): line extent grows immediately from local SGP4, without a TLE fetch. Distant revolutions are fainter. No world-spanning seam lines.
- 1 orbit / 1 orbit: one previous revolution and one future revolution around the current marker; Earth-rotation ground-track shift; no false world-spanning lines.
- 3 orbits / 3 orbits: multiple sinusoidal passes; older/farther tracks fade; current glyph remains obvious; map stays readable.
- 6 orbits / 6 orbits: no renderer failure; fading still quietens distant passes; no giant seam lines; acceptable interaction.
- Asymmetric: past 6 orbits / future 1 orbit, then the reverse. Independent extents and colors.
- Silhouette glyph Extra large: `#ff00ff` then `#00ff00` must visibly recolor the station; restore default cyan family and Medium / Dot afterward. Dot color must remain independent.
- Orbit base color: label (and past track when still linked to that color) changes immediately.
- Line thickness Thin / Normal / Thick.
- Glyph Dot ↔ ISS silhouette; size Small / Medium / Large / Extra large; conditional dot vs silhouette color.
- Show ISS label OFF removes the text immediately; ON restores it; the marker remains.
- Show visibility area ON: a circle around the station, in the orbit base color, moves with it. OFF: the picture is as before.

This scenario must not fetch CelesTrak or Where the ISS at. Production ordinary mode still hides ISS when no live TLE can be acquired.

## Satellites

Scenarios `satellites` and `satellites-all` have recorded orbits. Live, in ordinary current time with the network on, and not more than once in two hours, since CelesTrak refuses a file that was asked for since its last update:

1. Config → Layers → Show or hide → Satellites. Tiangong and Hubble appear, with names, areas, and paths, after two requests to `celestrak.org`. Compare their places with another tracker.
2. Layers → Space objects: turn on Navigation satellites. One more request; some 150 marks, without names on the whole world, with names when zoomed in.
3. Click one: its card, path, and area. At a higher speed the card goes along with it. Close to a pole the area reaches across the whole width of the map, closed along the edge.
4. Visibility areas: All satellites gives faint outlines; None takes all away.
5. Target → Tiangong: the map goes along with it, also after a reload. A click on it opens its card and does not change the target.
6. 7 days from now with Hubble and Navigation on: no Hubble, and the status says that only high ones are shown. 30 days from now: none, and the status says why.
7. Turn groups off and on, and reload: no second request for the same group.

## Current vs historical dynamic-layer smoke

Ordinary non-scenario current time (`http://localhost:1420/`, no `?scenario=`):

- Enable Earthquakes, Clouds, and ISS orbital track. Wait for acquisition.
- Confirm live USGS events, a white/gray GIBS Band13-derived cloud overlay with honest mosaic/observed status, and an ISS track with a current-position marker labeled `ISS` that sits **on** the track (not at an arbitrary future endpoint unless the future window is 0).
- If GIBS is blocked, Clouds is unavailable — do not treat a recorded fixture as live. If CelesTrak is blocked, a secondary live TLE (Where the ISS at) may still succeed; classify the actual provider. If all live TLE sources fail, ISS is unavailable — do not treat a canned Africa/Pacific fixture as a live current position.

Historical Demo (for example 2017-08-21) with those three still checked:

- The clouds overlay must disappear, as its archive begins in 2021; earthquakes and the ISS are replaced by those of the shown time. Fixture must not substitute. Physical cloud illumination participation stays off either way.
- Show or hide checkboxes stay checked. Each says what is shown; clouds say the archive does not go back this far.
- Return to current time (static mode or Demo reset to near-now) without re-toggling: the three sources restore.

## ISS live external comparison

At a recorded UTC, compare Libration’s product-instant SGP4 sample to a reputable tracker (NASA if accessible, otherwise where-the-iss.at or equivalent). Record TLE epoch, wall-clock age, Libration lat/lon, external lat/lon, and approximate ground distance. Target ≤ 100 km. A Japan-versus-Mongolia class disagreement is a failure, not a rounding difference.
