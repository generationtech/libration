# LIB-120 — Animated moves

| Field | Value |
|-------|-------|
| ID | LIB-120 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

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

## Completion record

**Summary.** Changing the target or mode, losing a target, and Reset view glide for 0.9 s. A drag, pinch, or wheel takes over partway.

**Verification.** `./dev tsc` clean, `./dev build` OK, `./dev test` 3119 of 3119, baselines 28 of 28 unchanged, `./dev perf --check` 5 of 5 within budget.

**Visual.** `baseline` at 1920×1080. Earth to Sun, Sun to Moon, Moon to Earth, and Reset from a zoomed view each moved in steps and ended where a jump would. Two moments of the glide to the Moon were held and inspected: layers in register, no band beyond a pole. A drag begun during a glide moved the map exactly with the pointer. With reduced motion the map jumped.

**Not verified.** Smoothness on a real display. Headless Chromium draws 20 frames a second even when nothing moves, and a glide kept that pace apart from single gaps of up to 0.12 s in most runs and one of 0.3 s on Reset from a zoomed view. Pinching during a glide was not tried in a browser.
