# Development state

Updated: 2026-12-30
Status: ACTIVE

## Active work item

[LIB-133](work/LIB-133-partial-presets.md) — presets that hold part of the settings and can be combined, the second item of phase 9 of the [plan](ROADMAP.md#planned-phases). Next: settings files, settings search, and a first-run path.

## Queue

Candidates, not yet written up:

- Say "tomorrow" by local date in eclipse and Milky Way lines (LIB-131).
- Make the hour marker size setting even across its range (LIB-126).
- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Join live cloud images in the worker that joins past ones (LIB-118).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-132](work/LIB-132-undo-and-redo.md) — undo and redo for settings, by button and by key.

Previous: [LIB-131](work/LIB-131-event-notices.md) — lines above the clock for solstices, equinoxes, supermoons, and conjunctions.

Before that: [LIB-130](work/LIB-130-event-browser.md) — a list of the year's events to go to and play.

Then: [LIB-129](work/LIB-129-event-playback-types.md) — event playback visits seasons, supermoons, and conjunctions.

Then: [LIB-128](work/LIB-128-astronomical-events.md) — seasons, supermoons, and conjunctions worked out for 1900 to 2100.

Then: [LIB-127](work/LIB-127-quieter-band-defaults.md) — smaller hours and no zone letters by default.

Then: [LIB-126](work/LIB-126-ticks-in-hour-row.md) — the top band is the hour tape with the ticks set between its markers.

Then: [LIB-125](work/LIB-125-slim-top-band.md) — a slim top band by default, with the full one as a setting. Its ruler design was turned down and replaced by LIB-126.

Then: [LIB-124](work/LIB-124-clock-time.md) — clicked places give their clock time as well as solar time.

Then: [LIB-123](work/LIB-123-moon-orbit.md) — the Moon's distance, perigee, apogee, and nodes, with the nodes marked on the lunar locus.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
