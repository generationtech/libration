# Visual verification

This document owns how visual changes are verified against the running Libration application, and indexes the scenario catalog and feature checklists used to do it.

Verification is done by the agent, unattended: the application is rendered in headless Chromium inside the development container, captured to PNG, and the PNG is looked at. Nobody sends screenshots to anybody.

Inspection is a judgement about what the image shows. Pixel comparison is used to find *where* something changed; it does not decide whether the change is right.

## When visual verification is required

When a work item can alter rendered output, including changes to:

- rendering, `RenderPlan`, or backends
- scene layers, maps/substrates, illumination
- overlays, labels, chrome, layout
- typography, colors, opacity, compositing
- configuration controls whose visible behaviour changes
- visual assets, CSS, or UI presentation

If it is uncertain whether a change can affect rendering, verify. A work item that requires visual verification is not complete without it.

## The harness

`./dev shot` starts a private Vite dev server and headless Chromium in one container, opens the application at a fixed viewport, waits until the frame has been unchanged for 1.5 seconds, and writes PNGs under `.artifacts/visual/` (git-ignored). Read a PNG to see it.

```bash
./dev shot baseline                      # one scenario -> .artifacts/visual/shots/baseline.png
./dev shot solar-eclipse-2017 --param eclipseStation=ge
./dev shot --all --out .artifacts/visual/after
./dev shot                               # ordinary startup, no scenario ("plain")
./dev shot --list                        # scenario ids
./dev shot --help                        # every option
```

Facts worth knowing:

- **Captures are repeatable.** Scenarios pause product time and disable live feeds, and the browser, fonts, and software renderer are pinned by the container. The same source produces byte-identical PNGs across runs; the 27 scenarios of the time were confirmed identical between two independent captures when the harness was installed (LIB-094). Any pixel difference between two captures of a scenario is therefore caused by a source change.
- **It runs with no network.** A capture cannot depend on a live feed. To verify live Clouds, earthquakes, or ISS, pass `--online` as the first argument (`./dev shot --online ...`).
- **It is independent of `./dev up`.** The harness uses its own server on a private port; the LAN dev server on 1420 can be running or not.
- **A full run takes about a minute** for all scenarios, about ten seconds for one. Each parallel job is its own browser, because pages in one browser wait on each other to paint.
- Each capture reports the DEV banner text, uncaught page errors, console errors, failed requests, and whether the frame settled. An unknown scenario or an uncaught page error fails the run.

### Interaction

`--do` applies steps in order before the final capture. Use it for anything a pointer or keyboard would do:

```bash
./dev shot milky-way \
  --do key:c --do shot:config-open --do key:Escape \
  --do 'select:[data-testid=tracking-target-select]=Moon' \
  --do 'wheel:@960,600,-400'
```

Verbs: `key`, `click`, `hover`, `wheel`, `drag`, `select`, `fill`, `check`, `uncheck`, `wait`, `shot` (intermediate capture), `eval` (print a page expression). Selectors are Playwright selectors (`text=Layers`, CSS, `data-testid`); `@x,y` is a CSS-pixel point. The canvas is `aria-hidden`: scene content is reachable only by coordinates, so read a capture first to find where to click.

When a check needs logic the verbs cannot express — loops, timing, reading state between steps — write a short script against `tools/visual/harness.ts` and run it with `./dev visual-run <script.ts>`. Do not start another container while one is loading its page: the browser drops its requests (`ERR_NETWORK_CHANGED`). Keep throwaway scripts under `.artifacts/`.

### Committed baselines

`tools/visual/baselines/` holds one 1920×1080 screenshot per scenario, as lossless WebP. `./dev check` renders every scenario and requires an exact pixel match, so an unintended visual change fails the gate.

```bash
./dev baselines check                    # what ./dev check runs
./dev baselines check terminator night   # only these
./dev baselines update terminator        # accept the current rendering
./dev baselines update --all             # accept all; also drops baselines without a scenario
```

The check fails when pixels differ, a scenario has no baseline, a baseline has no scenario, the banner names another scenario, the frame does not settle, or the page throws. For a pixel difference or a missing baseline it writes the new capture, and for a difference also a diff image, to `.artifacts/visual/baseline-check/`.

When it fails, look at the capture and the diff:

- **Not intended:** fix the change. Never update a baseline to make the gate pass.
- **Intended:** update exactly the scenarios that were meant to change, in the same commit as the change, and say on the work item which ones and why.

Each update adds about 1.3 MB per scenario to the repository for good, so update once, when the rendering is final.

A new scenario needs a baseline: `./dev baselines update <id>` after looking at it. The baselines were recorded on the development host. The container pins the browser and fonts, but a different CPU has not been tried; if every scenario differs slightly on another machine, suspect that before the source.

### Before/after comparison

The baselines answer whether anything moved in the default view of a scenario. To compare against another commit, at another viewport, or after interaction, capture both sides:

```bash
./dev shot --all --ref HEAD --out .artifacts/visual/before      # from a clean worktree of HEAD
./dev shot --all --out .artifacts/visual/after --compare .artifacts/visual/before
```

