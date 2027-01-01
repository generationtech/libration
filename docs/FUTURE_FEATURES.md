# Future features

## Purpose

This document preserves the future-feature inventory that has accumulated during Libration development.

It is not a commitment to implement anything. It is a retention document so that good ideas are not lost when they are deliberately deferred.

**It is not a status surface.** For what the product does today see [`docs/IMPLEMENTATION.md`](IMPLEMENTATION.md). Nothing here should be read as approved or scheduled work; an idea reaching this list means only that it was worth keeping.

The Eclipse System (E1–E6) is production. Remaining ideas in [Moon, Sun-Moon-Earth, and observer astronomy](#moon-sun-moon-earth-and-observer-astronomy) are unapproved. Strategic next direction is scene camera then scene reference frame ([`docs/ROADMAP.md`](ROADMAP.md)), not this inventory.

## Status vocabulary

- **Candidate** — worth considering later.
- **Planned** — a likely direction, not current work.
- **Blocked** — depends on architecture that does not exist yet.
- **Rejected** — intentionally not desired.

Several sections describe extensions to subsystems that already exist. Those subsystems are described in [`docs/IMPLEMENTATION.md`](IMPLEMENTATION.md), and work in those areas should **extend** them rather than introduce parallel mechanisms — see design principles 7–9 in [`docs/PROJECT_STRATEGY.md`](PROJECT_STRATEGY.md).

## Moon, Sun-Moon-Earth, and observer astronomy

This family is the retained product intent from the post-[LIB-011](work/LIB-011-observer-oriented-lunar-libration.md) architecture discussion. Moon visual development through LIB-011 is complete. The Eclipse System through E6 is production ([LIB-012](work/LIB-012-eclipse-system-architecture.md) through [LIB-019](work/LIB-019-eclipse-product-polish.md)). Ranking below is future-work preference only: it is not permission to start implementation, and it is not an E7.

Strategic pointer: [`docs/ROADMAP.md`](ROADMAP.md) (phase 7 of the plan). Current development state: [`docs/STATE.md`](STATE.md). What already exists: [`docs/IMPLEMENTATION.md`](IMPLEMENTATION.md).

### Ranking

| Rank | Role | Entry |
|------|------|--------|
| 1 | Preferred remaining direction | [Lunar visibility and moonlight geometry](#lunar-visibility-and-moonlight-geometry), shipped except intensity contours |
| 2 | High-value follow-on | [Reference-city Moon altitude and azimuth](#reference-city-moon-altitude-and-azimuth), shipped except the always-visible status |
| 3 | High-value follow-on | [Lunar nodes and eclipse relationships](#lunar-nodes-and-eclipse-relationships), shipped except the 18.6-year cycle |
| 4 | Later Moon enhancement | [Earth-Moon distance, perigee, and apogee](#earth-moon-distance-perigee-and-apogee), shipped except the Micromoon name |
| 5 | Later Moon enhancement | [Symbolic lunar surface and face orientation](#symbolic-lunar-surface-and-face-orientation) |
| 6 | Longer-term product direction | [Astronomical Events](#astronomical-events), shipped except meteor showers |
| 7 | Longer-term product direction | [Accessible versus technical terminology](#accessible-versus-technical-terminology) |

### Visual-design principle

Apply design principle 9 in [`docs/PROJECT_STRATEGY.md`](PROJECT_STRATEGY.md): the default map should remain beautiful and usable as an ambient display. Do not add large map-spanning geometry merely because it can be calculated. Large geographic effects should earn their visual footprint by communicating important geographic information. Prefer small decorations on existing geometry when possible.

For this family, distinguish three roles:

| Role | Suitable for continuous display? | Examples in this family |
|------|----------------------------------|-------------------------|
| **Ambient astronomy** | Yes | Sun and Moon glyphs, phase, libration, lunar locus, solar analemma, planetary subpoints/tracks/loci, Milky Way zenith ribbon and GC altitude contours, illumination |
| **Explanatory astronomy** | Optional | Lunar horizon, nodes, altitude/azimuth, distance information |
| **Event astronomy** | Only when something unusual is approaching or occurring | Eclipse forecast bands, live eclipse alignment, dramatic beam/shadow visualization |

The point is to keep Libration an instrument, not a cluttered astronomy diagram.

### Eclipse System

**Production** through E6 ([LIB-012](work/LIB-012-eclipse-system-architecture.md) through [LIB-019](work/LIB-019-eclipse-product-polish.md); [`docs/IMPLEMENTATION.md`](IMPLEMENTATION.md)). Architecture and authority: [`docs/specs/scene/eclipse-system.md`](specs/scene/eclipse-system.md). There is no approved E7.

Shipped: offline NASA/Espenak–Meeus authority; global solar forecast and live footprint; lunar Earth-shadow on the Moon glyph; lunar advance forecast (separate 7-day horizon); **event-static lunar eclipse visibility footprint** ([LIB-054](work/LIB-054-static-lunar-eclipse-visibility-footprint.md)) with a configurable line color ([LIB-055](work/LIB-055-configurable-lunar-eclipse-footprint-line-color.md)); reference-city circumstances that never filter global truth; live alignment/beam; grouped configuration; event information; restrained labels; type filters; independent styling; factory solar/lunar masters on; honest unsupported-range copy. Instantaneous Moon-visible hemisphere geography was removed ([LIB-046](work/LIB-046-remove-lunar-eclipse-moon-visible-geography.md)) and is not restored by the footprint. [LIB-047](work/LIB-047-eclipse-tour-demo-playback.md) / [LIB-052](work/LIB-052-unified-demo-event-playback-and-milky-way-event-presentation.md) add Eclipse event playback under Data → Event playback as Demo-time navigation (not a second clock, not eclipse authority). [LIB-020](work/LIB-020-eclipse-reconciliation-and-lunar-forecast.md) is a post-E6 reconciliation, not E7. [LIB-021](work/LIB-021-lunar-eclipse-visual-reconciliation.md) is a later presentation reconciliation (map info panel, moonlight attenuation, spatial Earth-shadow, label avoidance), also not E7. [LIB-042](work/LIB-042-eclipse-presentation-semantics-and-label-placement.md) reconciles HUD/placard/map-label copy and moves solar event labels off the path onto the Sun/Moon cluster; it is not E7.

The following remain **unapproved** recoverable extras, not a continuation of the planned sequence:

- past/future active-corridor split
- swept penumbra union (E2 uses a representative greatest-eclipse partial outline)
- map click-inspect of eclipse overlays (scene pointer inspection remains Phase 11)
- atmospheric eclipse color (horizon shifts, corona, Purkinje, sky color); map illumination attenuation from local obscuration is production ([LIB-027](work/LIB-027-continuous-solar-eclipse-obscuration-shading.md))
- advanced style options beyond the E6 color / thickness / opacity families
- About-page authority provenance (identity remains durable internally)
- notifications

Do not treat those extras as approved work. Related inventory pointer: the [derived overlays](#derived-overlays) list below points here rather than keeping a separate one-liner.

### Lunar visibility and moonlight geometry

**Shipped, except intensity contours** ([LIB-122](work/LIB-122-lunar-horizon.md)): an optional line where the Moon is on the horizon, and a tint where it is up in a dark sky.

**Candidate.** Lines of equal moonlight strength or of equal Moon altitude, inside the lunar horizon.

### Milky Way observing quality

**Candidate.** [LIB-049](work/LIB-049-milky-way-terrestrial-visibility-geometry.md) shipped the zenith ribbon. [LIB-050](work/LIB-050-milky-way-visibility-geometry.md) shipped Galactic-center **altitude contours**. [LIB-051](work/LIB-051-milky-way-viewing-window-events.md) / [ADR 0018](decisions/0018-milky-way-viewing-window-is-a-reference-city-event.md) introduced a **reference-city Milky Way Viewing Window**. [LIB-057](work/LIB-057-milky-way-viewing-event-simplification-and-geography.md) / [ADR 0021](decisions/0021-one-primary-milky-way-viewing-event.md) collapsed Viewing / Strong / Prime into one primary window and added a **static peak-UTC line-only viewing footprint**. [LIB-052](work/LIB-052-unified-demo-event-playback-and-milky-way-event-presentation.md) / [LIB-053](work/LIB-053-multi-family-event-playback-and-mw-freeze-repair.md) keep sequencing under Data as one chronological Event playback stream. That is still not an aggregated observing-quality forecast: the footprint is event geography at peak UTC, not weather, transparency, or light pollution.

Keep four concepts distinct:

1. **Galactic ribbon** — where the band is overhead.
2. **Galactic-center altitude contours** — how high the bright central Milky Way is in the sky from each location (production as of LIB-050).
3. **Milky Way viewing window** — when the Galactic center is favorably elevated from the *reference city* under astronomical darkness and low modeled moonlight, with a static peak-UTC footprint (production as of LIB-057).
4. **Observing favorability** — a later aggregate. Not implemented.

A later feature could still combine:

- Galactic center altitude (LIB-050 contours already expose this geographically; LIB-051 already uses it for the city)
- fraction of the sampled Galactic plane/band above 10° / 20° / 30° (possible additional contours such as 25/50/75% of the band above 20°)
- astronomical darkness / Sun altitude
- Moon altitude, lunar phase / moonlight, lunar-eclipse attenuation
- optionally clouds
- potentially light pollution if an authority is introduced later

That would answer: “Where on Earth can the Milky Way be seen well right now?” Do not treat LIB-049 night-side emphasis, LIB-050 contour alpha, LIB-051/057 city windows, or the LIB-057 peak-UTC footprint as that forecast.

Related but distinct, also unapproved:

- **Milky Way Band Viewing Window** — a separate event family for northern observers when the Galactic *center* is poor but Cygnus/Cassiopeia band is high. Do not merge into GC windows.
- a terrestrial envelope of locations from which *some* portion of the band is above the geometric horizon (deferred from LIB-049 as semantically ambiguous)
- modest longitude-dependent band width without pretending to be photometry
- renaming Layers → Space objects to something like “Space & sky”
- a static “best latitude for Galactic-center culmination” helper (the moving altitude contours already communicate it)

Do not implement stars, constellations, photographic Milky Way imagery, or star catalogs as a side effect of this idea.

### Reference-city Moon altitude and azimuth

The sky panel ([LIB-121](work/LIB-121-sky-panel.md)) shows altitude, direction, rise, and set of the Sun and Moon for the reference city. It uses the same city as the chrome and the libration; do not create a separate Moon observer location.

Still a **candidate**: an optional compact status that is always visible, associated with the reference city. Conceptual example only, not syntax or placement: `☾ +38° · SE`. Related chrome inventory: [status readouts](#display-chrome) and [current reference city readout](#display-chrome). The panel could also gain the Moon's phase, illuminated percentage, and distance.

### Lunar nodes and eclipse relationships

**Shipped** ([LIB-123](work/LIB-123-moon-orbit.md)): the lunar locus marks both coming nodes and names the eclipse the Moon makes at each. The sky panel gives their times and how far the Sun is from them.

**Candidate.** Showing the ~18.6-year turning of the nodes. Lunar **standstill envelopes** are a separate unapproved overlay idea, related to the same cycle.

Prefer restrained decorations over additional large map-spanning lines.

### Earth-Moon distance, perigee, and apogee

**Shipped** ([LIB-123](work/LIB-123-moon-orbit.md)): the sky panel gives the Moon's distance, apparent size, whether it is coming closer, and its next perigee and apogee.

**Candidate.** Naming a **Micromoon**. Supermoons are named and defined in [ADR 0049](decisions/0049-seasons-supermoons-and-conjunctions-defined.md).

**Do not** resize the Moon glyph by distance. Its size is the user's choice, with clear semantics.

A product-wide accessible-versus-technical terminology preference, if ever introduced, should apply here; see [Accessible versus technical terminology](#accessible-versus-technical-terminology).

### Symbolic lunar surface and face orientation

**Candidate.** Later Moon enhancement. This refines the earlier “apparent lunar orientation / lunar north rotation” backlog idea. LIB-011 shipped map-versus-observer **libration-marker** orientation; that marker-frame rotation is **not** this item.

Preferred first realization: a **symbolic** lunar surface, not a photographic texture. Conceptually a small number of recognizable simplified maria / surface features so that actual apparent movement of the lunar face becomes visible.

The purpose is not lunar cartography. The purpose is to let the observer perceive libration rocking, apparent face orientation, and lunar-north / sky orientation.

Preserve independence among:

1. phase;
2. libration indicator (ring / crosshair / off);
3. symbolic lunar surface detail.

A future user should be able to use these together or independently. Complements, and must not replace, the existing optical-libration mark.

Reuse the observer-frame foundation established by LIB-011 rather than creating a competing orientation model.

Prefer an experimental / DEV visual exploration before committing to production surface detail.

### Astronomical Events

**Shipped, except meteor-shower peaks** ([LIB-128](work/LIB-128-astronomical-events.md) to [LIB-131](work/LIB-131-event-notices.md)): solstices, equinoxes, supermoons, and conjunctions beside the eclipses, in playback, in a browser, and above the clock.

**Events must follow product time.** If the user accelerates demo time by months or years, future event behaviour should eventually arrive, activate, and pass according to simulated time. Do not tie event detection to wall-clock time. See the time model in [`docs/IMPLEMENTATION.md`](IMPLEMENTATION.md) and [ADR 0004](decisions/0004-one-canonical-utc-instant-per-frame.md).

### Accessible versus technical terminology

**Candidate.** Longer-term product-wide presentation preference. Recorded here because distance / perigee / apogee and eclipse language will need it; not a complete terminology-system design.

Conceptually two styles:

- **Accessible / familiar** — the normal / default experience (for example Supermoon, Micromoon, everyday eclipse wording).
- **Technical / precision-oriented** — more exact terminology, quantities, units, and distinctions.

Do not settle the preference name, schema, or complete consequences now.

## Map layers not yet built

**Authoritative** for which map layers remain, what each needs, and the order to build them in. The owner accepted this survey on 2026-12-30. The lists under [Maps and base-map families](#maps-and-base-map-families) and [Scene layers](#scene-layers) keep detail; where they differ from this section, this section wins. When a layer ships, change its row here.

### Preferred order

1. **Aurora** (**shipped** 2026-12-30). It glows on the night side and moves with the Sun, so it suits a wall screen best.
2. **Volcanoes** (**shipped** 2026-12-30), to go with the plate boundaries (**shipped**). They explain the earthquakes already on the map.
3. **Rain and snow** (**shipped** 2026-12-30). It goes with the clouds. The [roadmap](ROADMAP.md) excludes other weather beyond clouds, so storms and wind each wait for the owner's word.
4. **Time lines:** time zone boundaries, the date line and civil date, noon and midnight. The owner chose this one to be built first; **shipped** 2026-12-30.

### Live layers

Sources were called on 2026-12-30. "Open" means it answered without a key and allows direct browser access (`Access-Control-Allow-Origin: *`).

| Layer | Source | Finding |
|---|---|---|
| **Aurora forecast** | NOAA SWPC `services.swpc.noaa.gov/json/ovation_aurora_latest.json` | Open; [public domain](https://www.weather.gov/disclaimer). A 1° world grid, about 0.9 MB, forecast 30 to 90 minutes ahead. **Shipped** ([LIB-150](work/LIB-150-aurora-forecast.md)). Past auroras are not covered: the feed keeps none, and they would need a model run on the past Kp index |
| **Rain and snow** | NASA GIBS WMS, `IMERG_Precipitation_Rate_30min` | Open. Half-hourly since 1998; the newest is 5 to 8 hours old. Sparse near the poles. **Shipped** ([LIB-151](work/LIB-151-rain-and-snow.md)) |
| **Volcanoes** | [NASA EONET](https://eonet.gsfc.nasa.gov/what-is-eonet) v3, `category=volcanoes` | Open; 36 erupting now, about 1180 eruptions since 1980. NASA offers it for general information, with approximate days and positions. **Shipped** ([LIB-152](work/LIB-152-volcanoes.md)). USGS lists only US volcanoes; the Smithsonian service sends no browser access header, and its terms could not be read |
| **Tropical storms** | GDACS; NHC; IBTrACS for the past | Checked 2027-01-01; waits for the owner's word. Free, every ocean, with forecasts. See [Tropical storms](#tropical-storms) |
| **Wildfires** | GIBS `VIIRS_NOAA20_Thermal_Anomalies_375m_All`; EONET | Open, daily. Very dense; needs thinning. EONET mixes in planned burns |
| **More spacecraft** | [CelesTrak](https://celestrak.org/usage-policy.php) `gp.php?GROUP=stations` | Open. Same data as the ISS layer; fetch once per two-hour update. China's Tiangong first |
| **Rain radar** | [RainViewer](https://www.rainviewer.com/api.html) | Open, but personal and educational use only, which limits a public release. Patchy coverage |
| **Smoke and air quality** | GIBS `MODIS_Combined_Value_Added_AOD` | Open, daily. Large gaps between passes: a poor picture |
| **Sea surface temperature** | GIBS `GHRSST_L4_MUR_Sea_Surface_Temperature` (also `_Anomalies`) | Open, daily, complete. Its rainbow needs new colours |
| **Sea ice** | GIBS `GHRSST_L4_MUR_Sea_Ice_Concentration` | Open, daily, complete. Needs new colours |
| **Wind, pressure, temperature** | GFS and similar; not checked | Wind needs a vector-grid kind that does not exist: the largest build |
| **Lightning** | Not checked | Would reuse `pointFeatures` |
| **Severe weather warnings** | Not checked | Needs a safety and provenance design first |
| **Live aircraft** | OpenSky (whole world), adsb.lol (one flight) | One flight by its number, without an account: **shipped** ([LIB-153](work/LIB-153-live-flight.md)). The whole world, with the user's own OpenSky account: **shipped** ([LIB-157](work/LIB-157-all-aircraft.md)). Planned next: **airplanes.live**, for positions over the oceans. Flight numbers proper wait. See [Live aircraft](#live-aircraft) |
| **Ships** | NOAA ship reports; Pelyr; Global Fishing Watch | Checked 2027-01-01; waits for the owner's word. No free live feed covers the oceans in full. See [Ships](#ships) |

### Live aircraft

Checked on 2026-12-30. The owner approved the first level, one flight without an account, and it is **shipped** ([LIB-153](work/LIB-153-live-flight.md)). So is the second, every aircraft from OpenSky with the user's own free account ([LIB-157](work/LIB-157-all-aircraft.md)). The third, the user's own paid plan, comes after it: **airplanes.live is the planned provider** (owner, 2027-01-01), in place of FlightAware.

- **Relay needed.** OpenSky allows only its own site's browsers, and adsb.lol and adsb.fi sent no browser access header. airplanes.live wants a key.
- **Whole world:** OpenSky `states/all`, 0.96 MB, 7298 aircraft, 6338 of them flying. A call costs 4 credits: 100 calls a day without an account, 1000 with a free one. Its terms page refused to be read; a copy of its data license allows non-profit research and education, commercial evaluation, and government use, and nothing else. **Ask OpenSky before use.**
- **One flight:** adsb.lol, ODbL 1.0, 500 calls a day without a key, 1000 with a free one. `v2/callsign/…` gives the aircraft, `1/trace/full/…` its track. `v2/type/B738` gives all aircraft of a type in the world, so some 25 calls (an estimate) would give most airliners without OpenSky, but seldom.
- **Coverage** is by receivers on the ground: 3864 of those flying were over North America, 40 over Africa, 3 over the North Atlantic.
- **Flight numbers** are not sent, only call signs. BA117 is BAW117, but some call signs end in letters and have no flight number in them: 7% of airline flights at that moment, 31% in Europe.
- **From and to:** adsb.lol's route service did not answer. adsbdb answers browsers, but its route data may not be copied or published without permission. The start of the track gives the departure airport.
- **Past times:** adsb.lol has whole days as downloads; nothing suited to this map.
- **Accounts** (owner, 2026-12-30). Three levels, each with more than the one before: no account; the user's own free account with a data provider; the user's own paid plan with a data provider. Libration sells nothing, and takes no part in the payment. The public must never use the owner's account. An account does not lift the browser rule: OpenSky answers other sites' sign-in, but not their data requests, so a relay is needed either way. Keys stay in each user's browser and pass through the relay, which stores none; they are never in the saved configuration, the settings file, or the web build ([ADR 0058](decisions/0058-the-public-server-keeps-nothing.md)).
- **Purpose** (owner, 2026-12-31). Libration is for personal use, first of all a screen on a wall in the owner's house. The repository is public so that others may run it for their own personal use. A public instance is undecided and must not limit what is built, above all where a source needs the user's own key or password: whoever uses it decides that for themselves. So sources for personal or non-commercial use are acceptable for live data. What the repository itself may contain has not changed ([ADR 0059](decisions/0059-every-third-party-thing-is-in-one-register.md)).
- **Mid-ocean positions** (checked 2026-12-31). OpenSky hears aircraft only from the ground, so the North Atlantic between the coasts is empty. The owner wants real positions, not estimates, and will not pay enterprise prices.

#### Planned: airplanes.live

The user's own key, as another source under Extras, filling in where OpenSky has nothing.

- **Why:** it says its API returns ADS-C, the positions aircraft report themselves over oceans, beside ADS-B and MLAT. Of the sources that say so, it is the cheapest with room for a wall display.
- **Cost:** Explorer, $25 a month, 250,000 requests, no commercial use; from search results, not read on its own page. Feeders are said to get access free, and keys may be had by writing to them. Without a key the API answers 403.
- **Not proven:** how many aircraft it has over the Atlantic. Its pages refuse automated reading, so its terms are unread too.
- **Before building:** (1) look at its public map between Newfoundland and Ireland, late evening US Eastern time, for aircraft far from both coasts with ADS-C as their source; (2) read its terms: showing on a private screen, use beside OpenSky and adsb.lol, credit, storage; (3) with a key, check that the API returns the same aircraft as the map, and how large an area one request covers.
- **To build, if it passes:** a provider in the relay with its key kept as OpenSky's is ([ADR 0060](decisions/0060-all-aircraft-with-the-users-own-account.md)); joining by aircraft address, newest position first; the age and source of each position shown, since ADS-C can be many minutes old; its entry in the licence register; and the FlightAware text under Extras replaced.
- **If the ocean is empty there too:** leave the gap.

#### Other flight trackers

- **AvioADSB:** free, CC BY-NC 4.0, no key needed (100 requests a day). `/v1/adsc` works, but had 19 aircraft in the world in an hour and none over the Atlantic, from 17 datalink stations. Second choice; check again as it grows.
- **Flightradar24 API:** $9, $90, or $900 a month for 30,000, 333,000, or 4,050,000 credits; 6 credits an aircraft, at most 20, 300, or unlimited aircraft an answer. Some 400 aircraft over the North Atlantic (an estimate) make $90 about 5 refreshes a day. Its website has shown Aireon satellite positions every 15 minutes since February 2026; its API pages name only ADS-B, MLAT, and estimates.
- **adsb.lol, adsb.fi:** free; nothing beyond the waters off Ireland at 03:30 UTC.
- **ADS-B Exchange:** $10 a month for 10,000 requests, non-commercial, from search results. Nothing found about oceans.
- **AirNav Radar:** $120, $300, or $1,000 a month for 10,000, 50,000, or 250,000 credits, about one an aircraft by a third party's estimate. Advertises satellite data; whether the API has it mid-ocean, and its terms, are unknown.
- **FlightAware AeroAPI:** ruled out. Aireon data only from $1,000 a month; its standard agreement covers only the licensee's own aircraft; use beside another live source needs written permission.
- **Spire:** ruled out by price, by quote only. Technically the best fit: each position marked satellite or ground, and terms of 2021 that cover showing aircraft on a map.
- **A shortwave receiver at home (HFDL):** some airliners report their position by shortwave. A one-time cost, perhaps $100–300; from general knowledge, not checked.

### Ships

Checked on 2027-01-01. The owner put this in the backlog the same day; it is not approved to build. Ships send their position by AIS, which shore stations hear only near the coast; the oceans need satellites.

- **NOAA ship reports** (`ndbc.noaa.gov/data/realtime2/ship_obs.txt`): open, no account, 24 hours of weather reports from ships, each with its position. Measured over 24 hours, leaving out positions that repeat: about 135 to 320 positions in most hours, 5 to 12 of them in the mid-Atlantic and 6 to 38 in the mid-Pacific. Names are withheld (`SHIP`), so there are no names or tracks. To leave out: fixed stations under the same label, 125 positions. No browser access header, so it needs the relay. Its terms are still to be read.
- **NOAA OSMC** (`osmc.noaa.gov/erddap/tabledap/OSMC_30day`): open, no account, CC0. The same kind of reports with an id for each ship, "WMO id or Ship call sign", so ships can be followed and have tracks; 30 days by its title. Measured over 24 hours: 870 ships, 429 of them clearly moving, of which 18 passed the mid-Atlantic and 39 the mid-Pacific; 3 reports a ship (median). At 05:46 UTC it ended at the midnight before, so it seems to be filled once a day. Together with the newest hours from NDBC it is the best free view of the oceans found.
- **Pelyr:** free key, no receiver, non-commercial, with credit. Ships near coasts, many with names, in a box of longitude and latitude: 2 requests a minute, at most 1,000 ships an answer, no box across the 180° meridian, no browser access header. So it suits a region, not every coast at once; its stream covers 3.5 million km² on the free plan. Satellite data is not in the free plan. The [licence](https://pelyr.com/pelyr-data-license) asks for the credit wherever ships are shown, and for that of every source in the answer. Not tested: it needs a key.
- **Global Fishing Watch:** free key, non-commercial, CC BY-NC 4.0. `public-global-presence` has all vessel types by the hour, but ends 96 hours ago, without single ships' tracks. Suits a layer of where ships have been. Its cover of the open ocean was not tested.
- **AISHub:** the whole network's ships, by name, once a minute, free to those who share a receiver that hears at least 10 ships and runs 90% of the time. Showing ships in an app is allowed, with credit; passing on raw data is not. Shore stations. The owner will not run a receiver (2027-01-01).
- **Open Waters AIS:** free personal token; Norway, Finland, and volunteers; 20° by 20° at most, no world view. **Digitraffic:** open, Finland only, 542 ships in the last hour. **BarentsWatch:** free account, Norwegian waters.
- **aisstream.io:** closed on 2026-12-31. **AISWire:** one harbour so far.
- **Paid, with satellites:** VesselFinder API, 330 EUR for 10,000 credits; a third party says 10 credits for a satellite position. Datalastic does not say whether it has satellite data. Too dear for a map of the world.
- **Order, if approved:** OSMC with the newest NDBC reports first; then Pelyr with the user's own key, for named ships near coasts; then Global Fishing Watch as a traffic layer.

### Tropical storms

Checked on 2027-01-01, when no storm was active anywhere by NHC, JTWC, EONET, and GDACS. Not approved to build: the [roadmap](ROADMAP.md) excludes weather beyond clouds. So the live feeds were read with storms that have ended.

- **GDACS** (UN and European Commission): every ocean, no account, answers browsers. Its list of events gives the storms, `polygons/getgeometry` the shape of each. Read for Bertrand, December 2026: the track so far, forecast positions, the cone of uncertainty, and wind areas in three strengths, some 470 KB a bulletin. It takes them from JTWC, NOAA, and the regional centres. Its [terms](https://www.gdacs.org/documents/2025/GDACS_Terms_of_use_Mar_25.pdf) name no licence and neither allow nor forbid showing the data; its quick-start calls the data free. Automatic, not for decisions. Since its terms are unclear, using it needs the owner's word.
- **NHC:** public domain. The official source for the Atlantic and the eastern and central Pacific, with cone, warnings, and areas that may form a storm. `CurrentStorms.json` needs the relay; the NOAA map service answers browsers. No other oceans.
- **JTWC:** the western Pacific, Indian Ocean, and south. Its RSS feed answers, but its site refuses automated reading. GDACS and EONET carry its tracks.
- **NASA EONET `severeStorms`:** answers browsers; 97 storms in 2026, with positions, times, and wind, no forecasts. Good for the recent past, in the way volcanoes work.
- **IBTrACS:** the record of all known storms, NOAA, three updates a week, answers browsers. 12 MB for three years, 146 MB since 1980, 333 MB in all. Open, with citation; commercial use follows WMO Resolution 40. Its terms need care before a cut of it goes in the repository.
- **Esri Active Hurricanes:** the same NHC and JTWC data, but under Esri's own licence agreement. Not needed.
- **Quiet times:** the world had no storm of 34 knots or more a third of the time from 1990 to 2025 (IBTrACS, every 6 hours): 60% in May, 36% in January, 6% in September. So an empty layer must say that there are none now, and when it last looked.
- **Areas being watched** fill some of those gaps: the two JTWC outlooks as text (`tgftp.nws.noaa.gov/data/raw/ab/`, `abpw10.pgtw..txt` and `abio10.pgtw..txt`), with position and chance of a storm within 24 hours, and NHC's outlook for its own oceans. On 2027-01-01 there was one, 99P, west of the Solomon Islands.
- **Order, if approved:** live storms first: a turning symbol by strength, the track so far, the forecast, and the cone, each with the time of its bulletin, its source, and a line that it is no warning service. Then past storms on the time slider, from EONET or IBTrACS. Then a map of where storms have passed since 1980.

### Fixed overlays

- **Earth:** tectonic plates ([PB2002 as GeoJSON](https://github.com/fraxen/tectonicplates), ODC-By 1.0, credit Hugo Ahlenius, Nordpil, and Peter Bird; **shipped**, [LIB-142](work/LIB-142-tectonic-plates.md)), ocean currents ([drifter climatology](https://erddap.aoml.noaa.gov/gdp/erddap/griddap/drifter_annualmeans.html), CC BY 4.0, credit NOAA Global Drifter Program; **shipped**, [LIB-143](work/LIB-143-ocean-currents.md)), climate bands (**shipped**, [LIB-141](work/LIB-141-climate-bands.md)), country borders (**shipped**, [LIB-140](work/LIB-140-country-borders.md)).
- **Time:** time zone boundaries (**shipped**, [LIB-137](work/LIB-137-time-zone-boundaries.md)), the date line and dates (**shipped**, [LIB-138](work/LIB-138-dates-and-date-line.md)), noon and midnight lines (**shipped**, [LIB-139](work/LIB-139-solar-noon-and-midnight.md)).
- **Places and routes:** city labels (**shipped**, [LIB-144](work/LIB-144-city-labels.md)), own pins (**shipped**, [LIB-145](work/LIB-145-pins-from-the-map.md)), own routes along great circles (**shipped**, [LIB-146](work/LIB-146-own-routes.md)), opposite points (**shipped**, [LIB-147](work/LIB-147-opposite-points.md)), shipping lanes (**shipped**, computed rather than recorded, [LIB-148](work/LIB-148-shipping-lanes.md)), flight routes of 2019 ([GAIA](https://doi.org/10.5281/zenodo.8369564), CC BY 4.0, credit Teoh et al.; **shipped**, [LIB-149](work/LIB-149-flight-routes.md)).

### Sky layers

None needs outside data.

- Moonlight strength or Moon altitude contours.
- The limits of the Moon's 18.6-year cycle.
- Equinox and solstice reference lines.
- Where the Milky Way can be seen well now, which could use the cloud data.

### Base maps

- Average temperature and rainfall first. [CHELSA](https://www.chelsa-climate.org/datasets/chelsa_climatologies) is CC0; [WorldClim](https://worldclim.org/about.html) needs permission to redistribute.
- Then light pollution, seasonal natural colour, ecology, antique paper, dark neutral, high contrast.

## Maps and base-map families

### Candidate curated map families

Families already in the bundled catalog are listed in [`docs/implementation/maps.md`](implementation/maps.md); the entries below are extensions beyond them.

- geology: alternate styles, higher-resolution scientific linework.
- terrain: higher-resolution or alternate-source terrain, month-aware DEM families, neutral terrain-only palettes.
- bathymetry: alternate products such as GEBCO-only styling, higher-resolution grids, additional hypsometric palettes.
- natural-color seasonal imagery.
- further Blue Marble variants.
- political: alternate styles, borders-only overlay-friendly variants.
- borders-only overlay-friendly maps.
- population density: alternate GPW epochs, WorldPop grids.
- land cover: Copernicus 100 m discrete map, alternate MODIS epochs, higher-resolution products.
- biome / ecology.
- climate: temperature and precipitation climatologies, alternate Köppen epochs (Beck V3), Köppen border-only variants.
- precipitation.
- temperature normals (distinct raster products).
- cloud climatology.
- additional night-light or light-pollution **map substrate** products beyond the bundled Black Marble composition input.
- light pollution.
- shaded relief.
- terrain-only neutral substrate.
- antique or paper-style reference map if visually differentiated.
- high-contrast accessibility map.
- dark-friendly overlay substrate.

### Map asset quality improvements

- stronger source provenance in the catalog, beyond per-family `licenseNote` and `sourceLinks`.
- clear placeholder versus sourced status.
- map source processing notes.
- validation checklists per family.
- fixed-month override for comparison or demonstration.
- presentation presets per map role.

## Scene layers

### Static overlays

- graticule overlay.
- satellite ground-track static references.
- daylight terminator reference lines.

### Derived overlays

- solar shading / dark-side visualization (continuous solar-altitude twilight gradient encoded in the same upstream illumination raster, with civil/nautical/astronomical thresholds retained as semantic anchors, not a separate twilight layer).
- solar subpoint.
- lunar subpoint.
- moon phase beyond the existing sublunar-marker phase representation.
- **Symbolic lunar surface / apparent face orientation** — see [Symbolic lunar surface and face orientation](#symbolic-lunar-surface-and-face-orientation). Replaces the earlier “apparent lunar orientation / lunar north rotation” one-liner. LIB-011 marker-frame rotation is not this item.
- analemma variants.
- equinox and solstice reference overlays.
- **Eclipse System** — see [Eclipse System](#eclipse-system). Replaces the earlier “eclipse path overlays” one-liner. E1–E6 are production. Deferred extras remain unapproved. Architecture in [`docs/specs/scene/eclipse-system.md`](specs/scene/eclipse-system.md).
- moonlight strength or Moon altitude contours — see [Lunar visibility and moonlight geometry](#lunar-visibility-and-moonlight-geometry).
- lunar standstill envelopes (related to the nodal cycle already visible as lunar-locus amplitude change; not a production control today). See also [Lunar nodes and eclipse relationships](#lunar-nodes-and-eclipse-relationships).
- reference-city meridian line.
- read-point alignment marker.
- UTC meridian reference.
- **Milky Way observing quality** — see [Milky Way observing quality](#milky-way-observing-quality). LIB-049 shipped the zenith ribbon; LIB-050 shipped Galactic-center altitude contours; LIB-057 shipped one primary reference-city viewing window plus a static peak-UTC line-only footprint. An aggregated observing-quality forecast remains unapproved.

### Dynamic and live layers

Order and sources: [Map layers not yet built](#map-layers-not-yet-built).

New consumers reuse the existing lifecycle subsystem; its contract, and the sources already wired, are in [`docs/specs/scene/dynamic-data-lifecycle.md`](specs/scene/dynamic-data-lifecycle.md). Weather participation models are explored in [`docs/specs/scene/weather-cloud-composition-plan.md`](specs/scene/weather-cloud-composition-plan.md).

Adding any of these is a product decision requiring explicit scope, not a consequence of the seam supporting it. Prefer free-for-personal-use sources; paid sources are acceptable when the benefit is clear.

ISS **current-position** (SGP4 at the product instant, not the future track tip) is production as of [LIB-035](work/LIB-035-dynamic-live-time-integrity-and-iss-position.md). ISS live provenance, TLE freshness (≤18 h live / 18–48 h degraded / >48 h hidden), and hide-on-live-TLE-failure are production as of [LIB-036](work/LIB-036-iss-live-provenance-freshness-and-fallback.md). Immediate-on-enable acquisition, 2-hour TLE refresh, 8 s timeout, and ordered CelesTrak → Where the ISS at failover are production as of [LIB-040](work/LIB-040-iss-acquisition-reliability-fast-first-paint.md) / [ADR 0014](decisions/0014-iss-live-tle-ordered-provider-failover.md). Layers → **Space objects** is the ISS presentation home as of [LIB-038](work/LIB-038-space-objects-iss-presentation.md) (orbit track, past/future segments, glyph). Multi-orbit past/future horizons derived from TLE mean motion, local SGP4 window expansion, orbit-distance fading, and ISS silhouette glyph-color are production as of [LIB-041](work/LIB-041-iss-multi-orbit-track-horizons.md). Planetary sub-object points, continuous planet ground tracks, and daily same-time planetary loci for Mercury–Neptune plus Pluto are production as of [LIB-048](work/LIB-048-planetary-space-objects-ground-tracks-and-loci.md) / [ADR 0016](decisions/0016-offline-planetary-ephemeris-authority.md). They share Space objects (Planets) with one Planets layer master. They are offline astronomy at product time, not current-only live data, and they are not solar analemmas. Remaining unapproved: local altitude/azimuth, conjunction/event detection, planet-visible hemispheres, other dwarf planets, moons. The Milky Way zenith ribbon (Galactic plane, approximate band, sparse ribs, Galactic center) is production as of [LIB-049](work/LIB-049-milky-way-terrestrial-visibility-geometry.md) / [ADR 0017](decisions/0017-offline-iau-galactic-zenith-projection-authority.md). It shares Space objects after Planets, with one Milky Way layer master (factory off). It is zenith-projection geometry, not naked-eye visibility and not a star field. Remaining unapproved for that family: above-horizon visibility envelopes, Galactic-center altitude thresholds, observing-quality forecasts, photometric longitude-dependent band width, and renaming Space objects to something like “Space & sky.” It is the intended configuration home for future satellites and spacecraft; those objects are not implemented. Earthquake live provenance (no production fixture-as-live), snapshot-age stale policy (≤10 min live / 10–60 min stale / >60 min hidden), 15 s USGS timeout, and Layers → **Earthquakes** local filters (minimum magnitude factory 2.5+, maximum age factory 24 h, earthquakes-only, persistent labels 4.0+, show label on hover factory on) are production as of [LIB-059](work/LIB-059-earthquake-live-presentation-and-provenance.md) / [LIB-060](work/LIB-060-earthquake-hover-labels.md). The live feed remains USGS `all_day.geojson` at 5 min. Hover is presentation-only (same compact `M4.6 · place` label; no network; no selection). **Clouds v3** is production as of [LIB-065](work/LIB-065-weather-3-high-cadence-best-current-cloud-composition.md) (presentation from [LIB-063](work/LIB-063-weather-1-global-clouds-v1.md) / coverage from [LIB-064](work/LIB-064-weather-2-global-cloud-coverage.md); [ADR 0022](decisions/0022-observational-data-three-clocks.md), [ADR 0023](decisions/0023-observational-composites-heterogeneous-observation-times.md)): freshest valid GOES-East, GOES-West, Meteosat FES, and Himawari IR independently, with the EUMET geostationary ring as coverage backstop; IR-derived white/gray overlay; source-local freshness and 8 min poll; no production fixture-as-live; physical illumination participation off; Layers → **Weather** holds Clouds opacity + observation-age range (no provider selector, no sync-mode toggle). [LIB-067](work/LIB-067-weather-4-1-cloud-coverage-mask-authority-replacement.md) keeps that composition and separates **coverage authority** (provider valid-data) from **cloud signal** (derived highlight) so valid-clear observations replace older cloud. [LIB-069](work/LIB-069-weather-4-3-quality-plane-overlap-authority.md) / [ADR 0024](decisions/0024-observational-quality-distinct-from-coverage.md) adds a per-source **quality** plane and quality-aware lexicographic overlap so extreme GEO limb observations do not overwrite substantially better views merely because they are modestly newer. [LIB-071](work/LIB-071-weather-5-1-canonical-ir-cloud-confidence.md) / [ADR 0025](decisions/0025-heterogeneous-display-normalized-before-shared-presentation.md) interprets heterogeneous provider display rasters into canonical display IR, then one conservative shared cloud-confidence transfer; Rec.601-of-GIBS-false-color is not the production path. [LIB-073](work/LIB-073-weather-5-2-ring-outranks-q0-regional-authority.md) prefers a geometrically usable EUMET ring over q=0 regional coverage; [LIB-075](work/LIB-075-weather-5-3-1-ring-component-geometry-quality.md) gives the ring its own component-geometry quality plane so poor ring can yield back to q=0 regional. [LIB-077](work/LIB-077-weather-5-4-1-chroma-aware-gibs-near-gray-inversion.md) routes GIBS Band13 near-gray pixels through the warm-gray legend so WMS-resampled gray cannot snap onto the cold gray branch; chromatic cores keep the 64³ LUT. [LIB-079](work/LIB-079-weather-5-5-1-ring-canonical-identity-grayscale.md) interprets the EUMET ring with the same identity grayscale as Meteosat. Usable q>0 regional authority is unchanged. Current-only live layers are also suppressed when product time is not live-enough. The WEATHER-5 IR corrective sequence is complete. Remaining Clouds items below are inherent IR/provider limits or future weather capabilities, not unfinished WEATHER-5 work. The following **hardening** remains unapproved and must not be treated as started:

- global persistent snapshot cache / snapshot-store eviction (Clouds already trims to ~4 in-memory versions for that source)
- earthquake clustering, depth presentation, magnitude color bands, age fading, click selection / detail, tsunami/alert symbology, or Event Playback
- API-key / proxy / desktop `fetchFn`
- a fade between past cloud images during playback

Weather beyond Clouds, and beyond rain and snow ([LIB-151](work/LIB-151-rain-and-snow.md)), remains unapproved. Future radar, lightning, wind analysis, and tropical/severe products inherit the same doctrine ([ADR 0023](decisions/0023-observational-composites-heterogeneous-observation-times.md)): most recent valid observation beats artificial timestamp synchronization; domains must not wait on one another; each keeps its own observation time and freshness. Do not implement them here. Do not start another IR Clouds corrective item from this list.

- polar LEO gap-fill (the geostationary ring leaves polar holes; do not treat holes as clear sky)
- Clouds overlap feathering in dual-coverage **q>0** interiors (not at coverage/no-data limbs, not at q=0 GEO skirts). [LIB-075](work/LIB-075-weather-5-3-1-ring-component-geometry-quality.md) refined ring-vs-q0 using component geometry. Remaining NATL East/MSG and Pacific West/Himawari handoffs are usable-quality crossovers; do not start a blend LIB automatically. Dual q>0 MSG∩Himawari over India remains empty after LIB-079; do not start q>0 blending as the next step.
- Inherent IR Clouds limits after [LIB-079](work/LIB-079-weather-5-5-1-ring-canonical-identity-grayscale.md) identity grayscale: warm/low-cloud ambiguity, cold-surface / polar ice, GIBS false-color convective cores versus ring gray, residual provider texture. These are not a missing black-point and do not automatically justify blending, polar special cases, or another corrective calibration LIB.
- GEO limb-saturation filtering on a selected source’s own disk (quality authority no longer selects the MSG western rim over GOES-East)
- scientific Cloud-top temperature layer (retired MODIS CTT rainbow is not the default Clouds path)
- GeoColor / visible-light / terminator-blended cloud modes (WEATHER-6)
- physical cloud optical-depth / transmittance participation in illumination (requires a real mask/OD product, not display cloud confidence)
- weather radar (newest valid radar independently; no wait for Clouds)
- precipitation forecast
- temperature forecast
- wind fields (analysis valid-time remains independent of Clouds)
- pressure systems
- hurricane tracks / tropical cyclones (official advisory issuance times are independent; safety-critical provenance will be stricter)
- lightning (likely a short recent-event window; do not couple freshness to Clouds)
- severe weather watches/warnings
- Weather Event Playback or lower-left weather alerts (do not reuse the astronomy event sequencer)
- marine AIS feed
- satellite live positions
- spacecraft beyond the ISS
- wildfire smoke
- air quality.

## Composition and visual systems

Planetary illumination and overlay readability are existing upstream subsystems; see [`docs/implementation/illumination.md`](implementation/illumination.md). Everything below extends them and requires explicit product scope. None of it is standing work, and none of it should be read as reopening a settled baseline.

### Planned or candidate composition features

- layer blending modes.
- multiply, screen, additive, normal.
- alpha masks.
- geometric clipping.
- viewport clipping.
- composition-aware day/night illumination.
- atmospheric scattering and haze, or further narrow tuning passes in `src/renderer/illuminationShading.ts` beyond the current constants.
- shadow and glow effects expressed upstream as RenderPlan intent. Dramatic eclipse alignment / beam decoration is a separate event-astronomy idea; see [Eclipse System](#eclipse-system).
- overlay-readability extensions beyond the current model: per-layer readability contracts for stack rows that do not have one; finer multi-row semantics, such as separate tuning per static-raster row; additional catalog or resolver substrate heuristics beyond the current intrinsic hints.
- per-layer contrast/brightness/saturation/gamma where appropriate.
- high-contrast accessibility mode.

### Day/night product ideas

- scientifically grounded day/night and twilight attenuation.
- configurable twilight softness as a persisted scene axis, if the product ever warrants exposing it.
- additional night-light data products as composition or substrate inputs.
- emissive readability presets tied to overlay density or zoom, once those modes exist.
- seasonal illumination effects.
- solar altitude shading.
- reference-time comparison modes.

## Scene view and projection

Strategic sequence: zoom is implemented ([LIB-080](work/LIB-080-scene-camera-zoom.md)); pan is implemented ([LIB-081](work/LIB-081-scene-camera-pan.md)); Earth-fixed reference-frame foundation is implemented ([LIB-082](work/LIB-082-scene-reference-frame-foundation.md)); Moon longitude-lock is implemented ([LIB-083](work/LIB-083-moon-longitude-locked-scene-frame.md)); Moon position-lock is implemented ([LIB-084](work/LIB-084-moon-position-locked-scene-frame.md)); Sun longitude-lock and Sun position-lock are implemented ([LIB-085](work/LIB-085-sun-anchored-scene-frames.md)); the shared anchored production model is implemented ([LIB-086](work/LIB-086-generalize-anchored-scene-reference-frames.md)); automatic scene-cover zoom for position-lock is implemented ([LIB-087](work/LIB-087-automatic-scene-cover-zoom-for-position-locked-frames.md)); the trackable-map-object target identity is implemented ([LIB-088](work/LIB-088-trackable-map-object-foundation.md)); ISS tracking is implemented ([LIB-089](work/LIB-089-iss-tracking-target.md)); Tracking target + Tracking mode UX is implemented ([LIB-090](work/LIB-090-tracking-target-and-mode-ux-foundation.md)); direct click-to-track for Moon, Sun, and ISS is implemented ([LIB-091](work/LIB-091-direct-click-to-track-for-map-objects.md)); city pins and eligible planetary current glyphs are trackable ([LIB-092](work/LIB-092-city-and-planet-tracking-targets.md), [ADR 0036](decisions/0036-city-and-planet-tracking-reuses-structured-target-identity.md)); Galactic Center and Galactic Anticenter are trackable ([LIB-093](work/LIB-093-galactic-center-and-anticenter-tracking-targets.md), [ADR 0037](decisions/0037-galactic-center-and-anticenter-tracking-reuses-existing-milky-way-points.md)). A generic target picker remains on [`docs/ROADMAP.md`](ROADMAP.md). Architecture: [`docs/specs/scene/camera-and-reference-frame.md`](specs/scene/camera-and-reference-frame.md). Do not start additional trackable-target work from this file.

This list is **map** viewing and projection, not [civil time reference](#time-and-reference-frame-features).

Candidates not absorbed by the camera / Moon-frame sequence:

- Additional trackable targets beyond Moon, Sun, ISS, city pins, eligible planetary current glyphs, Galactic Center, and Galactic Anticenter, only if a candidate satisfies the trackability contract in [ADR 0032](decisions/0032-anchored-frames-target-a-trackable-map-object.md). City and planet tracking is implemented ([LIB-092](work/LIB-092-city-and-planet-tracking-targets.md), [ADR 0036](decisions/0036-city-and-planet-tracking-reuses-structured-target-identity.md)). Galactic Center and Anticenter tracking is implemented ([LIB-093](work/LIB-093-galactic-center-and-anticenter-tracking-targets.md), [ADR 0037](decisions/0037-galactic-center-and-anticenter-tracking-reuses-existing-milky-way-points.md)). Not a generic picker. Earthquakes remain excluded from tracking. The galactic-plane band is not a target. Do not invent a synthetic `"milkyWay"` identity.
- full-world fixed view with additional aspect rules beyond the current scene-strip stretch.
- orthographic globe.
- perspective globe.
- Mercator.
- Robinson.
- Winkel Tripel.
- projection switcher.
- clock time at a clicked place, which shows solar time today ([LIB-119](work/LIB-119-click-to-inspect.md)). It needs time zone boundaries whose licence the owner accepts. A richer Moon inspection surface is a separate idea; see [Reference-city Moon altitude and azimuth](#reference-city-moon-altitude-and-azimuth).
- viewport clipping beyond the existing scene-strip clip.
- finer tiles for map families other than the default one, and a second level of tiles ([ADR 0043](decisions/0043-zoomed-maps-are-sharpened-by-bundled-tiles.md)).
- layers, base map, or time in a shared link, which today carries the view only ([ADR 0042](decisions/0042-the-map-view-is-saved-and-linkable.md)).
- map rotation; heading / orientation lock.
- more semantic zoom: place names that appear when zoomed in (needs a dataset, for example Natural Earth), and degree labels on the grid. The grid and earthquake labels already adapt ([LIB-113](work/LIB-113-density-by-zoom.md)).
- entity-relative path/trail presentation.
- one-click reset/recenter polish beyond the zoom/pan reset requirement.

## Time and reference-frame features

This section is **civil time** presentation (display mode, zone, reference city). It is not the scene/map reference frame (Earth-fixed vs entity-fixed) in [`docs/specs/scene/camera-and-reference-frame.md`](specs/scene/camera-and-reference-frame.md).

Candidates:

- reference city selector refinement.
- saved reference cities.
- custom reference meridian.
- read-point visualization.
- local 12 hour and local 24 hour display modes.
- UTC-style display mode clarity.
- compare two reference cities.
- meeting-planning mode.
- compact chrome status of the Moon's altitude and azimuth for the reference city — see [Reference-city Moon altitude and azimuth](#reference-city-moon-altitude-and-azimuth).
- the date line as it was before 1995 and 2011, when Kiribati and Samoa moved it.
- leap second and time standard notes if ever needed.

## Display chrome

Candidates:

- accessibility size controls.
- high-contrast top chrome.
- alternate hour-marker visual families.
- analog clock polish.
- radial line polish.
- radial wedge polish.
- text font curation.
- NATO row visibility and styling controls.
- tickmark density controls.
- bottom information bar expansion.
- status readouts. A compact always-visible Moon altitude/azimuth chip associated with the reference city is one candidate; see [Reference-city Moon altitude and azimuth](#reference-city-moon-altitude-and-azimuth).
- current reference city readout. Reuse the same authoritative city; do not add a second observer location for Moon or eclipse information.
- selected map/source readout.
- layer legend area.

## Presets and configuration

Presets that hold parts of the settings and combine, six built-in ones, and settings files are in the product ([ADR 0051](decisions/0051-presets-hold-parts-of-the-settings.md), LIB-133, LIB-134). Remaining candidates:

- compare current config to preset.
- more reference cities. There are ten, so most people's own place is only their time zone, and the Sky panel has nothing to show for it (LIB-136).

## Quality of life

Candidates:

- **Improved settings organization** — Layers ([LIB-030](work/LIB-030-config-panel-layers-subpanels.md), [LIB-031](work/LIB-031-sticky-layers-topic-navigation.md)) and Chrome ([LIB-032](work/LIB-032-chrome-tab-topic-organization.md)) topic subpanels are production. Grouping in the other tabs is still a candidate.
- map selector with thumbnails.
- source attribution panel.
- layer stack drag-and-drop.
- visibility and opacity quick controls.
- reset individual setting groups.
- diagnostics panel.
- failed raster diagnostics.
- asset validation report.
- screenshot/export frame.

## Development and contributor experience

Candidates:

- docs freshness checklist.
- source validation scripts.
- map catalog validation command.
- visual regression tests where practical.
- RenderPlan inspection tools.
- scene debug overlays.
- config diff tooling.
- typed schema export.
- test fixtures for map catalogs.
- release checklist.
- public contribution guide.

## Product-category expansion ideas

These are larger future directions, not near-term tasks:

- wallboard or appliance mode.
- presentation mode.
- packaged desktop distribution through the Tauri shell.
- hosted dashboard mode only if AGPL/network implications are intentional.
- local network display endpoint.
- OBS/streaming background mode.
- kiosk mode.
- educational mode explaining longitude, time, seasons, and projection. Explanatory astronomical overlays should still follow the [visual-design principle](#visual-design-principle).
- mission-control style scene packs.
- personal travel/world-clock dashboard.
