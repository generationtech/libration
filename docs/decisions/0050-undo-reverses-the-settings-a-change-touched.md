# ADR 0050 — Undo reverses the settings a change touched

Status: accepted (2026-12-30).

## Context

Settings need undo and redo. All of them go through one commit path with an immutable document before and after, so keeping whole documents would be the simplest history. But that path is also used by the program itself: event playback commits a new demo start time at each event. Putting back an old document would also put back an old start time.

## Decision

- A step is the list of settings a user's change touched, each with its value before and after. Undo writes the old values into the current document and leaves the rest of it alone.
- The steps come from comparing the two documents, not from the controls. A new setting needs no work to be undoable.
- What is being shown is not undoable: the data mode and demo time, which the timeline controls ([ADR 0044](0044-time-navigation-is-runtime-state.md)), and whether the Sky panel is open.
- Changes to the same settings less than a second apart are one step, so dragging a slider is one step.
- The last hundred steps are kept, for the session only.

## Consequences

- Loading a preset, restoring the factory look, and opening a settings file are each one step, with no undo of their own.
- A list that changes length, such as custom pins, is one setting and is put back whole.
- Commits by the program itself must not be recorded. Only `updateConfig` in `App.tsx` records.
