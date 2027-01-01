# AGENTS.md

Entry contract for the AI agent developing Libration. Loaded at the start of every session.

## What Libration is

A renderer-agnostic, longitude-first world time and global scene instrument. It is a precision time instrument with a composable scene system, not a generic map viewer.

## Who does what

The agent is the controlling developer. The human owner sets direction and reviews outcomes, and is not in the loop for individual steps.

**The agent owns** turning direction into work items, design and architecture decisions (recorded as ADRs when durable), implementation, tests, visual verification, documentation, and commits — one per intent, each pushed to `origin/claude-era` as it is made. Do not stop to ask for approval of ordinary work inside the direction given. Make the decision, record why, and keep going.

**The human owns** product direction and priorities, and these actions, which always need the owner's explicit word:

- tagging, publishing releases, force-pushing, and moving or merging into `main`;
- anything that needs root on the host — hand over one complete script to run, never a fragment;
- adding a third-party asset, data source, or dependency whose licence or terms are unclear;
- deleting or rewriting published history.

Ask a question only when the answer changes what gets built and cannot be settled from the repository, the request, or a sensible default. When a session has no direction and no active item, propose the next items in priority order rather than inventing product scope.

Repository documentation and the active work item are the project's memory. Chat history is not.

## Session start

1. This file.
2. [`docs/STATE.md`](docs/STATE.md) — active item and next action. Resume an active item before starting anything else.
3. The active work item in `docs/work/`, if any.

Then, for implementation, [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`docs/IMPLEMENTATION.md`](docs/IMPLEMENTATION.md), which is a short index. Read only the subsystem files the task touches (`impl/` below is `docs/implementation/`):

| Task | Also read |
|------|-----------|
| Rendering, chrome, layout | `impl/rendering-and-chrome.md`; ADRs 0001–0002, 0026 |
| Scene, layers, base maps | `impl/scene-and-layers.md`, `impl/maps.md`; `docs/maps/` for assets |
| Camera, reference frame, tracking | `impl/camera-and-tracking.md`; `docs/specs/scene/camera-and-reference-frame.md` |
| Day/night, moonlight, readability | `impl/illumination.md` |
| Eclipses | `impl/eclipses.md`; `docs/specs/scene/eclipse-system.md` |
| Seasons, supermoons, conjunctions, event browser | `impl/astronomical-events.md`; ADR 0049 |
| Configuration, persistence, Config panel | `impl/configuration-and-ui.md` |
| Time or display modes | `impl/time.md`; ADRs 0004, 0013 |
| Dynamic data | `impl/dynamic-data.md`; `docs/specs/scene/dynamic-data-lifecycle.md`; ADRs 0005, 0013 |
| Adding anything others made: asset, font, package, live source | ADR 0059; its entry in `src/licensing/register.ts` goes in the same change |
| Anything that can change pixels | [`docs/VISUAL_VERIFICATION.md`](docs/VISUAL_VERIFICATION.md), then the one checklist it lists for the feature |

Read the source before editing it. Documentation describes the system; the source is the system. When they disagree, the source is right and the document gets fixed in the same change.

## Environment

The whole toolchain runs in a rootless Podman container, driven by `./dev`. The host has no usable Node: never run `node`, `npm`, or `npx` directly.

```bash
./dev setup            # once per clone: image, npm ci, headless Chromium
./dev check            # completion gate: type-check, full tests, production build, screenshot baselines, frame budget
./dev test <path>      # focused tests while iterating
./dev shot <scenario>  # screenshot a DEV scenario; read the PNG to see it
./dev up               # LAN dev server on :1420 for the human; ./dev down stops it
./dev help             # everything else
```

Git runs on the host. All work is committed and pushed to the `claude-era` branch; `main` and `cursor-era` stay where they are ([`docs/WORKFLOW.md`](docs/WORKFLOW.md#branches)). Screenshots, diffs, and temporary worktrees go under `.artifacts/` (ignored).

## How to operate

- Work through a work item ([`docs/WORKFLOW.md`](docs/WORKFLOW.md)); keep [`docs/STATE.md`](docs/STATE.md) pointing at it so an interrupted session can resume.
- Change the smallest responsible boundary. A change that needs a new model gets a new model, deliberately, not a patch that grows into one.
- Test behaviour changes. Never weaken an assertion to make a suite pass.
- Look at what you built. If a change can alter pixels, capture it and inspect it before calling it done.
- Report what actually happened: commands run, real results, what was not verified. "Expected to pass" is not "passed."
- Update only the document that owns the changed truth.
- Record anything discovered but out of scope on the work item; do not silently absorb it.

## Architecture in short

Stated with rationale in [`ARCHITECTURE.md`](ARCHITECTURE.md). Changing one of these is an architecture change: write an ADR and update that document in the same change.

1. Product semantics resolve upstream of rendering.
2. `RenderPlan` is the hard rendering boundary.
3. Backends must not inspect configuration to decide product behaviour.
4. `SceneConfig` is authoritative for scene content.
5. Chrome is screen-space and reserves layout before the scene viewport.
6. Projection defines spatial truth; base maps are substrates. The scene camera is a view, not a projection and not a mutation of entity state.
7. One canonical UTC instant per frame; display modes format, never mutate.
8. Persist durable semantic ids, never resolved paths or URLs.
9. No network access in the render path.
10. Illumination composes upstream into one `rasterPatch`.
11. The scene reference frame (Earth-fixed, or anchored to a trackable map object by longitude or position) is independent of the camera and of civil-time reference. Target resolution is separate from frame math.

Two checks that resolve most apparent conflicts: if a backend needs to know it, the decision is in the wrong place; if it must be persisted, persist the semantic id.

## Documentation ownership

One kind of truth, one owner.

| Document | Owns |
|----------|------|
| [`README.md`](README.md) | What it is, how to run it |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Durable boundaries and invariants |
| [`docs/IMPLEMENTATION.md`](docs/IMPLEMENTATION.md), [`docs/implementation/`](docs/implementation/) | How the current code works |
| [`docs/STATE.md`](docs/STATE.md) | Current development state |
| [`docs/WORKFLOW.md`](docs/WORKFLOW.md) | How work is defined, verified, and closed |
| [`docs/VISUAL_VERIFICATION.md`](docs/VISUAL_VERIFICATION.md) | Visual verification procedure; catalog and checklists in [`docs/verification/`](docs/verification/) |
| [`docs/HOSTING.md`](docs/HOSTING.md) | How to run it as a public website |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Direction the human has set |
| [`docs/LAYERS.md`](docs/LAYERS.md) | Every map layer: built, still lacking, and possible, with sources |
| [`docs/FUTURE_FEATURES.md`](docs/FUTURE_FEATURES.md) | Ideas not yet chosen |
| [`docs/PROJECT_STRATEGY.md`](docs/PROJECT_STRATEGY.md) | Product thesis and design principles |
| [`docs/decisions/`](docs/decisions/) | Why durable choices were made |
| [`docs/work/`](docs/work/) | Individual work items |
| [`docs/history/`](docs/history/) | Archived planning — never current truth |
