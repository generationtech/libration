# Development state

Updated: 2026-12-29
Status: ACTIVE

## Active work item

LIB-105 — bring the illumination raster down from ~150 ms a frame, pixels unchanged. Phase 3 is performance: measure, reduce, then hold a budget.

## Queue

1. LIB-106 — set a frame budget from the resulting numbers and enforce it.

Candidates, not yet written up:

- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- The factory base map has a graticule drawn into the image, so the Grid layer cannot fully switch grid lines off (found in LIB-100).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-104](work/LIB-104-frame-profiler.md) — frame profiler, performance overlay, and `./dev perf`.

Previous: [LIB-103](work/LIB-103-split-app-frame-loop.md) — the frame loop, product clock, map view, and pointer input split out of `App.tsx`.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
