# Architecture decision records

Durable architectural decisions, with the reasoning that produced them.

An ADR belongs here when a future developer could plausibly reconsider the decision without knowing why it was made, and the rationale can be grounded in the repository. Ordinary implementation choices do not get an ADR.

| # | Decision |
|---|----------|
| [0001](0001-renderplan-as-the-renderer-boundary.md) | `RenderPlan` as the hard renderer boundary |
| [0002](0002-single-upstream-planetary-illumination-rasterpatch.md) | Planetary illumination composes upstream into one `rasterPatch` |
| [0003](0003-bundled-base-map-catalog-with-durable-family-ids.md) | Bundled base-map catalog with durable family ids |
| [0004](0004-one-canonical-utc-instant-per-frame.md) | One canonical UTC instant per frame |
| [0005](0005-dynamic-data-acquisition-outside-the-render-path.md) | Dynamic data acquired outside the render path, bound to product time |
| [0006](0006-browser-first-spa-with-non-load-bearing-tauri-shell.md) | Browser-first SPA with a non-load-bearing Tauri shell |
| [0007](0007-overlay-readability-derived-not-sampled.md) | Overlay readability derived upstream, not sampled |
| [0008](0008-bundled-nasa-solar-eclipse-authority.md) | Bundled NASA solar eclipse authority independent of ambient astronomy |
| [0009](0009-cached-solar-eclipse-event-corridor.md) | Cached solar eclipse event corridor |
| [0010](0010-eclipse-events-global-circumstances-derived.md) | Eclipse events are global; reference-city circumstances are derived |
| [0011](0011-lunar-eclipse-moonlight-attenuation-is-physical-illumination.md) | Lunar-eclipse moonlight attenuation is physical illumination |
| [0012](0012-active-solar-eclipse-obscuration-is-physical-illumination.md) | Active solar-eclipse obscuration is physical illumination |
| [0013](0013-current-only-internet-data-requires-live-enough-product-time.md) | Current-only internet data requires live-enough product time |
| [0014](0014-iss-live-tle-ordered-provider-failover.md) | ISS live TLE uses ordered provider failover |
| [0015](0015-domain-tour-sequencer-drives-shared-demo-time.md) | Domain tour sequencer drives shared Demo time |
| [0016](0016-offline-planetary-ephemeris-authority.md) | Offline planetary apparent-position authority |
| [0017](0017-offline-iau-galactic-zenith-projection-authority.md) | Offline IAU Galactic zenith-projection authority |
| [0018](0018-milky-way-viewing-window-is-a-reference-city-event.md) | Milky Way Viewing Window is a reference-city event |
| [0019](0019-domain-event-playback-belongs-to-data.md) | Domain event playback belongs to Data |
| [0020](0020-event-playback-merges-enabled-domain-sources.md) | Event playback merges enabled domain sources |
| [0021](0021-one-primary-milky-way-viewing-event.md) | One primary Milky Way viewing event, peak-UTC footprint, and HUD notice arbitration |
| [0022](0022-observational-data-three-clocks.md) | Observational data distinguishes product time, observation time, and acquisition time |
| [0023](0023-observational-composites-heterogeneous-observation-times.md) | Observational composites may combine heterogeneous observation times |
| [0024](0024-observational-quality-distinct-from-coverage.md) | Observational quality is distinct from coverage and may lose to better geometry |
| [0025](0025-heterogeneous-display-normalized-before-shared-presentation.md) | Heterogeneous observational display rasters are normalized before shared presentation |
| [0026](0026-scene-camera-independent-of-projection-and-reference-frame.md) | Scene camera is independent of projection, physical state, and scene reference frame |
| [0027](0027-moon-longitude-lock-is-a-scene-reference-frame.md) | Moon longitude-lock is a scene reference frame, not camera-follow |
| [0028](0028-moon-position-lock-translates-scene-frame-latitude.md) | Moon position-lock translates scene-frame latitude; it is not camera-follow |
| [0029](0029-sun-anchoring-reuses-moon-axis-lock.md) | Sun anchoring reuses Moon axis-lock; it is not a second frame theory |
| [0030](0030-anchored-scene-frames-are-one-production-kind.md) | Anchored scene frames are one production kind; Moon/Sun identity later became `target` ([0032](0032-anchored-frames-target-a-trackable-map-object.md)) |
| [0031](0031-position-lock-default-camera-is-automatic-scene-cover-zoom.md) | Position-lock default camera is automatic scene-cover zoom, not camera-follow |
| [0032](0032-anchored-frames-target-a-trackable-map-object.md) | Anchored frames target a trackable map object; resolution is separate from frame math |
| [0033](0033-iss-tracking-reuses-anchored-frame-target-architecture.md) | ISS tracking reuses the anchored-frame target architecture; availability follows existing ISS validity |
| [0034](0034-tracking-ui-is-orthogonal-target-and-mode.md) | User-facing tracking is orthogonal target + mode; production frames remain Earth-fixed vs anchored |
| [0035](0035-click-to-track-uses-scene-space-semantic-hit-targets.md) | Click-to-track picks Moon/Sun/ISS in scene space and calls `setTrackingTarget` |
| [0036](0036-city-and-planet-tracking-reuses-structured-target-identity.md) | Cities and eligible planets are structured trackable identities on the existing stack |
| [0037](0037-galactic-center-and-anticenter-tracking-reuses-existing-milky-way-points.md) | Galactic Center and Anticenter are explicit Milky Way point targets; there is no synthetic `"milkyWay"` target |
| [0038](0038-layer-plans-decide-registry-rebuilds.md) | Configuration resolves to a plain-data layer plan; the registry is rebuilt exactly when that plan changes |
| [0039](0039-scene-is-the-only-layer-enablement.md) | The scene is the only record of which layers are on; the flat `layers` record is migrated away when a stored document is revived |
| [0040](0040-frame-budget-on-main-thread-work.md) | The frame budget limits median main-thread work |
| [0041](0041-visual-language.md) | Visual language: an observatory instrument |
| [0042](0042-the-map-view-is-saved-and-linkable.md) | The map view is saved, and its address is a link to it |
| [0043](0043-zoomed-maps-are-sharpened-by-bundled-tiles.md) | Zoomed maps are sharpened by bundled tiles over the whole image | Accepted |
| [0044](0044-time-navigation-is-runtime-state.md) | Moving the shown time is runtime state, not configuration | Accepted |
| [0045](0045-archives-followed-by-product-time.md) | Live layers follow the shown time through archives | Accepted |
| [0046](0046-bundled-time-zone-grid.md) | Time zones come from a bundled OpenStreetMap grid | Accepted |
| [0047](0047-slim-top-band-by-default.md) | The top band is slim by default, and the full one is a setting | Superseded by 0048 |
| [0048](0048-ticks-in-the-hour-row.md) | The slim top band is the hour row with the ticks in it | Accepted |
| [0049](0049-seasons-supermoons-and-conjunctions-defined.md) | What counts as a season, a supermoon, and a conjunction | Accepted |
| [0050](0050-undo-reverses-the-settings-a-change-touched.md) | Undo reverses the settings a change touched | Accepted |
| [0051](0051-presets-hold-parts-of-the-settings.md) | Presets hold parts of the settings | Accepted |
| [0052](0052-clocks-at-sea-follow-the-date-line.md) | Clocks at sea follow the date line | Accepted |
| [0053](0053-bundled-maps-of-earth.md) | Fixed maps of Earth are bundled as lines | Accepted |
| [0054](0054-aurora-is-light-over-the-shaded-map.md) | Aurora is light over the shaded map, from a grid of numbers | Accepted |
| [0055](0055-rain-and-snow-from-one-archive.md) | Rain and snow come from one archive, now and in the past | Accepted |
| [0056](0056-a-relay-on-the-users-computer.md) | Flight data comes through a relay on the user's own computer | Accepted; key storage superseded by 0058 |
| [0057](0057-a-watched-flight-can-be-followed.md) | A watched flight can be followed | Accepted |
| [0058](0058-the-public-server-keeps-nothing.md) | The public server keeps nothing, and each visitor's browser holds their key | Accepted |
| [0059](0059-every-third-party-thing-is-in-one-register.md) | Everything third-party is in one checked register, and what we may not pass on people add themselves | Accepted |
| [0060](0060-all-aircraft-with-the-users-own-account.md) | All aircraft come from OpenSky, for people with an account of their own | Accepted |
| [0061](0061-storms-from-two-sources-and-a-plume-from-the-runs.md) | Storms come from two sources, and the plume is counted from the runs of a model | Accepted |
| [0062](0062-fires-thinned-by-strength-on-a-fixed-grid.md) | Fires are thinned by strength on a grid fixed to the Earth | Accepted |
| [0063](0063-satellites-only-while-their-orbits-are-good.md) | Satellites are shown only while their orbits are good | Accepted |
| [0064](0064-the-sea-in-three-layers-of-our-own-colors.md) | The sea is three layers, read from daily maps and painted in our own colors | Accepted |
| [0065](0065-copernicus-maps-of-fire-danger-and-drought.md) | Fire danger and drought are maps from Copernicus, painted like the sea | Accepted |
| [0066](0066-weather-from-fields-of-numbers.md) | Weather comes from fields of numbers, read by our own GRIB reader | Accepted |
| [0067](0067-wind-as-streaks-that-stay-in-place.md) | Wind is shown by arrows that run along paths with a fixed place | Accepted |
| [0068](0068-the-sea-in-motion-with-the-arrows-of-the-wind.md) | The sea in motion uses the arrows of the wind, and fields with gaps | Accepted |
| [0069](0069-clouds-in-true-colors-as-a-day-and-a-night-picture.md) | Clouds in true colors are a picture of the day and one of the night | Accepted |
| [0070](0070-lightning-from-two-services-that-each-see-part-of-the-world.md) | Lightning is read from two services that each see part of the world | Accepted |
| [0071](0071-a-setup-is-shown-over-the-users-own-settings.md) | A setup that has its turn is shown over the user's own settings, which alone are stored | Accepted |
| [0072](0072-alerts-are-about-now-and-belong-to-a-screen.md) | Alerts are about now, and belong to a screen | Accepted |
| [0073](0073-air-quality-from-open-meteo.md) | Air quality is read for places from Open-Meteo | Accepted |

Format: `NNNN-short-title.md`, with Context, Decision, Consequences, and Status.

Records 0001–0007 were written during documentation modernization in August 2026. The decisions themselves are older and are evidenced in the source; the records reconstruct rationale from the code, its comments, and the archived planning material in [`docs/history/`](../history/). Where rationale could only be inferred rather than evidenced, the record says so or the decision was left without an ADR.

Superseding a decision means adding a new record and marking the old one superseded, not editing the old one.
