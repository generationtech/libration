# Development state

Updated: 2027-01-02
Status: IDLE

## Active work item

None.

## Queue

Candidates, not yet written up:

- **Map layers, in the order of [`LAYERS.md`](LAYERS.md#suggested-order).** Next: radio, blackouts first.
- Aircraft over the oceans from airplanes.live, with the user's own key. First its map and terms must be checked: [Planned: airplanes.live](FUTURE_FEATURES.md#planned-airplaneslive).
- Tell gas flares and volcanoes from fires in recent data, by a list of places that are always hot (LIB-160).
- Notices for the Rust packages of the desktop shell, before any desktop release (LIB-155).
- Keep the names of different map layers clear of each other when several are on (LIB-143); straits and cities, and volcanoes and earthquakes, are the worst now (LIB-149, LIB-152).
- Say "tomorrow" by local date in eclipse and Milky Way lines (LIB-131).
- Show some planets when the Planets layer is switched on and none is chosen (LIB-133).
- A test in `lunarEclipseVisibilityFootprint.test.ts` limits wall time to 200 ms and can fail on a busy machine (LIB-135). So can the cache test in `milkyWayEventLabel.test.ts`, which compares two times of a few milliseconds (LIB-149), and one in `flowPlan.test.ts`, which takes 2 of its 5 seconds (LIB-171).
- Make the hour marker size setting even across its range (LIB-126).
- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Join live cloud images in the worker that joins past ones (LIB-118).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-173](work/LIB-173-air-quality.md) — Air quality: the index at 200 cities and the user's pins, in the color of its class and with the reason, back to 2022, in Europe to 2013, and four days ahead, off by default.

Previous: [LIB-172](work/LIB-172-computed-lines.md) — Computed lines: twilight, solstices and equinoxes, the length of the day, the pull of the tide, and the locator grid of radio amateurs, all off by default.

Before that: [LIB-171](work/LIB-171-alerts.md) — Alerts: a notice on the map, with a sound if wanted, of a strong earthquake, a new eruption, and a storm, an aurora, or the ISS at the user's own places, all off by default.

Then: [LIB-170](work/LIB-170-setups-that-take-turns.md) — Setups that take turns: a wall screen goes from preset to preset after a time or by the time of day, over the user's own settings, which stay as they are.

Then: [LIB-169](work/LIB-169-lightning.md) — Lightning: where it struck in the last half hour, as bolts that fade with age, from a satellite and a network on the ground, now and for half the world back to May 2025, off by default.

Then: [LIB-168](work/LIB-168-clouds-in-true-colors.md) — Clouds in true colors: land, sea, and clouds as seen from space by day, and the clouds of the night, every ten minutes for three months and one picture a day back to 2000, off by default.

Then: [LIB-167](work/LIB-167-waves-and-sea-currents.md) — Waves and sea currents: the sea colored by the height of its waves, and arrows along the currents of each day with their eddies, in the past and nine days ahead, both off by default.

Then: [LIB-166](work/LIB-166-wind-and-jet-stream.md) — Wind and the jet stream: arrows that run with the air near the ground and ten kilometers up, from 1940 to nine days ahead, both off by default.

Then: [LIB-165](work/LIB-165-weather-field.md) — The weather field: the map in the colors of the air temperature, and the lines, highs, and lows of air pressure, from 1940 to nine days ahead, both off by default.

Then: [LIB-164](work/LIB-164-land-at-risk.md) — Fire danger, drought, floods, and resting volcanoes: where a fire would spread easily, where crops lack rain, where land is flooded, now and at past times, and 1,600 quiet volcanoes as small marks, all off by default.

Then: [LIB-163](work/LIB-163-sea-in-color.md) — The sea in color: how warm it is, where it is warmer or colder than usual, and where it is ice, a map for each day, now and back to 1981, off by default.

Then: [LIB-162](work/LIB-162-more-spacecraft.md) — More spacecraft: Tiangong, Hubble, and groups of satellites, each with the area it can be seen from, off by default.

Then: [LIB-161](work/LIB-161-fuller-earthquakes.md) — Fuller earthquakes: up to a month of them, now and at past times, fading with age, colored by depth, and a card on click with what USGS says.

Then: [LIB-160](work/LIB-160-wildfires.md) — Wildfires: where NASA’s satellites saw fire in the 24 hours before the time shown, now and back to July 2002, thinned by strength so that the great ones stand out, off by default.

Then: [LIB-159](work/LIB-159-past-storms.md) — Past tropical storms: every storm since 1980 with its path, from a 203 KB file cut from NOAA's record, so that whole seasons play at any speed.

Then: [LIB-158](work/LIB-158-tropical-storms.md) — Tropical storms: every storm with its path, official forecast, the 51 possible paths of a forecast model, and how likely each place is to be near one, now and back to 2013, off by default.

Then: [LIB-157](work/LIB-157-all-aircraft.md) — Every aircraft in the world, with the user's own OpenSky account: entered under Extras, drawn as shapes that move on, and named by a click.

Then: [LIB-156](work/LIB-156-extras-folder.md) — The full original look for whoever runs a copy: original fonts in a private extras folder are used in every browser, and ./dev extras says what is missing.

Then: [LIB-155](work/LIB-155-licence-certainty.md) — Licence certainty: one checked register, replacements for what we may not pass on, credits and licence texts in the app, and Extras for what people add themselves.

Then: [LIB-154](work/LIB-154-public-server.md) — A server fit for the public: keys stay in each visitor’s browser, limits per visitor, a production server and its container image, and a hosting guide.

Then: [LIB-153](work/LIB-153-live-flight.md) — One live flight by its number: a relay on the user's computer, adsb.lol without an account, a Flights panel, the track on the map, and following it.

Then: [LIB-152](work/LIB-152-volcanoes.md) — volcanoes: those NASA lists as erupting, now and back to 1980, off by default

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Map layers marked Ask** in [`LAYERS.md`](LAYERS.md): a word on each source whose terms are unclear, and on ships.
- **airplanes.live.** A look at its public map over the mid-Atlantic, late evening US Eastern time, and its terms; its site refuses automated reading.
- **Going public** ([`HOSTING.md`](HOSTING.md)). Where to host, under what domain. Writing to adsb.lol.
- **Old files in the published history.** The git history, `main`, and `cursor-era` still hold the replaced fonts, map, and icons (LIB-155). Taking them out means rewriting published history.
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
