# Development state

Updated: 2026-12-29
Status: ACTIVE

## Active work item

[LIB-107](work/LIB-107-visual-refinement.md) — refine the look of the whole product, on its own branch, `claude-era-visual-refinement`. `claude-era` keeps the current look until the owner decides. Phase 4, finishing the scene view (saved camera and tracking, view in the URL, pinch zoom), follows.

## Queue

Empty.

Candidates, not yet written up:

- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- The factory base map has a graticule drawn into the image, so the Grid layer cannot fully switch grid lines off (found in LIB-100).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-106](work/LIB-106-frame-budget.md) — a frame budget, enforced by `./dev check`.

Previous: [LIB-105](work/LIB-105-illumination-raster-cost.md) — frame work down from about 155 ms to 4; the illumination raster is rebuilt once a second instead of every frame.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **The new look.** Whether LIB-107 should be merged into `claude-era`.
- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
