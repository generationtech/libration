# Development state

Updated: 2026-12-29
Status: ACTIVE

## Active work item

LIB-102 — Split `LayersTab.tsx` by topic. Fourth item of phase 2, structural debt in the hot files.

## Queue

Phase 2 continues, in this order:

1. LIB-103 — Split the frame loop and pointer input out of `App.tsx`.

Candidates, not yet written up:

- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- The factory base map has a graticule drawn into the image, so the Grid layer cannot fully switch grid lines off (found in LIB-100).
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-101](work/LIB-101-split-scene-config.md) — `sceneConfig.ts` split into modules under `src/config/v2/scene/`.

Previous: [LIB-100](work/LIB-100-retire-legacy-layer-flags.md) — The scene is the only record of which layers are on; older saved documents migrate on load.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
