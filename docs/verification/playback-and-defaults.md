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
7. Same-UTC check: 2017-08-21 GE via Data → Time vs via Event playback at the same instant — eclipse overlay equivalent; ISS and clouds are hidden on historical instants, and earthquakes come from the USGS catalogue.

## Timeline (LIB-115)

Needs `./dev visual-run`; no scenario opens the timeline.

1. `T` and the Timeline button open and close it. It never covers the clock, the eclipse panel, or Config, at 390, 1280, 1920, and 3840 px wide.
2. Dragging the dates moves the scene and holds the clock; on release it runs on from there. A click goes to that time.
3. Pause, step, each speed, and a typed date work from live and from another time without a jump.
4. Editing Demo time or starting event playback takes over. Live returns to the present; so does a reload.

## Default HUD and pin presentation

Factory/fresh config (missing `libration.workingConfigV2.v1`, or reset to defaults), ordinary mode:

- Bottom-left HUD time is HH:MM (or 24-hour equivalent) **without** seconds. Hour-tape labels are unchanged.
- City pins show city names without clocks.
- Enabling pin content “City name and local time” uses the default `time` format (no seconds) until the user picks `timeWithSeconds`.

Instrument → Clock readout still exposes **Show seconds**. Pins still expose label content and datetime format.
