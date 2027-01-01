# LIB-157 — Every aircraft in the world

| Field | Value |
|-------|-------|
| ID | LIB-157 |
| Status | complete |
| Created | 2026-12-31 |

## Objective

Show every aircraft that is heard anywhere in the world, moving, on the map. The data is OpenSky's, asked for with the user's own free account. This is the second of the three levels the owner set (LIB-153), approved on 2026-12-31.

## Scope

**In**

- OpenSky in the relay: signing in with the user's own API client, one question for all aircraft, a compact answer.
- Config → Extras: how to get an account, OpenSky's terms to accept, entering and removing the API client.
- A map layer, off by default, that moves the aircraft between answers and stays within the frame budget with some 7,000 of them.
- Clicking an aircraft says what it is, and can hand it to the Flights panel.
- A public site offers this only when its host says so, since OpenSky allows non-commercial use only and each host must settle that with them.

**Out** — flight numbers proper, timetables, and destinations (level 3, FlightAware); aircraft on the ground; past traffic.

## Approach

The relay of ADR 0056 and ADR 0058, extended; [ADR 0060](../decisions/0060-all-aircraft-with-the-users-own-account.md). The world's aircraft are runtime state like the watched flight, drawn by an ordinary scene layer. One answer costs 4 of the 4,000 credits a free account has in a day, so 1,000 a day; asking every 2 minutes takes 720.

## Acceptance criteria

- With an account, the layer shows the aircraft in the air, where they are now and which way they go, within two minutes of the truth, and says how old and how many.
- Without one, it says what is needed and where. A refused account, a used-up day, an unreachable OpenSky, a site that does not offer it, and a missing relay each say so.
- The account is never sent back to the page, saved with the settings, exported, or logged. Answers got with one account go to that account only.
- Nothing is asked while the layer is off, the page hidden, or another time shown.
- The frame budget holds with 7,000 aircraft, at world scale and zoomed in.
- No OpenSky data is in the repository.

## Completion record

_Not yet complete._

## Completion record

**Delivered.** OpenSky in the relay, with the user's own API client. Config → Extras: the steps to an account, OpenSky's terms to accept, and the fields. The scene layer `liveAircraft`, off by default, with its switch in Layers and in the Flights panel: darts by altitude, shapes of four kinds from closer in, call signs with up to 120 in view. A click names an aircraft, follows it, and can hand it to the Flights panel. A host has to turn OpenSky on for a public site. Kept plans (`RenderPlan.isKept`) in the Canvas backend. Scenarios `live-aircraft` and `live-aircraft-near`.

**Verified.**

- Type-check, 3,781 tests, build, 48 of 48 baselines, frame budget 6 of 6 with `live-aircraft` added.
- With 8,000 aircraft in headless Chromium the interval between frames is that of the plain map: 44 ms on the world, 56 against 54 ms at 8× over Europe. Without the kept picture it was 114 ms there.
- In a browser with the built app and a stand-in for OpenSky: no account, a refused one, and a good one each do what they should; 7,000 aircraft arrive; nothing is asked before the layer is on; the secret is in no relay answer, `localStorage`, or readable cookie; removing the account clears the map.
- Screenshots of the world, the close-up, a clicked aircraft, the Extras form, the Flights panel, and the Layers line.

**Not verified.** The real OpenSky: no account was at hand, so sign-in, the shape of its answer, and its speed are from its documentation. OpenSky's terms page refuses automated reading; each user reads and accepts it themselves.

**Found, not done.** Darts can lie next to the names of pins and make them harder to read where traffic is dense (with LIB-143). `./dev perf` counts painting of the map as work of a kept plan in close-ups; the budget is on work, so only the interval shows the gain.
