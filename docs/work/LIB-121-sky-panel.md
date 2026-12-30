# LIB-121 — The sky over the reference city

| Field | Value |
|-------|-------|
| ID | LIB-121 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show where the Sun and Moon stand in the reference city's sky, and when they rise and set there that day. First item of phase 7 of the [plan](../ROADMAP.md#planned-phases).

## Scope

**In**

- Altitude, compass direction, and azimuth of the Sun and Moon at the time shown.
- The day's rises and sets, on the clock the city readout uses, including days with none.
- A chart of both bodies' altitude through the day.
- A toolbar button to show it. The choice is saved, so a wall display keeps it.

**Out**

- Anything drawn on the map, the Moon's distance and nodes: later items of phase 7.
- Planets, twilight times, and an observer other than the reference city.

## Approach

`src/core/observerSky.ts` computes positions, rises, and sets with astronomy-engine, which already serves the planets. They are topocentric: the Moon is up to a degree lower for an observer than from the Earth's centre, which moves moonrise by minutes. Altitudes and rise and set times include refraction, so they agree with an almanac.

The panel is a page element above the city clock, like the eclipse panel in the opposite corner. `chrome.layout.skyPanelVisible` holds the choice, off by default.

## Acceptance criteria

- Rise and set times match published almanac times to the minute.
- A day without a rise or a set says so.
- The panel follows the time shown, live or not.
- With the panel off, nothing changes but the toolbar, which gains a button.

## Completion record

**Summary.** A Sky button opens a panel above the clock with the altitude, direction, rise, and set of the Sun and Moon over the reference city, and a chart of both through the day that can be pointed at. The choice is saved.

**Found on the way.** The frame reported where the map starts in the canvas's layout pixels, but the page used it as page pixels, so on a 4K screen it was half what it should be. It only made the eclipse panel's height limit too generous there. Both reported positions are now converted.

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3133 of 3133, `./dev perf --check` 5 of 5 within budget. Rises and sets equal US Naval Observatory figures to the minute for New York, London, Sydney, and Tromsø, including a day with no moonrise and the midnight sun. Altitudes and azimuths agree with its celestial navigation figures. Computing a day takes 2.4 ms, once per day shown.

**Visual.** `baseline` at 390×844, 844×390, 1366×768 with Config open, 1920×1080 with the timeline open, and 3840×2160: clear of the clock, the table whole. Pointing at the chart moves the dots, the time, and the table. All 28 baselines changed, only inside the toolbar and its shadow, and were updated.

**Not verified.** A touch on the chart on a real phone, and the panel with the clock readout hidden or with no reference city in a browser; the last is covered by a test.
