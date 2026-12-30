# Development state

Updated: 2026-12-29
Status: ACTIVE

## Active work item

[LIB-098](work/LIB-098-committed-visual-baselines.md) — Committed visual baselines in the completion gate.

Next step: commit the baselines and the comparison tool, and run the comparison from `./dev check`.

## Queue

Nothing queued. LIB-098 is the last item of phase 1, regression safety net.

Candidates, not yet written up:

- happy-dom 21, to clear the one remaining dev-toolchain audit advisory.
- Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-097](work/LIB-097-remove-page-margin.md) — Page margin around the canvas removed.

Previous: [LIB-096](work/LIB-096-vitest-5-upgrade.md) — Vitest 5 upgrade.

Before that: [LIB-095](work/LIB-095-split-reference-docs-by-subsystem.md) — Reference docs split by subsystem.

The LIB-093 commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
