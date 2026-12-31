# Development state

Updated: 2026-12-30
Status: ACTIVE

## Active work item

[LIB-155](work/LIB-155-licence-certainty.md) — Licence certainty: a checked register, replacements, licence texts, and one page for extras.

## Queue

Candidates, not yet written up:

- Before a public site: replace the five hour marker fonts without a clear licence, once the owner has decided, and add an About page with sources, licences, and a link to the source code (LIB-154, [`HOSTING.md`](HOSTING.md#before-you-open-it)).
- Read the terms of every live source with a mass audience in mind (LIB-154).
- Keep the names of different map layers clear of each other when several are on (LIB-143); straits and cities, and volcanoes and earthquakes, are the worst now (LIB-149, LIB-152).
- Say "tomorrow" by local date in eclipse and Milky Way lines (LIB-131).
- Show some planets when the Planets layer is switched on and none is chosen (LIB-133).
- A test in `lunarEclipseVisibilityFootprint.test.ts` limits wall time to 200 ms and can fail on a busy machine (LIB-135). So can the cache test in `milkyWayEventLabel.test.ts`, which compares two times of a few milliseconds (LIB-149).
- Make the hour marker size setting even across its range (LIB-126).
- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Join live cloud images in the worker that joins past ones (LIB-118).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-154](work/LIB-154-public-server.md) — A server fit for the public: keys stay in each visitor’s browser, limits per visitor, a production server and its container image, and a hosting guide.

Previous: [LIB-153](work/LIB-153-live-flight.md) — One live flight by its number: a relay on the user's computer, adsb.lol without an account, a Flights panel, the track on the map, and following it.

Before that: [LIB-152](work/LIB-152-volcanoes.md) — volcanoes: those NASA lists as erupting, now and back to 1980, off by default

Then: [LIB-151](work/LIB-151-rain-and-snow.md) — rain and snow: NASA half-hourly satellite images in this map’s own colors, now and back to 1998, off by default

Then: [LIB-150](work/LIB-150-aurora-forecast.md) — aurora forecast: a glow on the night side from the live NOAA forecast, off by default

Then: [LIB-149](work/LIB-149-flight-routes.md) — flight routes of 2019 between up to 180 airports, from GAIA (CC BY 4.0)

Then: [LIB-148](work/LIB-148-shipping-lanes.md) — shipping lanes: shortest ways by sea between 42 ports, computed from public-domain coasts

Then: [LIB-147](work/LIB-147-opposite-points.md) — Opposite points: an optional layer with a ring at the place straight through the Earth from each pin.

Then: [LIB-146](work/LIB-146-own-routes.md) — Own routes: Config → Pins → Routes joins pins by the shortest way, drawn with their names and lengths.

Then: [LIB-145](work/LIB-145-pins-from-the-map.md) — Pins from the map. The card of a clicked place names the city there, or how far away the nearest is, and its Add pin button puts a pin there.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Going public** ([`HOSTING.md`](HOSTING.md)). Whether to replace five fonts whose licence is missing or says all rights reserved; they are also in the public repository. Where to host, under what domain. Writing to adsb.lol.
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
