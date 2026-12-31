# LIB-156 — The full original look for whoever runs a copy

| Field | Value |
|-------|-------|
| ID | LIB-156 |
| Status | active |
| Created | 2026-12-31 |

## Objective

The owner wants their own installation to have everything at its best, by itself. Outsiders may have to download files and accept terms on their own.

## Scope

**In** — A private `extras/` folder whose original fonts the servers for one household use in every browser; `./dev extras`, which says what is missing and where to get it; the state of it in Config → Extras.

**Out** — Passing the originals on: they stay out of git, builds, and the public image. The published history.

## Acceptance criteria

- With the files in the folder, a browser that never saw this copy shows the originals without a click, from `./dev up` and `./dev preview`.
- A font added in the browser goes before the one in the folder.
- The public image and the build have neither the fonts nor a way to ask for them, and the committed screenshots do not depend on the folder.

## Completion record

_Not yet complete._
