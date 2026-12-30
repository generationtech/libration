# Development state

Updated: 2026-12-30
Status: ACTIVE

## Active work item

[LIB-143](work/LIB-143-ocean-currents.md) — ocean currents, the last of the four Earth layers.

## Queue

Candidates, not yet written up:

- Say "tomorrow" by local date in eclipse and Milky Way lines (LIB-131).
- Show some planets when the Planets layer is switched on and none is chosen (LIB-133).
- A test in `lunarEclipseVisibilityFootprint.test.ts` limits wall time to 200 ms and can fail on a busy machine (LIB-135).
- Make the hour marker size setting even across its range (LIB-126).
- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Join live cloud images in the worker that joins past ones (LIB-118).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-142](work/LIB-142-tectonic-plates.md) — the map can show the tectonic plates, what happens at each boundary, and which plate stays up

Previous: [LIB-141](work/LIB-141-climate-bands.md) — the map can show the tropical, temperate, and polar bands

Before that: [LIB-140](work/LIB-140-country-borders.md) — the map can show country borders, dashed where they are disputed

Then: [LIB-139](work/LIB-139-solar-noon-and-midnight.md) — the map can show where it is noon and midnight by the Sun; the Time layers are complete

Then: [LIB-138](work/LIB-138-dates-and-date-line.md) — the map can show the date line, midnight by the clock, and the date on each side

Then: [LIB-137](work/LIB-137-time-zone-boundaries.md) — the map can show where clocks change, with the offset or local time of each zone

Then: [LIB-136](work/LIB-136-first-run.md) — a first visit starts with the time and hour format of the device, and a short welcome to set them and choose a preset

Then: [LIB-135](work/LIB-135-settings-search.md) — settings can be found by a word, from the panel or with the / key

Then: [LIB-134](work/LIB-134-settings-files.md) — settings and presets can be saved to a file and opened in another browser

Then: [LIB-133](work/LIB-133-partial-presets.md) — presets hold chosen parts of the settings and can be combined; six come with Libration

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
