# Libration

Libration is a longitude-first world time instrument.

It treats the world as a continuous 360° spatial structure rather than a set of political zones: one authoritative UTC instant is resolved per frame, the globe is presented as an equirectangular strip, and civil time is read against that strip through a selected reference frame. Political time zones are shown, but they are not the structural basis of the display.

![The world in June, with the settings open](docs/images/world-and-config.webp)
![The total solar eclipse of August 2017](docs/images/solar-eclipse.webp)
![The Milky Way at night, seen from the reference city](docs/images/milky-way.webp)

## What it does

The window is a single canvas with two parts.

**Screen-space chrome** across the top is the instrument: 24 fixed 15° structural longitude columns, a NATO structural-zone letter row, a tick tape, and a row of circular hour markers that slides continuously with civil time against an anchored read point. A readout runs along the bottom.

**Projection-space scene** below it is the world: a selectable base map with eleven curated substrate families — natural-colour, topographic, political, geological, bathymetric, land cover, climate, population — three of them month-aware, plus overlays for a graticule, city pins, the solar analemma, and subsolar and sublunar markers.

Over all of it sits **planetary illumination**: day and night, continuous twilight with atmospheric tint, moonlight varying with lunar phase and altitude, and emissive human-made night lights, all composed upstream into a single raster. Polar behaviour follows real solar geometry, so midnight sun and polar night simply happen. **Computed lines** can go on top: where each twilight ends, today's day and night line beside those of the solstices and equinoxes, the length of the day, the pull of the tide, and the locator grid of radio amateurs.

Four **live data feeds** can be enabled — cloud and infrared imagery, the aurora forecast, earthquakes, and the ISS ground track. At another time all but the aurora show what their provider’s archive holds: clouds since June 2021, the ISS since its launch, and earthquakes from the USGS catalogue, up to a month of them at once. **Rain and snow** come from NASA’s satellite images, half-hourly since 1998; the newest is five to eight hours old, and the panel names its time. **Clouds in true colors** shows the Earth as satellites see it, with the clouds of the night above its dark side: every ten minutes for the last three months, and one picture for each day back to 2000. **Lightning** shows where it struck in the last half hour, from a EUMETSAT satellite and NOAA’s network on the ground, 10 to 25 minutes late; the satellite’s part, over Europe, Africa, and the Atlantic, goes back to May 2025. **Sea temperature**, **Warmer or colder sea**, and **Sea ice** color the sea from NASA’s daily maps, the newest one or two days old; temperature goes back to 1981, the others to 2002. **Fire danger** colors the land by how easily a fire would spread, for each day since 2024 and eight days ahead, and **Drought** by where drought is likely to harm crops, since 2010; both are from Copernicus, and neither is a warning service. **Temperature** colors the map by how warm the air is, from 1940 to nine days ahead, and **Air pressure** draws the lines, highs, and lows of a weather map for the same times. **Wind** sends arrows along the wind near the ground, and **Jet stream** along the fast winds ten kilometers up. All four are from the open forecasts of ECMWF, and before March 2024 from ERA5. **Air quality** writes at 200 cities and at your pins how dirty the air is, as a number in the color of its class: since August 2022, in Europe since 2013, and four days ahead. The numbers are computed by Copernicus models and come from Open-Meteo, which gets the rounded places of your pins. **Waves** colors the sea by how high they are, with arrows that run the way they go, for the same times and from the same sources. **Daily sea currents** sends arrows along the water, down to single eddies: for each day from 1993 to 2023, and from November 2024 to nine days ahead. **Volcanoes** shows those that NASA’s EONET lists as erupting at the time shown, since 1980, and if you like the 1,600 resting ones as small marks. **Floods** marks the floods on the list of GDACS at the time shown, since 1985, by how badly people are hit. **Tropical storms** shows every hurricane, typhoon, and cyclone at the time shown, since 1980, with its path; since 2013 also its official forecast, and since August 2023 the 51 paths a forecast model thinks possible, and how likely each place is to be near one. It is not a warning service. **Wildfires** shows where NASA’s satellites saw fire in the 24 hours before the time shown, since July 2002, thinned so that the great ones stand out. **Satellites** shows Tiangong, Hubble, and groups such as the navigation, weather, and brightest satellites, each with the area it can be seen from, for a few days around now. A feed that cannot be reached shows nothing. None of them touch the render path.

