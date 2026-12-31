# LIB-157 — Every aircraft in the world

| Field | Value |
|-------|-------|
| ID | LIB-157 |
| Status | active |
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
