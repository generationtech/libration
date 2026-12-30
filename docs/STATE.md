# Development state

Updated: 2026-12-30
Status: ACTIVE

## Active work item

[LIB-116](work/LIB-116-past-earthquakes.md) — past earthquakes, and the archive path the next two items reuse. Second of four items in phase 6 of the [plan](ROADMAP.md#planned-phases), time navigation.

## Queue

1. [LIB-117](work/LIB-117-past-iss.md) — past ISS.
2. [LIB-118](work/LIB-118-past-clouds.md) — past clouds.

Candidates, not yet written up:

- Smoother accelerated playback: about 27 ms of work a frame, 53 during a solar eclipse (LIB-106).
- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-114](work/LIB-114-visible-lunar-locus.md) — the lunar locus is silver instead of near-black, so it can be seen.

Previous: [LIB-113](work/LIB-113-density-by-zoom.md) — a finer grid and more earthquake labels as the map is zoomed in.

Before that: [LIB-112](work/LIB-112-sharp-zoomed-map.md) — the map, city lights, and shading are sharp when zoomed in.

Earlier: [LIB-111](work/LIB-111-saved-and-linkable-view.md) — the map view is remembered, and its address is a link to it.

Then: [LIB-110](work/LIB-110-pinch-zoom.md) — pinch to zoom on touch screens.

Before that: [LIB-109](work/LIB-109-map-credit-and-phone-layout.md) — the miscredited map removed and the phone layout cleared.

Then: [LIB-108](work/LIB-108-visual-refinement-follow-up.md) — hour numbers on narrow screens, plain Config labels, a way back to the factory look, and the map fleck.

And: [LIB-107](work/LIB-107-visual-refinement.md) — a new look for the map, the instrument, and the controls. Merged into `claude-era` with LIB-108 and LIB-109 on 2026-12-30.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** Starting phase 6, or going back for the parts of phase 4 that were not built ([`docs/ROADMAP.md`](ROADMAP.md#planned-phases)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
