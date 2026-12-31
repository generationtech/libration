# ADR 0060 — All aircraft come from OpenSky, for people with an account of their own

Status: accepted (2026-12-31). Extends [ADR 0056](0056-a-relay-on-the-users-computer.md), [ADR 0058](0058-the-public-server-keeps-nothing.md), and [ADR 0059](0059-every-third-party-thing-is-in-one-register.md).

## Context

The owner wants every aircraft in the world on the map. Of the sources found, one gives the whole world in one answer without a contract: The OpenSky Network, run by researchers on what volunteers' receivers hear.

Its terms allow research and non-commercial use. Commercial live use needs an agreement with them. A free account has 4,000 credits a day; the world costs 4 of them. Without an account there are 400, for everyone behind one address together. Its programs sign in with an "API client", an id and a secret that a person creates on their account page, and get a token that lasts 30 minutes.

What the app may do depends on who uses it and for what, which the project cannot know. A public site that offers this to its visitors is a further question that only the site's host and OpenSky can settle.

## Decision

- **Each person uses their own account and accepts OpenSky's terms themselves.** The app sends them there, and takes the account only after they have said that they accept the terms and that their use is not commercial. OpenSky is never asked without an account.
- **The id and secret are one key** in the sense of ADR 0058: in the browser's own cookie, never in the page, the settings, or a file. The relay signs in before it saves them, so a wrong one is noticed at once.
- **The token stays in the relay's memory**, found by a hash of the key, until it ends. The secret itself is still kept nowhere.
- **The world is asked for at most once in two minutes for each account**, however many screens it is on: 720 of the 1,000 times a day that the account has. The answer goes to that account only.
- **The relay passes on what the map needs**: aircraft in the air, with place, height, speed, and direction, in short rows. Nothing is stored.
- **On a public site it is off** until the host sets `LIBRATION_OPENSKY=on`, which the hosting guide says to do only once OpenSky has agreed.
- The credit is on the map, and the paper OpenSky asks to be cited is under About.

## Consequences

- The project itself redistributes nothing of OpenSky's, and holds nobody's account.
- People need five minutes and an account before they see anything. The layer has to say so plainly.
- Between two answers the aircraft are where their speed and direction would have brought them. One that turned is off by a few kilometres until the next answer.
- OpenSky may refuse servers at large cloud providers. A public site there may find that it cannot offer this at all.
- Receivers stand mostly in Europe and North America. Oceans, much of Africa, and parts of Asia look empty; that is the data, not the traffic.
