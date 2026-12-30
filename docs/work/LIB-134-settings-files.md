# LIB-134 — Save settings to a file and open one

| Field | Value |
|-------|-------|
| ID | LIB-134 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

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