`--ref` captures any commit without disturbing the working tree. `--compare` reports, per scenario, identical or the count, fraction, largest channel delta, and bounding box of differing pixels, and writes a diff image (changed pixels in magenta) to `<out>-diff/`.

Use the comparison in both directions: scenarios that were meant to change should show a difference where expected and nowhere else; scenarios that were not meant to change should be identical. An unexpected difference is a finding until explained. Then look at the after-image itself — a diff says a pixel moved, not that the result is good.

## Canonical viewport

**1920 × 1080 CSS pixels** at device scale factor 1 is the canonical verification viewport and the harness default. `--viewport WxH` and `--dpr n` change it; use them when the work item is about layout at other sizes, not as a ritual device matrix.

The viewport is set before navigation, so the canvas initializes at that size.

### README and docs PNG capture

Use `--canvas --hide-overlays`: `--canvas` captures the render canvas element alone, and `--hide-overlays` hides the DEV banner and the toolbar (DOM overlays, not canvas content). The canvas fills the viewport, so a 1920×1080 viewport yields a 1920×1080 image.

## Scenario selection

A work item does not mechanically need every scenario.

- Use `baseline` as a general smoke scene.
- Use the scenario(s) relevant to the changed behaviour.
- For broadly cross-cutting visual changes, inspect multiple relevant scenarios.

Do not ritualistically run every scene when they cannot reveal anything relevant.

Scenario ids, UTC instants, options, and activation rules: [`verification/scenarios.md`](verification/scenarios.md). `./dev shot --list` prints the ids alone.

### Feature checklists

Read the one for the feature being changed; the others are not needed.

| Checklist | For changes to |
|-----------|----------------|
| [`scene-camera.md`](verification/scene-camera.md) | Zoom, pan, reference frame, tracking |
| [`eclipses.md`](verification/eclipses.md) | Solar and lunar eclipse presentation, eclipse shading, alignment beam |
| [`celestial-overlays.md`](verification/celestial-overlays.md) | Lunar locus, lunar horizon, planets, Milky Way |
| [`live-layers.md`](verification/live-layers.md) | Clouds, earthquakes, ISS, live provenance |
| [`playback-and-defaults.md`](verification/playback-and-defaults.md) | Event playback, default HUD and city pins |

## Inspection loop

Use the rendered application as feedback while implementing, not as a formality afterwards.

1. Before changing anything, capture the scenarios the work can affect from the committed state (`--ref HEAD`).
2. Implement. Capture the scenario under change and read the PNG. Check it against the acceptance criteria and the checklist below.
3. Confirm the banner in the report names the requested scenario and UTC instant.
4. Interact (`--do`) when the work item concerns controls, pointer behaviour, or anything that only appears after input.
5. If a defect is visible, fix it and capture again.
6. Before completing, run `./dev baselines check` and account for each difference. Update the baselines of the scenarios that were meant to change.
7. Record what was actually inspected (see evidence format).

After work that touches startup or persistence, also capture ordinary startup (`./dev shot` with no scenario) and confirm there is no scenario banner. The harness uses a fresh browser profile each time, so ordinary startup shows factory configuration; checking that a persisted configuration survives a reload needs a `visual-run` script that reloads within one context.

Ordinary startup follows the real clock, so its frame may not settle and its captures are not comparable between runs. Use scenarios for comparison.

## Visual acceptance checklist

Qualitative. Inspect as applicable:

### Intended result

- Is the feature or change actually visible?
- Does it visually match the work item’s acceptance criteria?

### Layout

- unexpected clipping
- overlap
- displacement
- incorrect reserved chrome space
- broken alignment

### Rendering

- seams
- discontinuities
- missing primitives
- unexpected blank regions
- compositing artifacts
- obvious incorrect ordering

### Readability

- labels/text remain legible
- overlays remain distinguishable
- contrast has not obviously degraded
- important scene information is not obscured

### Surrounding regressions

- adjacent UI/chrome remains coherent
- unaffected major scene components remain present
- no obvious new visual artifact was introduced

### Scenario correctness

- the expected scenario is actually active (banner id and UTC)
- the expected product UTC/configuration is represented
- the view is not persisted normal-mode state

## Evidence in the work-item completion record

Record actual observations, not “looks fine”:

```text
Visual:
- terminator, night (1920×1080): terminator geometry, twilight transition, seam
  continuity, chrome/scene layout. No clipping or seam discontinuity.
- Compared all scenarios against HEAD: terminator, night, twilight-presentation
  differ in the twilight band as intended; the other 24 identical.
```

Name the scenarios, what was inspected, and what was seen. If a comparison was run, say which scenarios differed and why that is expected. Captures stay in `.artifacts/`; only baselines are committed.

## Containment (for implementers)

- Detection is centralized in `src/dev/visualScenarios.ts` and applied once from `src/main.tsx` under `import.meta.env.DEV`.
- `src/App.tsx` reads the process-local session and seeds ordinary `resolveStartupWorkingV2` / demo-playback inputs.
- Layers, `RenderPlan`, and the Canvas backend must not inspect URL parameters or scenario ids.
- Scenario configuration is not durable user configuration.

See [`docs/implementation/platform-and-startup.md`](implementation/platform-and-startup.md#startup) for the startup branch.
