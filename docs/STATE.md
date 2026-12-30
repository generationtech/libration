# Development state

Updated: 2026-12-30
Status: ACTIVE

## Active work item

None. Phase 8 of the [plan](ROADMAP.md#planned-phases) is complete; phase 9, presets and settings, is next when the owner says so.

## Queue

Candidates, not yet written up:

- Say "tomorrow" by local date in eclipse and Milky Way lines (LIB-131).
- Make the hour marker size setting even across its range (LIB-126).
- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Join live cloud images in the worker that joins past ones (LIB-118).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-131](work/LIB-131-event-notices.md) — lines above the clock for solstices, equinoxes, supermoons, and conjunctions.

Previous: [LIB-130](work/LIB-130-event-browser.md) — a list of the year's events to go to and play.

Before that: [LIB-129](work/LIB-129-event-playback-types.md) — event playback visits seasons, supermoons, and conjunctions.

Then: [LIB-128](work/LIB-128-astronomical-events.md) — seasons, supermoons, and conjunctions worked out for 1900 to 2100.

Then: [LIB-127](work/LIB-127-quieter-band-defaults.md) — smaller hours and no zone letters by default.

Previous: [LIB-126](work/LIB-126-ticks-in-hour-row.md) — the top band is the hour tape with the ticks set between its markers.

Before that: [LIB-125](work/LIB-125-slim-top-band.md) — a slim top band by default, with the full one as a setting. Its ruler design was turned down and replaced by LIB-126.

Then: [LIB-124](work/LIB-124-clock-time.md) — clicked places give their clock time as well as solar time.

Then: [LIB-123](work/LIB-123-moon-orbit.md) — the Moon's distance, perigee, apogee, and nodes, with the nodes marked on the lunar locus.

Before that: [LIB-122](work/LIB-122-lunar-horizon.md) — an optional line where the Moon is rising and setting, and a tint where it is up in a dark sky.

Then: [LIB-121](work/LIB-121-sky-panel.md) — a panel with the Sun and Moon over the reference city: altitude, direction, rise, and set.

Before that: [LIB-120](work/LIB-120-animated-moves.md) — the map glides when the target changes or the view is reset.

Then: [LIB-119](work/LIB-119-click-to-inspect.md) — click the map to read the latitude, longitude, and solar time of a place.

Before that: [LIB-118](work/LIB-118-past-clouds.md) — clouds of the time shown, from archived satellite images.

Then: [LIB-117](work/LIB-117-past-iss.md) — the ISS at the time shown, from archived orbits.

Before that: [LIB-116](work/LIB-116-past-earthquakes.md) — earthquakes of the time shown, from the USGS catalogue.

Then: [LIB-115](work/LIB-115-timeline.md) — a timeline that moves the shown time.

Before that: [LIB-114](work/LIB-114-visible-lunar-locus.md) — the lunar locus is silver instead of near-black, so it can be seen.

Then: [LIB-113](work/LIB-113-density-by-zoom.md) — a finer grid and more earthquake labels as the map is zoomed in.

Earlier: [LIB-107](work/LIB-107-visual-refinement.md) — a new look for the map, the instrument, and the controls. Merged into `claude-era` with LIB-108 and LIB-109 on 2026-12-30.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
