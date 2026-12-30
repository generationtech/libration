# LIB-111 — Remember the map view, and put it in the address

| Field | Value |
|-------|-------|
| ID | LIB-111 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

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

## Completion record

**Summary** — as described above. `src/app/mapViewState.ts` is the text form, `src/app/keepMapView.ts` writes it, and `MapView` can start from it. How it behaves is in [camera and tracking](../implementation/camera-and-tracking.md#saved-and-linked-views).

**Verification** — type-check and build pass; 3006/3006 tests in 302 files; 27/27 screenshot baselines match, none updated; frame budget 4/4 (4.1/10, 7.1/10, 27.5/45, 52.4/70 ms).

**Visual** — ordinary startup at 1920×1080 in headless Chromium: zoomed on Earth, and moved and zoomed while tracking the Moon, each before and after a reload; a link over a saved view; nonsense in the address; a scenario with a view in its address; a restored ISS view with its live feed delayed four seconds, then with the feed blocked.

**Not verified** — Safari and Firefox. Two tabs open at once.

**Discovered**

- If the ISS data goes stale while it is being tracked, the map returns to Earth and stays there until a reload or a new choice. That is how it worked before; a display left running might prefer it to resume.
