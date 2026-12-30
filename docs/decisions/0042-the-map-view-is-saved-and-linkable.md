# 0042 — The map view is saved, and its address is a link to it

- **Status:** Accepted
- **Date:** 2026-12-30
- **Work item:** [LIB-111](../work/LIB-111-saved-and-linkable-view.md)

## Context

The camera and the tracked object were forgotten on every reload. ADRs [0026](0026-scene-camera-independent-of-projection-and-reference-frame.md) and [0034](0034-tracking-ui-is-orthogonal-target-and-mode.md) left saving them, and putting them in the address, undecided. A display on a wall restarts now and then and should come back as it was.

## Decision

1. **The view is not configuration.** It is kept beside `LibrationConfigV2`, under its own storage key, and is not part of a preset. Changing the look does not move the map, and moving the map does not change the look.
2. **One text form serves the address and storage.** `track` is the target, `lock` the mode, `zoom` the scale, `at` the middle of the map as `latitude,longitude`. While something is tracked, `at` is an offset from it. Defaults are left out.
3. **The address wins over the saved view.** A plain address means "where I left it". Opening a link does not replace the saved view until the user changes something.
4. **Only the user's own changes are recorded,** once they settle, replacing the current history entry. When a tracked object disappears by itself the map returns to Earth, but the recorded choice stays, so a reload tries again.
5. **An automatic scale is recorded as automatic,** by leaving `zoom` out.
6. **A view restored around the ISS waits for its position** for as long as the ISS layer is on and time is live. Every other target is known in the first frame, or is not shown and is dropped.
7. **Anything unreadable is ignored.** DEV scenarios neither read nor write a view.

The camera remains a view. It still changes no entity, time, or projection.

## Consequences

**Good.** A bookmark is a view. The form is short enough to read and to write by hand.

**Costs.**

- These parameter names and the target values from `trackingTargetSelectValue` are now a public format; renaming one breaks existing links.
- A link carries the view only. One that tracks a city or planet the recipient does not show opens on the whole Earth, and a custom pin exists only in the browser that made it.
- The whole-Earth view has a plain address, so sharing it opens the recipient's own last view.
- Two open tabs share one saved view; the last change wins.
