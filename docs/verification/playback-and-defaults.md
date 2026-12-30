# Event playback and factory defaults

Feature checklist for [visual verification](../VISUAL_VERIFICATION.md). Scenario ids are defined in [`scenarios.md`](scenarios.md); `http://localhost:1420/?scenario=<id>` below is `./dev shot <id>` in the harness.

## Event playback smoke (LIB-047 / LIB-052 / LIB-053)

Does not require a new `?scenario=` id. Use a range that includes at least one solar eclipse, one lunar eclipse, and several Milky Way windows (for example 2026-03-01 … 2026-09-01).

1. Open Config → Data → Event playback. Confirm **no** Event family selector. Event types: Solar, Lunar, and Milky Way viewing windows, all factory on. Layers → Eclipse has **no** Eclipse Tour section. Data → Time still has generic Demo.
2. Factory: Loop on, lead-in 1 day, post-wait 1 hour, speed same as Data → Time, MW levels Viewing off / Strong+Prime on, playback inactive.
3. With Milky Way enabled, Start must remain responsive (no multi-second freeze). Product time jumps to the first matching event lead-in; Demo plays. Pause works immediately.
4. Next/Previous and autoplay cross families without changing UI mode. Status names the navigation event (`Total solar eclipse`, `Milky Way · Prime`, …) as `Event N` without `of M`.
5. Reset returns to that event’s lead-in, not the range start. Stop leaves product time paused and deactivates sequencing.
6. Data → Time pause/speed stay in sync. Editing Demo start, **Use current time**, or leaving Demo mode, deactivates playback.
7. Same-UTC check: 2017-08-21 GE via Data → Time vs via Event playback at the same instant — eclipse overlay equivalent; there are no clouds before June 2021, and earthquakes and the ISS come from their archives.

## Timeline (LIB-115)

Needs `./dev visual-run`; no scenario opens the timeline.

1. `T` and the Timeline button open and close it. It never covers the clock, the eclipse panel, or Config, at 390, 1280, 1920, and 3840 px wide.
2. Dragging the dates moves the scene and holds the clock; on release it runs on from there. A click goes to that time.
3. Pause, step, each speed, and a typed date work from live and from another time without a jump.
4. Editing Demo time or starting event playback takes over. Live returns to the present; so does a reload.

## Event browser (LIB-130)

Needs `./dev visual-run`, or `./dev shot` with `--do key:e`; no scenario opens the panel.

1. It stands clear of the clock, the toolbar, and the eclipse panel at 390×844 and 1920×1080, and the Sky panel moves beside it on the wide one.
2. The next event is in view with the time left until it, and earlier ones are dimmed.
3. A click moves the scene to the event and opens its details in view, even for the last one on screen. Play runs through it and ends at real speed.
4. For a conjunction with the planets off, "Show on the map" turns them on and goes away.

## Lines above the clock (LIB-131)

`baseline` shows a lunar eclipse and a supermoon together, `readability` a solstice that has passed, `terminator` an equinox to come, and `zoomed` a solstice. Instrument → Clock readout → "Announce events" removes all but the eclipse.

## Sky panel (LIB-121)

Needs `./dev visual-run`; no scenario opens the panel.

1. It stands clear of the clock and every line above it, with its whole table visible, at 390×844, 844×390, 1366×768, 1920×1080, and 3840×2160.
2. The dots sit on the lines, at the time shown. Pointing at the chart moves them and the table to that time; leaving returns them.
3. It clears the eclipse panel, the timeline, and an open Config panel. At 390 px wide, opening the eclipse panel hides it until that is closed.
4. "The Moon's orbit" (LIB-123) lists perigee, apogee, and both nodes soonest first, and stays when there is no reference city. At 844×390 it is reached by scrolling the panel.

## Default HUD and pin presentation

Factory/fresh config (missing `libration.workingConfigV2.v1`, or reset to defaults), ordinary mode:

- Bottom-left HUD time is HH:MM (or 24-hour equivalent) **without** seconds. Hour-tape labels are unchanged.
- City pins show city names without clocks.
- Enabling pin content “City name and local time” uses the default `time` format (no seconds) until the user picks `timeWithSeconds`.

Instrument → Clock readout still exposes **Show seconds**. Pins still expose label content and datetime format.
