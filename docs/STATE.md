# Development state

Updated: 2026-12-29
Status: ACTIVE

## Active work item

LIB-100 — Retire the legacy layer-flag surface. Second item of phase 2, structural debt in the hot files.

## Queue

Phase 2 continues, in this order:

1. LIB-101 — Split `sceneConfig.ts` into modules.
2. LIB-102 — Split `LayersTab.tsx` by topic.
3. LIB-103 — Split the frame loop and pointer input out of `App.tsx`.

Candidates, not yet written up:

- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-099](work/LIB-099-automatic-layer-registry-rebuilds.md) — Automatic layer registry rebuilds; fixed the Milky Way layer's stale reference city and time zone.

Previous: [LIB-098](work/LIB-098-committed-visual-baselines.md) — Committed visual baselines in the completion gate.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
