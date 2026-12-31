# LIB-152 — Volcanoes

| Field | Value |
|-------|-------|
| ID | LIB-152 |
| Status | complete |
| Created | 2026-12-30 |

## Objective

Show which volcanoes are erupting, now and in the past, from NASA's list of natural events (EONET).

## Scope

**In** — a scene layer with a cone and a name at each erupting volcano, its color, its status, the volcano on the card of a clicked place, and past times back to 1980.

**Out** — ash clouds, alert levels, volcanoes at rest, EONET's other events (storms, fires), and every other live layer. The owner's word covers volcanoes only.

## Approach

EONET gives each eruption a start and an end, so one archive loader serves the present and the past, as for rain and snow ([ADR 0055](../decisions/0055-rain-and-snow-from-one-archive.md)). The present needs only the list of open events; a past time needs the whole list, which is read once.

## Acceptance criteria

- With the layer on, each volcano listed as erupting at the time shown has a cone at its place, readable over day, night, sea, and snow.
- The panel says how many there are, where the list comes from, and that it is approximate and not complete.
- Clicking a cone names the volcano and says since when it is listed.
- Past times show their own eruptions; times without a list show nothing and say why.
- Nothing is fetched while the layer is off.
- The layer is off by default, and the existing baselines are unchanged.
- The frame budget holds.

## Completion record

**Delivered** — the layer Volcanoes (Config → Layers → Show or hide → Live data), off by default: a glowing cone and a name at each volcano that NASA's EONET lists as erupting at the time shown. Color, names, and status are under Layers → Earthquakes and volcanoes. The card of a clicked volcano begins with its name and since when it is listed, and Add pin puts the pin there. The present and past times back to 1980 come from one archive loader.

**Verified** — `./dev` gate: type-check, 3575 tests, build, 45 baselines (`volcanoes` is new, the other 44 unchanged), frame budget 5 of 5. Against NASA in the headless browser: 36 volcanoes in the present; 18 May 1980 with Mount St. Helens, 15 April 2010 with Eyjafjallajökull, 15 January 2022 with Hunga Tonga; 1970 and 2030 empty with the reason. In the production build, together with earthquakes: nothing requested before the layer is on, one request for the present and one for the whole past, and none more while playing from January 2010 at one week a second.

**Not verified** — the message for a source that cannot be reached is tested, not seen. A long run in the present, with the list refreshed each hour, was not watched.

**Found, not done**

- Names of different layers can cover each other: a volcano's and an earthquake's in Mexico, a volcano's and a plate's in Kamchatka. This is the queue's item from LIB-143.
- EONET often gives the day it listed an eruption, not the day it began, so a volcano can appear late.
