# ADR 0072 — Alerts are about now, and belong to a screen

Status: accepted (2027-01-02).

## Context

A map on the wall can show an earthquake that nobody notices. The app reads the sources already, but only for a layer that is on, and it follows the time shown, which may be another year. Setups may take turns on the same screen ([ADR 0071](0071-a-setup-is-shown-over-the-users-own-settings.md)).

## Decision

- An alert is about the present. While the map shows another time, nothing is asked for and nothing is told. This differs from every layer on purpose: a notice that an earthquake struck in 1994 is no alert.
- Which alerts are on belongs to the browser, under its own key, and not to the settings document. A preset, a file, or a turn of setups cannot switch them.
- An alert that is on arms the source it needs, and no other, whether or not the layer is on. It never shows the layer.
- Places are the user's own pins that are on and the reference city, from the user's own document, not from a setup shown over it. The reference cities that come as pins are left out, since most people never chose them.
- Each alert has a name for the thing it is about, and a list of names told is kept in the browser. What is told once is not told again, or not before a time: an aurora after twelve hours, a pass of the ISS after three quarters of an hour. A thing also has an age beyond which it is no news, so that a screen switched on after a week does not tell of the whole week.
- Alerts are looked for every fifteen seconds by a timer, outside the render path, in what the sources have brought.
- Notices are part of the page and not of the scene. Only their places go through the camera, as a clicked place does.
- The sound is made in the browser and is off by default. In quiet hours notices come without it.
- The settings and the notices of storms say that this is no warning service. Sources come late, fail, and leave things out.

## Consequences

- An alert costs requests although nothing is drawn of them. A screen with no alert on asks for nothing more than before.
- Browsers let a page sound only after someone has touched it since it loaded.
- A browser that is closed tells nothing.