**Flights** (the `F` key) finds one flight by its number, such as LH 401, and shows where it is, how high and how fast, what aircraft, and the way it came; the map can follow it. It needs no account. The provider, adsb.lol, does not answer web pages directly, so the server that belongs to the app asks for it. Config → Extras has a place for a key of your own, which stays in your browser, and lists what other providers will add.

**All aircraft** shows every aircraft in the air that the OpenSky Network hears, all over the world, and names the one you click. It needs your own free OpenSky account, for use that is not commercial; Config → Extras has the steps.

Configuration is a seven-tab panel toggled with the `C` key, persisted to browser storage as you change it. The map view, meaning its zoom, position, and what it tracks, is remembered too, and the page address is a link to it. On a wall screen, presets can take turns, after a time or by the time of day, and the map can tell of a strong earthquake, a new eruption, or a storm, an aurora, or the ISS at your places. These alerts are no safety warnings. Click the map to read a place, or click an object on it to track it. The Sky button shows where the Sun and Moon stand over the reference city, and when they rise and set.

## Platform posture

Libration currently runs as a **browser-first single-page application**: React, TypeScript, Vite, Canvas 2D, and browser `localStorage`.

A configured **Tauri 2 shell is present** in `src-tauri/` for desktop packaging and integration, but it is **not currently load-bearing** — no application code imports Tauri APIs, and the application behaves identically in a plain browser. Whether the shell becomes load-bearing is an open question, not a settled one. See [ADR 0006](docs/decisions/0006-browser-first-spa-with-non-load-bearing-tauri-shell.md).

The one part of the app that needs a server is flights. That server is part of `./dev up`, `./dev preview`, and the container image for a public website; it stores nothing about anyone. Served as plain files, the app has everything but flights. How to put it online: [`docs/HOSTING.md`](docs/HOSTING.md).

The application works fully offline. Maps, fonts, and fallback data are bundled.

## Running it

