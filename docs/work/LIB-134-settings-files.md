# LIB-134 — Save settings to a file and open one

| Field | Value |
|-------|-------|
| ID | LIB-134 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Settings and presets live in one browser. They can now be saved to a file, opened on another screen, and kept as a backup.

## Scope

**In** — a file with the current settings and the saved presets; a file with one preset; opening either, seeing what is in it, and choosing what to take; a plain message when a file cannot be used.

**Out** — syncing between machines; settings in a shared link.

## Approach

A file holds settings and presets in the same form as saved presets ([ADR 0051](../decisions/0051-presets-hold-parts-of-the-settings.md)), so the same checks read it. Taking settings from a file is an ordinary change that can be undone. Presets are added; none is replaced.

## Verification

- Unit tests for writing, reading, damaged and foreign files, and duplicates; a component test for opening.
- In a browser: save, clear the storage, open, and compare.

## Completion record

## Completion record

- General has a Files section: "Save to a file" writes the current settings and every saved preset; "Open a file" shows what is in one and offers to use its settings or add its presets. A saved preset can also be saved to a file of its own.
- Presets from a file are added, with a number when the name is taken. One that is already here is not added twice.
- A file from something else, from a newer version, over 5 MB, or with nothing readable gets one plain sentence. A file damaged in part is read as far as it can be.

**Evidence** — type-check and build clean; 3288 tests pass; 30 of 30 baselines match, none changed. In a browser with real downloads: saved from one storage and opened in an empty one, the stored document came out identical and the preset the same but for its id. Captured and inspected at 1600×900 and 390×844.

**Not verified** — Safari and Firefox; opening a file on a real phone. The frame budget is run at the end of the phase.
