# LIB-170 — Setups that take turns

| Field | Value |
|-------|-------|
| ID | LIB-170 |
| Status | complete |
| Created | 2027-01-02 |

## Objective

Let a screen on the wall change by itself: from one preset to the next after a time, or to the one set for the time of day.

## Scope

**In**

- A list of setups under General: presets that come with Libration, saved ones, and the user's own settings.
- Change after one minute to six hours, or at a time of day set for each.
- The user's own settings stay as they are under every setup, also after a reload.

**Out**

- Turns of the map view: a preset holds no zoom or place to look at.
- Dimming or blanking the screen at night, and keeping it awake.
- A fade from one setup to the next.

## Approach

[ADR 0071](../decisions/0071-a-setup-is-shown-over-the-users-own-settings.md): a second document, the user's own, exists while setups take turns, and is the one that is stored.

## Acceptance criteria

- A turn never changes the stored settings, and turning it off brings them back exactly.
- A change the user makes meanwhile is kept, unless the setup shown sets the same thing.
- Nothing changes while the settings are open.
- A deleted preset is passed over.
- The gate passes, and no baseline moves.

## Completion record

**Built.** Setups that take turns, off by default, under General, below the presets.

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,366 tests in 496 files pass; build passes; 67 of 67 baselines match, none changed; frame budget 8 of 8.
- Live, in the container, with Live Earth, Quiet map, Night sky, and the own settings in turn. After one minute the map changed from Live Earth to Quiet map by itself, and no settings had been stored. When Live Earth came back, the ISS elements were not asked for again, and two cloud pictures were instead of the first ten. After a reload the first setup of the list was shown.
- Looked at: the section with both ways to change, and the map before and after a turn.

**Not verified**

- A whole day on the wall display.

**Known limits**

- After a reload the list starts with its first setup.
- A setup changes at once, without a fade, and a live layer that was never on needs a few seconds for its data.

**Left for later:** the map view as part of a setup, and the schedule of the wall screen ([`LAYERS.md`](../LAYERS.md)).