Development runs in a rootless [Podman](https://podman.io/) container. Podman is the only thing the host needs — no Node, no browser, no Rust toolchain.

```bash
./dev setup        # once: build the image, install dependencies, download headless Chromium
./dev up           # dev server in the background, reachable from the LAN
```

The dev server listens on **port 1420** on every interface; `./dev up` prints the URLs. `./dev down` stops it. Press `C` in the application to open the configuration panel, `Escape` to close it, and `/` to search the settings. `T` opens the timeline, which moves the shown time. `E` lists eclipses, solstices and equinoxes, supermoons, and conjunctions to go to. `P` shows where the time in each frame goes.

With Node 20.19+ or 22.12+ installed, the plain `npm install` / `npm run dev` path works too and serves **http://localhost:1420**.

## Verifying it

```bash
./dev check        # type-check, full Vitest suite, production build, screenshot baselines, frame budget
./dev test <path>  # focused tests
./dev shot --all   # screenshot every development scenario in headless Chromium
```

Tests are colocated with the modules they cover. Because rendering intent is a declarative `RenderPlan`, most visual geometry is verified at plan level. Rendered output is checked by capturing deterministic development scenarios and comparing them with committed baselines; see [`docs/VISUAL_VERIFICATION.md`](docs/VISUAL_VERIFICATION.md).

## Asset tooling

```bash
./dev npm run maps:prep -- --help    # onboard a curated base-map family
./dev npm run timezones:prep -- <release> <file>  # rebuild the time zone grid
./dev npm run earth:borders -- <file>  # rebuild the country borders
./dev npm run earth:cities -- <file>  # rebuild the city names
./dev npm run earth:flights -- <pairs> <airports>  # rebuild the flight routes
./dev npm run earth:lanes -- <file>  # rebuild the shipping lanes
./dev npm run earth:plates -- <steps> <plates>  # rebuild the tectonic plates
./dev npm run earth:currents -- <folder>  # rebuild the ocean currents
./dev npm run fonts:prep             # regenerate the bundled font manifest
```

## Documentation

| Document | Owns |
|----------|------|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Durable boundaries and invariants |
| [`docs/IMPLEMENTATION.md`](docs/IMPLEMENTATION.md) | How the current code actually works |
| [`docs/STATE.md`](docs/STATE.md) | Current development state and next action |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Future direction |
| [`docs/WORKFLOW.md`](docs/WORKFLOW.md) | How work items are executed |
| [`docs/VISUAL_VERIFICATION.md`](docs/VISUAL_VERIFICATION.md) | Visual verification procedure and scenario catalog |
| [`docs/HOSTING.md`](docs/HOSTING.md) | How to run it as a public website |
| [`docs/decisions/`](docs/decisions/) | Why the durable choices were made |
| [`docs/PROJECT_STRATEGY.md`](docs/PROJECT_STRATEGY.md) | Product thesis and design principles |
| [`docs/LAYERS.md`](docs/LAYERS.md) | Every map layer: built, still lacking, and possible, with sources |
| [`docs/FUTURE_FEATURES.md`](docs/FUTURE_FEATURES.md) | Speculative and future ideas |
| [`docs/maps/MAP_ASSET_SOURCES.md`](docs/maps/MAP_ASSET_SOURCES.md) | Asset provenance, licensing, processing |
| [`docs/maps/MAP_ASSET_STRATEGY.md`](docs/maps/MAP_ASSET_STRATEGY.md) | Map curation and onboarding policy |
| [`docs/specs/scene/dynamic-data-lifecycle.md`](docs/specs/scene/dynamic-data-lifecycle.md) | Dynamic-data contract |
| [`AGENTS.md`](AGENTS.md) | Entry contract for AI coding agents |
| [`docs/history/`](docs/history/) | Archived planning and execution records |

Reading order for someone new: this file, then `ARCHITECTURE.md`, then `docs/IMPLEMENTATION.md`. For current work: `AGENTS.md`, then `docs/STATE.md`. For visual changes: `docs/VISUAL_VERIFICATION.md`.

## Licensing

Libration is licensed under the **GNU Affero General Public License v3.0**.

The AGPL preserves the freedom to inspect, study, modify, share, and benefit from improvements to the software, including when the software is used over a network.

The time zone boundaries in [`src/assets/timezones/`](src/assets/timezones/README.md) are © OpenStreetMap contributors, under the Open Database License (ODbL). The tectonic plates are by Hugo Ahlenius, Nordpil, and Peter Bird, under the Open Data Commons Attribution License (ODC-By). The ocean currents are made from the drifter climatology of the NOAA Global Drifter Program, under the Creative Commons Attribution 4.0 License (CC BY). The flight routes are made from the origin-destination statistics of the GAIA aviation inventory by Roger Teoh, Zebediah Engberg, Marc Shapiro, Lynnette Dray, and Marc Stettler, under the same license. Sources and licences of the other maps of Earth are in [`src/assets/earth/`](src/assets/earth/README.md).

**Everything in the repository or the app that others made** is listed in one register, [`src/licensing/register.ts`](src/licensing/register.ts): maps, data, fonts, and live sources, each with its author, license, source, and what we changed. The app shows it under Config → About (the ⓘ button), and each build holds the full license texts in `THIRD_PARTY_NOTICES.txt`. `./dev check` fails when a file, font, package, or live source is missing from it or has a license that does not let us pass it on. Why: [ADR 0059](docs/decisions/0059-every-third-party-thing-is-in-one-register.md).

**What we may not pass on, you can add yourself** under Config → Extras: the original Computer, Flip Clock, and Kremlin fonts, for which open fonts stand in, and keys or accounts with data providers. If you run your own copy, put the fonts in [`extras/`](extras/README.md) instead, and every browser that opens it has them; `./dev extras` says what is missing and where to get it.

Libration is independently developed and is not affiliated with any existing commercial time-map product.
