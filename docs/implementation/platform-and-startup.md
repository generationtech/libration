# Platform and startup

Part of the [implementation reference](../IMPLEMENTATION.md).

## Application and platform model

Libration is a **single-page browser application**. The stack is React 19, TypeScript, and Vite 7. Rendering is done with the Canvas 2D API onto one full-window canvas element. Persistence is browser `localStorage`.

```bash
./dev setup        # once per clone
./dev up           # Vite dev server on port 1420, all interfaces
./dev check        # tsc (src and tools), Vitest run mode, vite build, screenshot baselines
```

The dev server port is fixed at `1420` with `strictPort: true` in `vite.config.ts`, because a Tauri desktop shell expects a known port.

### Development environment

The toolchain runs in a rootless Podman container; the host needs Podman and nothing else. `./dev` at the repository root is the only entry point.

- **Image.** `tools/dev/Containerfile`: Node 24 pinned by digest, the OS libraries headless Chromium needs, and ImageMagick for `maps:prep` and the screenshot baselines. The image tag is a hash of the Containerfile, so editing it rebuilds on next use. Nothing from the repository is copied in.
- **Mounts.** The repository is bind-mounted at `/work` and a cache directory outside the repository (`~/.cache/libration-dev`: npm cache and the Chromium binary) at `/cache`. Containers run with `--userns=keep-id`, so files written from inside — `node_modules`, `dist`, captures — are owned by the invoking user.
- **One-off commands** (`check`, `test`, `tsc`, `build`, `npm`, `run`, `shell`) each run in a fresh container that is removed on exit.
- **Servers.** `./dev up` runs the Vite dev server detached as container `libration-dev`, published on `0.0.0.0:1420` with the host name added to Vite's allowed hosts so it can be opened by name from another machine. `./dev preview` builds and serves the production bundle the same way on port 4173.
- **Visual harness.** `./dev shot`, `./dev baselines`, `./dev perf`, and `./dev visual-run` run `tools/visual/` with no container network: a private Vite server on a free loopback port plus headless Chromium (Playwright). It does not use port 1420 and does not share a dependency cache with the interactive server. `./dev check` uses it to compare every scenario with the lossless WebP baselines in `tools/visual/baselines/`; ImageMagick encodes and decodes them. It then runs `./dev perf --check`. Procedure: [`docs/VISUAL_VERIFICATION.md`](../VISUAL_VERIFICATION.md).

`playwright` is a development dependency used only by `tools/visual/`. Nothing under `src/` imports it, and the production bundle does not contain it.

The plain npm scripts in `package.json` still work on a host with a suitable Node (20.19+ or 22.12+).

### The relay

`tools/relay/` asks the providers of flight data on the page's behalf ([ADR 0056](../decisions/0056-a-relay-on-the-users-computer.md), [ADR 0058](../decisions/0058-the-public-server-keeps-nothing.md)). `relayMiddleware.ts` puts it under `/relay/` in both Vite servers and in [the public server](#the-public-server); `relay.ts` decides what is asked and has no dependency on Vite; `adsbLol.ts` is the adapter for adsb.lol; `openSky.ts` is the one for OpenSky, which signs in with the user's API client, keeps the pass it gets in memory, and answers `/relay/aircraft` with every aircraft in the air as short rows ([ADR 0060](../decisions/0060-all-aircraft-with-the-users-own-account.md)); `visitorKeys.ts` reads a user's key from the cookie it came in and writes that cookie when the key is saved; no key is stored. Given a `site`, the relay is for the public: it answers only that origin and limits each visitor (`visitorLimit.ts`). Without one it serves a household and limits nobody.

The format is `src/relay/relayApi.ts`, and `src/relay/relayClient.ts` is the only thing in `src/` that speaks it. An answer that is not the relay's, as from a server of plain files, becomes the problem `noRelay`.

### The public server

`tools/server/` serves `dist/` and the relay with Node alone. `./dev npm run build:server` bundles it to `dist-server/server.mjs`, `deploy/Containerfile` puts both into an image, and `./dev site` builds that image and runs it on port 8080 of this computer.

