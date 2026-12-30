# LIB-120 — Animated moves

| Field | Value |
|-------|-------|
| ID | LIB-120 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

The map glides to its new view when the tracking target or mode changes or the view is reset, instead of jumping, so the eye can follow where it went. Left over from phase 4.

## Scope

**Out** — time jumps while tracking, which still move the map at once.

## Acceptance criteria

- A change of target or mode, and Reset view, glide for under a second and end exactly where they used to jump to.
- The glide goes the short way round, across the date line if that is shorter, and shows nothing beyond the poles.
- A drag, wheel, or pinch takes over from what is on screen, with no jump.
- Nothing glides at startup, or for someone who asks for reduced motion.
- The saved and linked view is the destination, never a point along the way.

## Approach

Every frame and camera shows a centre and a magnification, so two of them can be compared even when their frames differ. The new frame takes effect at once, and the camera starts from the offset that keeps the old view on screen, which then shrinks to nothing. The target may move meanwhile. Only `MapView` knows; plan builders see an ordinary camera.
