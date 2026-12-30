# LIB-111 — Remember the map view, and put it in the address

| Field | Value |
|-------|-------|
| ID | LIB-111 |
| Status | active |
| Created | 2026-12-30 |
| Completed | — |

## Objective

Reloading the page forgets the zoom, the position, and what was being tracked. The view should come back, and its address should be enough to bookmark or share it.

## Scope

**In**

- Zoom, position, tracking target, and tracking mode, saved in the browser and written to the address.
- A record of the decision ([ADR 0042](../decisions/0042-the-map-view-is-saved-and-linkable.md)).

**Out**

- Putting layers, base map, time, or other settings in the link.
- Views inside presets, a "copy link" button, and browser-history entries for each view.

## Approach

- One text form serves both the address and storage: `track`, `lock`, `zoom`, `at`. Defaults are left out, so the ordinary view has a plain address.
- An address that names a view wins over the saved one.
- Only the user's own changes are recorded, once they settle.
- The ISS has no position until its data arrives, so a restored ISS view waits for it.

## Acceptance criteria

- A reload restores the view, with or without its address.
- Malformed values fall back to the default without an error.
- A tracked target that goes away by itself does not erase the saved choice.
- DEV scenarios neither read nor write a saved view, and every baseline is unchanged.
