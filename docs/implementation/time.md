# Time model

Part of the [implementation reference](../IMPLEMENTATION.md). Event playback, which drives demo time, is in [`configuration-and-ui.md`](configuration-and-ui.md#event-playback).

**One canonical UTC instant per frame.** It is computed once, by `advanceProductClock` (`src/app/productClock.ts`), and threaded through `TimeContext` to everything. There is no `Date.now()` call downstream of that point in the frame.

**Real time** is `Date.now()`. **Demo time** is a configured alternative source: `data.mode === "demo"` with `demoTime.enabled`, a `startIsoUtc` anchor (default `2030-06-15T12:00:00.000Z`), and a `speedMultiplier`. `computeEffectiveRenderTimeMs` and the transport helpers in `src/app/demoPlayback.ts` produce the simulated instant. Pause state lives in the runtime playback ref, not in the configuration document.

**Navigation** is Demo time set by hand from the timeline or the event browser. `clock.navigation` (`src/app/timeNavigation.ts`) holds a start and a speed; `navigatedData` lays them over the configured Demo settings, so `advanceProductClock` runs the same arithmetic on them. `seekClock` moves the shown instant and re-anchors playback there, keeping the pause and speed unless told otherwise. Given `untilMs`, as the event browser does, the clock goes on at real speed from there; changing the speed by hand forgets it. `expireNavigation` drops navigation when the configured Demo settings change or event playback starts. Nothing here is saved. See [ADR 0044](../decisions/0044-time-navigation-is-runtime-state.md); the bar itself is in [`configuration-and-ui.md`](configuration-and-ui.md).

Demo mode is the intentional exception to "one clock", and it is intentional precisely because it replaces the source rather than adding a parallel one: downstream code cannot tell the difference apart from the `simulated` flag on `TimeContext`.

**Time drives content, not just labels.** The product instant selects:

- the month raster for month-aware base-map families, through the catalog-backed resolver;
- subsolar and sublunar points, solar altitude, lunar phase and optical libration, lunar altitude, and hence the whole illumination field;
- the analemma ground track (default: UTC time-of-day of the instant; optional frozen `utcHour`);
- the lunar ground track (past/future window around the instant; same `sublunarPoint` as the Moon marker);
- the lunar locus (mean-lunar-day samples of the same `sublunarPoint` across one orbital cycle, with the instant as the cycle seam);
- planetary sub-object points, optional continuous planet ground tracks, and daily same-UTC-clock planetary loci for Mercury–Neptune plus Pluto (bundled `astronomy-engine` apparent positions; unsupported outside 1600–2500; not current-only live data);
- the Milky Way zenith ribbon and optional Galactic-center altitude contours (IAU Galactic plane / approximate band / Galactic center at product time; unsupported outside 1600–2500; contours are altitude geometry, not a visibility forecast);
- solar eclipse authority lookup, live geographic footprint, and forecast-window event selection (NASA Besselian evaluation at that UTC; unsupported outside 1900–2100; forecast windows that extend past the span are truncated);
- lunar eclipse authority lookup, Earth-shadow geometry at the Moon, the event-static terrestrial visibility footprint, and advance forecast of upcoming lunar events (unsupported outside 1900–2100);
- reference-city eclipse circumstances for the chrome catalog city (derived observer projection; does not change global event selection);
- live eclipse alignment presentation for an active solar or lunar event (derived from existing live geometry; does not change event truth);
- eclipse event-information copy, relative time-to-event, and restrained map labels (presentation of the same frame; does not change event truth);
- which dynamic snapshot is resolved for each source.

**Display formatting never mutates the instant.** Reference zone, reference city, and top-band mode change presentation and — for the phased tape — where a civil hour is *read*. They do not change what time it is. Time formatting helpers live in `src/core/timeFormat.ts`, `wallTimeInZone.ts`, `timeZoneOffset.ts`, and `civilProjection.ts`; none of them feed back into the instant.

**Current live feeds are gated by live-enough product time; other times are read from archives where a source has one ([Other times](dynamic-data.md#other-times)).** `isProductTimeLiveEnough` in `src/core/liveProductTimePolicy.ts` compares the product instant to wall-clock now with an inclusive ±5 minute window (not user-configurable). Ordinary current-time operation qualifies; paused Demo still within the window qualifies; 2017/2030 Demo and accelerated playback that has walked outside the window do not. Wall-clock now is the same top-of-frame `Date.now()` already used to distinguish real vs demo time. It is not a second display clock. See [ADR 0013](../decisions/0013-current-only-internet-data-requires-live-enough-product-time.md).
