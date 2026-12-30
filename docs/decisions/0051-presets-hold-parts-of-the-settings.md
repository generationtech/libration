# ADR 0051 — Presets hold parts of the settings

Status: accepted (2026-12-30).

## Context

A saved preset was a copy of the whole document, so using one for its look also moved the city, the pins, and the time shown. Separately, "factory look" had its own idea of which settings are a look, and four full configurations in the source were labelled presets but could not be reached.

## Decision

- The document is divided into seven parts, each a list of paths: map and light, layers, instrument and fonts, pin style, pins, city and time zone, demo time and playback. Every setting belongs to exactly one, and a test fails when a new one belongs to none.
- A saved preset holds only the parts chosen for it, in the shape of the document. What was not chosen is not stored, so a preset given to someone else does not carry the owner's pins.
- Using a preset replaces those parts through the ordinary commit path. Presets used one after another combine, and the last one wins. No stack is stored: saving the result does the same.
- "In use" is worked out, not remembered: a preset is in use when using it would change nothing. Several can be in use at once.
- The presets that come with Libration are functions of the current document and may change less than a part. Those that choose layers leave how each layer is drawn. Factory look is one of them.
- Each part is checked on its own when read, so one that is damaged does not take the others with it.

## Consequences

- Presets saved by earlier builds are read as presets with every part. An earlier build does not read presets saved by this one.
- Whether the Sky panel is open is not part of any preset.
- Using a preset is one step to undo, except for the time shown, which is not undoable ([ADR 0050](0050-undo-reverses-the-settings-a-change-touched.md)).
