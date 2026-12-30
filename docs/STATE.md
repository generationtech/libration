# Development state

Updated: 2026-12-30
Status: IDLE

## Active work item

None. Next is Phase 4, finishing the scene view (saved camera and tracking, view in the URL, pinch zoom).

## Queue

Empty.

Candidates, not yet written up:

- Correct the topography map's credit, or drop it as a duplicate of Blue Marble (LIB-108).
- Phone layout: the eclipse panel and toolbar cover the map and the clock (LIB-108).
- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-108](work/LIB-108-visual-refinement-follow-up.md) — hour numbers on narrow screens, plain Config labels, a way back to the factory look, and the map fleck, on `claude-era-visual-refinement`.

Previous: [LIB-107](work/LIB-107-visual-refinement.md) — a new look for the map, the instrument, and the controls, on its own branch, `claude-era-visual-refinement`. `claude-era` keeps the old look until the owner decides.

Before that: [LIB-106](work/LIB-106-frame-budget.md) — a frame budget, enforced by `./dev check`.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **The new look.** Whether `claude-era-visual-refinement` should be merged into `claude-era`.
- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
