# LIB-156 — The full original look for whoever runs a copy

| Field | Value |
|-------|-------|
| ID | LIB-156 |
| Status | complete |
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

## Completion record

**Delivered**

- `extras/`: fonts, or the zip files they come in, are known by the name inside and used by `./dev up` and `./dev preview` in every browser. `./dev extras` says which are in place, where to get the others, and what their authors allow. Config → Extras shows how many are in use and which come from the folder.
- The owner's copies of the three originals are in that folder on their computer.

**Verified**

- In a fresh headless browser, on the running dev server and on the production build in the preview: all three in use without a click, console clean.
- The public image: the page names no extras, `/extras/fonts/kremlin` is 404, and its files have no trace of the originals. Git ignores the files.
- Whole gate: type-check, build, 3727 tests, 46/46 baselines, frame budget 5/5.

**Not verified**

- `./dev preview` from another device: port 4173 did not answer over the network address from a container, probably because of the firewall.

**Found, not done**

- None.
