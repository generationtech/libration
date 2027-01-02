# ADR 0071 — A setup is shown over the user's own settings

Status: accepted (2027-01-02).

## Context

A screen on the wall should change from one preset to another by itself. Using a preset writes into the settings and stores them, and what it replaced is gone except for undo ([ADR 0051](0051-presets-hold-parts-of-the-settings.md)). Done every ten minutes, that would leave the user with a mixture of presets in place of their own settings, and with an undo list full of steps nobody made.

## Decision

- While setups take turns there are two documents: the user's own, and the one shown. The shown one is always the own one with one setup applied, never one setup on top of another. Only the own one is stored.
- A change that the user makes is made in the shown document. It is made in the own one too, where the two had the same value before. Where they differed, the setup decides, and the change lasts until the next turn.
- A preset or a file that the user puts to use by hand goes into both, whole.
- "My own settings" can be one of the setups.
- The list of setups is no part of the settings document, so that no preset or file can contain it. It belongs to the browser, under its own key. It names presets by their ids; one that no longer exists is passed over.
- Turns follow the clock of the computer, not the time shown, which may run a thousand times faster.
- A turn empties the undo list. Its steps were made in front of another map.
- Nothing changes while the settings are open. Afterwards the time until the next change starts again.

## Consequences

- Turning it off, or a crash in the middle, leaves the user's settings as they were.
- Everything that reads the settings reads the shown document and does not know about turns. Only the commit path and the settings file know of the own one.
- Layers that a setup switches on load when its turn comes, if their data is not there yet.
