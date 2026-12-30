# 0044 — Moving the shown time is runtime state, not configuration

- **Status:** Accepted
- **Date:** 2026-12-30
- **Work item:** [LIB-115](../work/LIB-115-timeline.md)

## Context

The timeline moves the shown time many times a second while it is dragged. The product already had one way to show another time, Demo time, which is configuration: a start, a speed, and a switch, saved with everything else and part of a preset.

## Decision

1. **Navigation is not saved.** It lives on the product clock and is gone after a reload. A display that restarts comes back live, or in the Demo time it was configured with.
2. **It is laid over Demo time, not beside it.** `navigatedData` presents a navigated start and speed as if they were the configured Demo time. There is still one source of the shown instant per frame, and one set of playback arithmetic.
3. **The latest instruction wins.** Editing Demo time, resetting it, or starting event playback ends navigation. Moving the time stops event playback; changing only the speed does not, until the sequence moves to its next event.
4. **Live means live.** The Live button ends navigation and also turns off a configured Demo time, which is a saved change.
5. **Navigation stays within 1900–2100,** the span of the eclipse data.

## Consequences

**Good.** Dragging writes nothing to storage and does not rebuild the scene. Presets and the saved configuration never pick up a time someone happened to scrub to.

**Costs.**

- A chosen moment cannot be bookmarked. The shown time in a link would be a separate decision.
- While navigating, the Data tab still shows the configured Demo time, not the one on screen.