- `settings.ts` reads the environment; `visitorOf.ts` tells visitors apart.
- `siteFiles.ts` lists the files once at the start and compresses text and fonts then. A path not in the list is not found, whatever is on the disk. Files under `/assets/` have a hash in their names and are cached for good.
- `securityHeaders.ts` holds the content security policy. **A live source on a new host must be added to `LIVE_DATA_ORIGINS`**, or it works everywhere but in public; `server.test.ts` compares the list with `src/lifecycle/`.

How to run it in public: [`docs/HOSTING.md`](../HOSTING.md).

### The Tauri shell

The repository contains a configured Tauri 2 shell in `src-tauri/` (Cargo manifest, `tauri.conf.json`, capabilities, icons, build script), and `@tauri-apps/api` plus `@tauri-apps/plugin-opener` are declared as dependencies.

**No file under `src/` imports anything from `@tauri-apps`.** The application does not call Tauri APIs, does not use a Tauri-provided filesystem or HTTP path, and stores its state in browser `localStorage`. Network acquisition uses `fetch`, for flights through [the relay](#the-relay).

The accurate statement is therefore: the shell exists and is configured for desktop packaging, but it is **not load-bearing** in the current application architecture. The application behaves identically whether loaded through Vite in a browser or through the Tauri webview. Whether the shell should become load-bearing — for filesystem-backed caching, native menus, or packaged distribution — is an open product question, not a settled one. See [ADR 0006](../decisions/0006-browser-first-spa-with-non-load-bearing-tauri-shell.md).

The npm package name is `libration`. `index.html` and `tauri.conf.json` (`productName` and window `title`) identify the application as Libration. The Tauri Rust crate name (`tauri-app`) and bundle identifier (`com.user.tauri-app`) remain scaffold leftovers; they are not architectural signals.

### Offline behaviour

The application is usable with no network. All base-map rasters, and the emissive night-lights raster are bundled and served from `public/`; the typefaces are bundled from `src/assets/fonts/`. Clouds, earthquakes, and ISS hide when their live sources are unavailable; they never present fixture data as live. DEV `?scenario=clouds` may paint a labeled fixture. Nothing in the render path requires the network.

## Licences in the build

`tools/licensing/noticesPlugin.ts` runs in every build. It looks at which packages the bundle really holds, stops the build when one has a licence off the allowed list or no licence text, and writes `THIRD_PARTY_NOTICES.txt` and `LICENSE.txt` beside `index.html`. The development server answers for both too. `register.test.ts` compares the register with the files, the fonts' own names and licences, and the live hosts in the code. `VITE_SOURCE_URL` at build time says where the source code of a changed version is.

## Startup

`index.html` loads `src/main.tsx`, which mounts `<App />` into `#root`.

`src/App.tsx` is the application shell: React state, the configuration commit path, and the page around the canvas. The authoritative runtime state lives outside React, in one `AppSession` (`createAppSession`, `src/app/appFrame.ts`) built on first render:

| Member | Holds |
|--------|-------|
| `workingV2Ref` | The normalized `LibrationConfigV2` document — the authoritative persisted configuration. |
| `derivedAppConfigRef` | The runtime `AppConfig` derived from it via `v2ToAppConfig`. |
| `registryRef` | The `LayerRegistry` built from the derived config. |
| `lifecycleHostRef` | The process-local dynamic data lifecycle host. |
| `clock` | The `ProductClock` (`src/app/productClock.ts`): the latest product instant, Demo playback and its pending transport request, and event playback. |
| `view` | The `MapView` (`src/app/mapView.ts`): camera, cover policy, tracking selection, reference frame, and pointer position. |

Configuration is seeded by `resolveStartupWorkingV2(storage, buildFallback)` in `src/config/v2/workingV2Persistence.ts`:

1. If no `Storage` is available, normalize and use the fallback document.
2. Otherwise attempt `loadPersistedWorkingV2(storage)`, which reads, parses, and **validates** the persisted document.
3. If loading yields nothing (absent, unparseable, or invalid), normalize and use the fallback.

Normalization is unconditional on both paths, so the working document is always in canonical form before anything else reads it.

### Development-only visual scenarios

In the Vite development server only (`import.meta.env.DEV`), `src/main.tsx` may apply `?scenario=<id>` **before** mounting `<App />`. Detection is centralized in `src/dev/visualScenarios.ts`. The registry builds a normalized `LibrationConfigV2` from `defaultLibrationConfigV2()` plus named overrides, with demo time enabled at a documented UTC instant and live dynamic feeds forced off. `iss-presentation` is the exception that turns `orbitalTracks` back on and installs a process-local prepared ISS view (recorded TLE, in-process SGP4, no network) so Space objects presentation controls can be inspected. Production ISS provenance is unchanged: the hatch never runs outside that DEV scenario, and fixture-as-live remains suppressed. `earthquake-presentation` turns Earthquakes on and installs a process-local recorded USGS-shaped point view (fixture origin, never labeled live) so Layers → Earthquakes filters and hover labels can be inspected without USGS. `clouds` turns Clouds on and installs a process-local IR-derived PNG (fixture origin, status **Clouds (DEV fixture)**) so Layers → Weather can be inspected without GIBS. `planetary-objects` turns the Planets master on with all eight bodies plus Pluto enabled at a frozen UTC so Space objects planetary glyphs, tracks, and loci can be inspected; it uses the bundled offline ephemeris, not a live feed. `milky-way` turns the Milky Way master on at a frozen UTC so the Galactic-plane zenith ribbon, approximate band, ribs, Galactic center, and Galactic-center altitude contours can be inspected; it uses offline IAU Galactic geometry, not a star field or live catalog.

`src/App.tsx` (the shell, not the renderer) then:

1. Passes `null` storage into `resolveStartupWorkingV2` so persisted user configuration cannot contaminate the fixture.
2. Passes the scenario's Demo time to `createAppSession` as `pausedDemo`, so the product instant is the scenario UTC and stays frozen across reloads.
3. Shows a small HTML banner with the scenario id and UTC (or a visible unknown-id error). Banner CSS is imported from the same DEV-only module. The Canvas backend, layers, and `RenderPlan` do not see the query string.

While a scenario is applied, `persistWorkingV2` is a no-op (`setWorkingV2PersistenceSuppressed`), so fixture edits do not overwrite `libration.workingConfigV2.v1`. Unknown ids do not suppress persistence and do not substitute another scenario.

A DEV scenario may also install a process-local extra overlay builder (`setVisualScenarioExtraOverlayBuilder` in `src/dev/visualScenarioRuntime.ts`). The shell appends an upstream-resolved `resolvedRenderPlan` vector layer (drawn below the sublunar marker) when a builder is present. Production never installs a builder. `lunar-locus` enables the production Lunar locus scene row rather than that extra-overlay path. `moon-libration` uses the production Moon glyph (no extra overlay). `twilight-presentation` freezes full-world solar shading at a documented Knoxville UTC (`twilightCase=a|b|c`); optional DEV `nightVeilCurve=` selects a diagnostic night-veil transfer without persisting it.

Production builds never import the registry (the dynamic import sits inside the DEV branch) and ignore `?scenario=`. Procedure: [`docs/VISUAL_VERIFICATION.md`](../VISUAL_VERIFICATION.md).

The layer registry is then built by `createLayerRegistryFromConfig` (`src/app/bootstrap.ts`), which resolves the config into a layer plan (`planSceneLayers`: the base map, then one spec per enabled overlay in composition order) and builds one layer per spec. Layers do not decide their own stacking; composition order, opacity, and `zIndex` come from the scene plan.

Two startup effects then run:

- `syncLifecycleConsumers()` — arms dynamic-data acquisition for whatever the persisted configuration already had enabled, so a saved session resumes without requiring the user to toggle anything. The same helper runs after every `updateConfig` commit. If the lifecycle host has been `dispose()`d (the canvas effect cleans it up; React StrictMode remounts that effect in development), `reviveDisposedDynamicLifecycleHost` replaces it before re-arming. `ensure*` on a disposed host is a no-op.
- The canvas effect, which calls `startCanvasSession` (`src/app/canvasSession.ts`). That constructs the backend, attaches pointer input, waits for `backend.initialize(viewport)`, and only then starts the animation-frame loop. On setup it also calls `syncLifecycleConsumers()` so a StrictMode remount re-arms from current config.
