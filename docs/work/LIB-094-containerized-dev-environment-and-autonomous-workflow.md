# LIB-094 — Containerized development environment and autonomous workflow

| Field | Value |
|-------|-------|
| ID | LIB-094 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Move development off the retired VM and off Cursor onto a fresh host where the only installed tool is rootless Podman, and replace the human-gated process with one an AI agent can run end to end — including seeing what it renders.

## Scope

**In**

- A container image and a single `./dev` entry point for every toolchain command.
- A LAN-reachable dev server.
- Unattended visual verification: headless capture, interaction, before/after pixel comparison.
- Rewrite of the process documents and removal of the Cursor rules.
- In-range security updates to the development toolchain, because the dev server is now network-exposed.

**Out**

- Any change to product behaviour or rendered output.
- Committed screenshot baselines in the test suite.
- The Vitest major upgrade needed to clear the remaining audit advisories.
- The Tauri shell.

## Approach

- **Container, not host tooling.** `tools/dev/Containerfile` pins Node 24 by digest and carries Chromium's OS libraries and ImageMagick. The repository is bind-mounted with `--userns=keep-id`; nothing is copied into the image, and the image tag is a hash of the Containerfile. Git and SSH keys stay on the host and are never visible to a container.
- **Browser binary follows `package-lock.json`.** `playwright` is a pinned dev dependency; `./dev setup` downloads the matching headless Chromium into a cache outside the repository. The image holds only the OS libraries, so bumping Playwright does not require an image rebuild.
- **Harness owns its server.** `tools/visual/harness.ts` starts a private Vite server on a free loopback port with its own dependency cache, no watcher, and no HMR, so captures never contend with `./dev up` and can serve a git worktree of any commit (`--ref`).
- **Captures run with no network.** With the default rootless network, headless Chromium intermittently aborted the first page load with `ERR_NETWORK_CHANGED` (4 of 11 single-scenario runs); the likely cause is the container's network interface finishing its setup just after start. Loopback is all a capture needs, so `shot` and `visual-run` use `--network=none`; `--online` opts back in for live-feed checks, and the harness reloads once if the application fails to mount.
- **Readiness is observed, not timed.** A page is settled when two consecutive viewport screenshots are byte-identical.
- **Process.** The agent owns decomposition, design, verification, and local commits; the human owns direction, the remote, root, and licensing questions. `proposed → approved` is gone. The development log is archived; git history is the chronology. Work lives on a `claude-era` branch; `cursor-era` marks the last commit of the earlier process and `main` is left there.

No architecture invariant changes; no ADR.

## Acceptance criteria

- `./dev setup` then `./dev check` succeeds on a host with only Podman, with results matching the last recorded baseline.
- `./dev up` serves the application to another machine on the LAN by host name.
- The agent can capture any DEV scenario, interact with it, and view the result without human help.
- Two independent captures of every scenario are byte-identical.
- No current document instructs the reader to use Cursor or to wait for human approval of ordinary work.

## Completion record

**Summary**

- Added `dev`, `tools/dev/Containerfile`, `tools/visual/{harness,cli,pngDiff}.ts` with a unit test, `tsconfig.tools.json`.
- `./dev check` now type-checks `tools/` as well as `src/`; fixed the two type errors that surfaced (`tools/fonts/fontMetadata.ts`, a cast in `tools/maps/baseMapPrepareLib.test.ts`). No assertion changed.
- Added `playwright` 1.66.1 (dev). `npm audit fix` in range: Vite 7.3.2 → 7.3.8, Vitest 3.2.4 → 3.2.7, happy-dom 20.8.9 → 20.14.6, plus transitive updates. `package.json` ranges unchanged apart from the new dependency.
- Rewrote `AGENTS.md`, `docs/WORKFLOW.md`, `docs/work/TEMPLATE.md`, `docs/STATE.md`; replaced the procedure sections of `docs/VISUAL_VERIFICATION.md` (scenario catalog and feature checklists kept); updated `README.md`, `docs/IMPLEMENTATION.md` §1/§13/§14, `docs/ROADMAP.md`, and three stale mentions in specs and `FUTURE_FEATURES.md`.
- Removed `.cursor/rules/`. Moved `docs/DEVELOPMENT_LOG.md` to `docs/history/DEVELOPMENT_LOG-2026-08.md`.

**Verification**

- Before any change, in the container: `tsc --noEmit` clean; `vitest run` 285 files / 2871 passed; `vite build` succeeded — identical to the LIB-093 record.
- After all changes: `./dev check` passed — `tsc` clean for `src` and `tools`; 286 files / 2875 passed (the four new tests are `pngDiff.test.ts`); `vite build` succeeded.
- `./dev up`: HTTP 200 from this host at `127.0.0.1:1420`, `172.27.160.170:1420`, and `kenpc:1420`.
- `npm audit --omit=dev`: 0 vulnerabilities. `npm audit`: 4 remain (Vitest, `@vitest/mocker`, tinypool), all requiring Vitest 5.

**Visual**

- All 27 scenarios captured at 1920×1080 from the working tree and again from a clean worktree of `HEAD` (`bee96ba`): 27/27 byte-identical.
- After the dependency updates, all 27 recaptured and compared with the pre-update captures: 27/27 byte-identical.
- `baseline` inspected: chrome band, base map, illumination, city pins, lunar-eclipse placard, HUD all present and as documented.
- `milky-way` with interaction: `C` opens the Config panel on Layers; selecting Moon as Tracking target with wheel zoom produces a Moon-centred, zoomed position-lock view with Mode reading `position`.
- Flake check: `./dev shot milky-way` 12 consecutive runs without network, 0 failures (4 failures in 11 runs with the default network).

**Not verified**

- Reaching port 1420 from a different machine. `ufw` is active on the host and no rule was added (needs root).
- `./dev preview` and `--online` captures were not exercised.
- The plain-npm path on a host with a modern Node, described in the README, was not run; the host has Node 12.
- `maps:prep` and `eclipse:prep` inside the container. `fonts:prep` ran and reported no changes.

**Discovered, not done**

- The page has the browser's default 8 px body margin: the canvas sits at (8, 8) and is 1904×1080 in a 1920×1080 viewport, leaving a border of page background and 16 px of vertical overflow.
- Four dev-toolchain audit advisories need the Vitest 5 major upgrade.
- `vite.config.ts` comments and the `TAURI_DEV_HOST` branch are scaffold-era; `./dev up` works around them with command-line flags.
- With Moon position-lock and wheel zoom on `milky-way`, a wide white vertical bar appears near the antimeridian and grid lines render thick and soft. Cause not investigated.
