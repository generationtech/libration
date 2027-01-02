# LIB-171 — Alerts

| Field | Value |
|-------|-------|
| ID | LIB-171 |
| Status | complete |
| Created | 2027-01-02 |

## Objective

Let the map say something by itself when one of the things the user chose happens: a strong earthquake, a new eruption, a storm near a place, an aurora likely at a place, the ISS coming over.

## Scope

**In**

- Five kinds of alert, each off by default, under General.
- Places: the user's own pins that are on, and the reference city. Earthquakes and eruptions can be told of everywhere or only near them.
- A notice over the map and a ring at the place, both gone after a chosen time.
- A sound if wanted, and quiet hours without it.

**Out**

- Messages outside the page: no push, no mail, no notifications of the system.
- Official warnings of any kind.
- Alerts of fires, floods, lightning, or watched flights.

## Approach

[ADR 0072](../decisions/0072-alerts-are-about-now-and-belong-to-a-screen.md).

## Acceptance criteria

- Nothing is asked of a source for an alert that is off, nor while the map shows another time.
- Each thing is told once, also after a reload.
- A layer that is off stays off while its alert is on.
- Nothing offers itself as a safety warning.
- The gate passes, and no baseline moves.

## Completion record

**Built.** Alerts for strong earthquakes, new eruptions, storms, the aurora, and the ISS, all off by default, under General, below the setups that take turns.

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,399 tests in 502 files pass; build passes; 67 of 67 baselines match, none changed; frame budget 8 of 8.
- In a browser, with every kind on and the earthquake feed answered by two made-up ones: both were told, with a ring at each place, on a wide screen and on a phone. "Show on the map" switched the Earthquakes layer on and opened the card of the place. Without a place of the user's own, only the sources of earthquakes and eruptions were asked.
- In a browser, with real data and 336 pins over the whole world: 13 notices of a possible aurora and 2 of a pass of the ISS. Only the three sources of the alerts that were on were asked, the aurora and ISS layers stayed off, and the ISS could not be picked for tracking.
- Looked at: the notices on a wide screen, beside the open panel, and on a phone, the "and N more" line, and the settings.
- A test found that a map saved at another time asked its live sources once at startup, for layers as for alerts, because the clock counted as the present until the first frame. `createProductClock` now starts at the time of the settings.

**Not verified**

- A notice of a storm with real data: GDACS listed none that day. Tests cover it. No notice of a new eruption was seen live either.
- How the sound sounds. The button was pressed without an error, in a browser without loudspeakers.
- A pass of the ISS against the sky or another service's times.
- A whole day on the wall display.

**Known limits**

- A reload takes the notices off the screen, and what was told is not told again.
- A magnitude that is corrected later does not change a notice already shown.
- "Show on the map" resets the view. While the map follows something, the place can still be outside it.
- After a reload most browsers stay silent until someone clicks on the page.

**Found, not changed:** one test in `flowPlan.test.ts` takes 2 seconds and passed its limit of 5 when two test runs shared the computer.

**Left for later:** an alert when a watched flight lands, a list of recent events, and "Near my pins" for lists and passes ([`LAYERS.md`](../LAYERS.md)).
