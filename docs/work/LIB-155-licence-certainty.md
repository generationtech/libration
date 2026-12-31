# LIB-155 — Licence certainty

| Field | Value |
|-------|-------|
| ID | LIB-155 |
| Status | active |
| Created | 2026-12-31 |

## Objective

The owner wants Libration to comply fully with every licence it depends on, and wants people who must fetch or sign up for something themselves to have one easy place to do it, so that they can use the product to the full.

## What the audit found

- Five hour marker fonts (Computer, FLIPclock, Kremlin, Zeroes One, Zeroes Two) have no licence that lets us pass them on.
- The fallback map `world-equirectangular.jpg` is described as our own drawing, and is not.
- The desktop icons are the default logo of Tauri.
- The licence texts of the bundled libraries and of two open fonts are not shipped with the app.
- The app has no page that names its sources, its own licence, and its source code.
- Nobody has read the terms of the live sources with a public site in mind.
- Nothing stops the next file without a licence from slipping in.

## Scope

**In**

- One register of everything third-party that is shipped or contacted, checked by the gate against the files, the fonts, the packages, and the live hosts.
- Replacing what may not be passed on.
- The licence texts in the build, and a page in the app with sources, licences, and the source code.
- One page, **Extras**, with everything a person can add: fonts of their own, and keys or accounts with data providers.
- Meeting the terms of the live sources.

**Out** — rewriting published history or changing `main`, which need the owner's word. New data sources. Legal advice: this is careful reading, not a lawyer's opinion.

## Approach

[ADR 0059](../decisions/0059-every-third-party-thing-is-in-one-register.md).

## Acceptance criteria

- A file under `public/`, `src/assets/`, `assets-source/`, or `src-tauri/icons/` that no entry of the register covers fails the gate. So do a font without an open licence, a bundled package with a licence that is not on the allowed list, and a live host without an entry.
- The build contains the full text of every licence that asks for it, and the app links to it.
- Every credit that a licence asks for can be read in the app, with what was changed.
- A person can add their own copy of a replaced font in one step. It stays in their browser, survives a reload, can be removed, and never leaves their computer.
- Settings saved with one of the five fonts still work.

## Completion record

_Not yet complete._
