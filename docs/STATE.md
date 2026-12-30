# Development state

Updated: 2026-12-29
Status: IDLE

## Active work item

None.

## Queue

No proposed items yet. Candidates found during LIB-094, to be written up when direction is given:

1. Remove the default 8 px body margin so the canvas fills the viewport (rendered-output change).
2. Vitest 5 upgrade to clear the four remaining dev-toolchain audit advisories.
3. Tidy the scaffold-era Tauri assumptions in `vite.config.ts`.

## Last completed

[LIB-095](work/LIB-095-split-reference-docs-by-subsystem.md) — Reference docs split by subsystem.

Previous: [LIB-094](work/LIB-094-containerized-dev-environment-and-autonomous-workflow.md) — Containerized development environment and autonomous workflow.

Before that: [LIB-093](work/LIB-093-galactic-center-and-anticenter-tracking-targets.md) — Galactic Center and Galactic Anticenter tracking targets. ADR 0037. That commit (`bee96ba`) is where `main` and `cursor-era` sit.

## Blockers

None.

## Known failing verification

None.

## Waiting on the human

- **Direction.** The product themes to work on next ([`docs/ROADMAP.md`](ROADMAP.md)).
- **Firewall.** `ufw` is active on the development host; if the LAN URL does not load, opening ports 1420 and 4173 needs root.
- **2.0.0 release.** Tag `v2.0.0` is on the remote (checked 2026-12-29); `main` is 15 commits ahead of it. Whether a GitHub Release was published was not checked.
