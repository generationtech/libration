# Development state

Updated: 2026-12-30
Status: ACTIVE

## Active work item

[LIB-111](work/LIB-111-saved-and-linkable-view.md) — remember the map view, and put it in the address.

## Queue

Empty.

Candidates, not yet written up:

- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-110](work/LIB-110-pinch-zoom.md) — pinch to zoom on touch screens.

Previous: [LIB-109](work/LIB-109-map-credit-and-phone-layout.md) — the miscredited map removed and the phone layout cleared.

Before that: [LIB-108](work/LIB-108-visual-refinement-follow-up.md) — hour numbers on narrow screens, plain Config labels, a way back to the factory look, and the map fleck.

Then: [LIB-107](work/LIB-107-visual-refinement.md) — a new look for the map, the instrument, and the controls. Merged into `claude-era` with LIB-108 and LIB-109 on 2026-12-30.

And: [LIB-106](work/LIB-106-frame-budget.md) — a frame budget, enforced by `./dev check`.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
