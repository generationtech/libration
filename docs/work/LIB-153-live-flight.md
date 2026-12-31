# LIB-153 — One live flight

| Field | Value |
|-------|-------|
| ID | LIB-153 |
| Status | complete |
| Created | 2026-12-30 |

## Objective

Find a flight that is in the air by its flight number, and show it on the map with its track, using a source that needs no account. This is the first of three levels the owner set: no account, the user's own free account, and the user's own paid plan with a data provider. Libration is never between the user and the provider.

## Scope

**In**

- A relay: a small helper that runs with the app on the user's own computer, asks the providers, and keeps the user's keys.
- A provider list in Config with a place for the key of each provider that is in use, designed for all three levels.
- Looking up one flight with adsb.lol: position, altitude, speed, aircraft, and the track of its current leg.
- A Flights panel, and the plane and its track on the map. The map can follow the plane.

**Out** — every aircraft in the world (level 2, OpenSky), timetables and destinations (level 3, FlightAware), and ships or other live layers. Levels 2 and 3 are listed in Config with what they will need, and nothing more.

## Approach

The providers do not let a web page read their data directly, and a key must not be in the page, so requests go through the relay ([ADR 0056](../decisions/0056-a-relay-on-the-users-computer.md)). The app and the relay share one format that names no provider. The watched flight is runtime state, drawn by an ordinary scene layer. A flight is also something the map can follow ([ADR 0057](../decisions/0057-a-watched-flight-can-be-followed.md)).

## Acceptance criteria

- `LH 401` finds Lufthansa's flight when it is heard, and shows where it is, how high, how fast, what aircraft, and its track so far. A stretch without receivers is dashed.
- A flight that is not found, a used-up daily quota, an unreachable provider, a refused key, and a missing relay each say so in plain words.
- A key goes only to its provider. It is never sent back to the page, saved with the settings, exported, or built into the app.
- The relay reaches fixed addresses only and answers only this app's own pages.
- Nothing is requested before the user asks for a flight, and nothing while the page is hidden.
- The existing baselines change in the toolbar only, which gets a Flights button, and the frame budget holds.

## Completion record

_Not yet complete._

## Completion record

**Delivered.** A relay in the development and preview servers that asks adsb.lol and keeps the user's keys. A Flights panel (`F`) that finds one flight by its number and shows its place, altitude, speed, aircraft, and the way it came. The aircraft and its track on the map, dashed where nobody heard it, and a tracking target. Config → Data → Data providers, with a key for adsb.lol and what the other two levels will need. DEV scenario `live-flight` and its baseline.

**Verified.** `./dev check` parts: type-check, 3662 tests, production build, 46 of 46 baselines, frame budget 5 of 5. The 45 older baselines differed inside the toolbar only and were accepted. Live, in the production preview: SQ 26 found over Romania with its whole track from Singapore, followed, and removed; nothing of it in browser storage or the address; three flights that nobody heard said so; nothing requested before the first search. The relay stored a made-up key with mode 600 and refused to serve the file. A copy of `dist/` without the relay says that flights need the helper. Captures inspected: map, panel, following, Config, and 700×900.

**Not verified.** A real adsb.lol key. That requests stop while the page is hidden, and a used-up quota, in tests only. A flight landing while watched. A flight across the date line, live.

**Found, not done.** In a narrow window the toolbar is at the top and covers the map's credit line; the Flights panel still shows the credit for flights. LH 400 and BA 15 were not heard when tried, so whether their airlines send the number in the call sign is not known.
