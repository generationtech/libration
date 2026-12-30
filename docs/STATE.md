# Development state

Updated: 2026-12-29
Status: IDLE

## Active work item

None. Phase 1, regression safety net (LIB-096 to LIB-098), is complete.

## Queue

Nothing queued.

Candidates, not yet written up:

- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-098](work/LIB-098-committed-visual-baselines.md) — Committed visual baselines in the completion gate.

Previous: [LIB-097](work/LIB-097-remove-page-margin.md) — Page margin around the canvas removed.

Before that: [LIB-096](work/LIB-096-vitest-5-upgrade.md) — Vitest 5 upgrade.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
