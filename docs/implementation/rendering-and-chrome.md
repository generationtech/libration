# Frame loop, rendering, and chrome

Part of the [implementation reference](../IMPLEMENTATION.md).

## Per-frame control flow

The whole frame is `renderAppFrame` in `src/app/appFrame.ts`. It reads and advances the `AppSession` and tells the React shell what changed through an `AppFrameListener`. `startCanvasSession` (`src/app/canvasSession.ts`) owns the canvas and backend and drives the frame with `runAnimationFrameLoop` (`src/app/renderLoop.ts`). The frame is additionally invoked on resize and whenever the backend reports that a deferred resource (such as a decoded image) became available.

The sequence is:

**1. Resolve the canonical instant.**
`advanceProductClock` (`src/app/productClock.ts`) takes `Date.now()` and returns the frame's one instant, `nowMs`: the wall clock, or the simulated instant while Demo is active. Pending transport actions `reset` and `resume` are applied before the simulated instant is computed, and a pending `pause` after it. When event playback ends an event, the clock moves to the next one in the same frame.

Everything downstream in the frame uses that instant. There is no second clock. `deltaMs` is derived from the previous frame's clock value and is clamped to be non-negative; it resets to zero when demo mode is toggled, so a mode change cannot inject a spurious jump.

**2. Compute the overlay-readability frame.**
The shell resolves the effective base-map presentation for the current base map (`resolveEffectiveBaseMapPresentation` against the catalog entry) and the catalog's `capabilities` hint, then calls `computeOverlayReadabilityFrameFromTimeMs` with the instant, the emissive night-lights policy, those substrate inputs, and the scene's readability presentation. This produces **one** `OverlayReadabilityFrame` per frame that all participating layers share instead of each recomputing solar samples.

**3. Attach the dynamic-data view.**
`lifecycleHost.attachForProductInstant(nowMs)` produces a read-only attachment: resolve-by-source-id and prepared-view accessors bound to the product instant. It performs store reads only. It never fetches.

**4. Build `TimeContext`.**
`createTimeContext(nowMs, deltaMs, simulated, { overlayReadabilityFrame, dynamicDataLifecycle })`. This object is the single carrier of per-frame product time and per-frame derived context into the layer system.

**5. Evaluate layers.**
`registry.update(time)` advances every registered layer, then `buildRenderableLayerStates(registry, time)` collects time-resolved layer states in composition order.

**6. Build chrome state.**
`buildDisplayChromeState({ time, viewport, frame, displayTime, geography, displayChromeLayout })` computes the complete screen-space chrome layout, including `chromeState.topBand.height`.

**7. Build scene input and render the scene.**
`buildSceneRenderInput({ frame, viewport, layers, scene, topChromeReservedHeightPx: chromeState.topBand.height })` — note that the reserved chrome height is an **input** to the scene viewport, not something the scene discovers afterwards. `backend.render(input)` then executes the scene.

**8. Render chrome over the same canvas.**
`renderDisplayChrome(ctx2d, chromeState, viewport)` draws directly on the same 2D context.

### Two-pass rendering over one canvas

There is one `<canvas>`. The frame paints it twice: the backend paints the scene into the region below the reserved top band, and chrome is then painted in screen space over the whole surface. This is the concrete expression of the chrome/scene separation.

The ordering constraint is not stylistic. Chrome must produce its height **before** the scene viewport is computed, because the scene's usable rectangle is `full viewport minus reserved top height` (`sceneLayerViewportRectPx` in `src/renderer/sceneViewportLayout.ts`). Reversing that order would make the map's vertical extent depend on content that has not been measured yet. See the chrome invariants in [`ARCHITECTURE.md`](../../ARCHITECTURE.md).

## Frame profiling

`FrameProfiler` (`src/core/frameProfiler.ts`) lives on the `AppSession`. `renderAppFrame` reports its steps to it, and the backend reports `plan <layer id>` and `draw <layer id>` for every visible scene layer. It records only while `PerformanceOverlay` is mounted; otherwise a step is a plain call. `P` toggles the overlay in any build, and `./dev perf [scenario...]` prints the same figures headless; `--play` plays Demo time instead of holding it still.

Read it with these limits in mind:

- It times the main thread. A GPU-backed canvas defers drawing, so time spent there shows as an interval longer than the work, not in a `draw` step.
- Headless Chromium draws in software. Its `plan` steps are representative; its `draw` steps and intervals are not.
- Scenarios hold product time still, so without `--play` they never show the illumination raster being rebuilt.

`./dev perf --check`, part of `./dev check`, fails when the median frame does more main-thread work than the frame budget allows. The limits and their reasons are in `tools/visual/perf.ts`; why the budget has this form is in [ADR 0040](../decisions/0040-frame-budget-on-main-thread-work.md). Run it with nothing else busy.
- Steps must not nest, or their time is counted twice.

## Rendering pipeline

```
Config + Time + Assets
  → Resolvers            (turn persisted config into effective values)
  → Semantic planning    (what the instrument means: markers, ticks, labels)
  → Layout               (where things go, in CSS pixels)
  → Realization adapters (how a semantic thing becomes drawable)
  → RenderPlan           (backend-neutral primitives)
  → Executor             (walks the plan)
  → Canvas backend       (issues Canvas 2D calls)
```

### RenderPlan

`RenderPlan` (`src/renderer/renderPlan/renderPlanTypes.ts`) is the hard boundary between product meaning and drawing. It is a flat list:

```ts
export interface RenderPlan {
  /** Drawn in array order (painter's algorithm). */
  items: RenderPlanItem[];
}
```

There are **nine** primitive kinds:

| Kind | Purpose |
|------|---------|
| `text` | Straight text with a resolved font descriptor |
| `curvedText` | Text along a path |
| `rect` | Filled or stroked rectangle |
| `line` | Straight segment |
| `path2d` | Descriptor-backed or backend-native path, or many closed shapes with the same number of corners in one `Float32Array` (`createPolygonsItem`; the arrows of the wind). Keep such an item short: a canvas fills many small paths much faster than one of thousands of shapes |
| `linearGradientRect` | Linear gradient fill in a rect |
| `radialGradientFill` | Radial gradient fill |
| `rasterPatch` | Direct RGBA pixel data (used by planetary illumination); uploaded once per `rgba` object, which must not be written to after it is emitted. Optional `alpha` replaces the layer's opacity, and `blend: "screen"` adds light to what is under it |
| `imageBlit` | A decoded image drawn into a destination rect, optionally with a CSS filter string |

Draw order is **array order**. There is no z-sorting inside the executor and no compositor. Anything that needs to be beneath something else must be emitted earlier. Layer ordering is resolved upstream by the scene composition planner, which is why the executor can be this simple.

Plan builders live in `src/renderer/renderPlan/`, one per product concern (`sceneBaseRasterMapPlan`, `sceneCityPinsPlan`, `sceneSolarShadingIlluminationPlan`, `topBandTickRailPlan`, `timezoneLetterRowPlan`, and so on).

### The Canvas backend

`CanvasRenderBackend` (`src/renderer/canvasRenderBackend.ts`) executes plans through `canvasRenderPlanExecutor` and a set of narrow bridges in `src/renderer/canvas/`:

- `canvasTextFontBridge` — resolves a font descriptor to a Canvas font string.
- `canvasPaintBridge` — fills and strokes.
- `canvasPathBridge` — path construction.
- `bundledFontFaceLoader` / `bundledFontCanvasFamily` — registration of the selectable display fonts. Three ids (`computer`, `flip-clock`, `kremlin`) have an open font standing in; `swapFontFace` puts the user's own copy of the original in its place, or takes it out.
- `productTextFontFace` — registration of Jost, the variable face used for all other text on the canvas. Font files and their licences are in `src/assets/fonts/product/`.
- `canvasGammaRasterCache` — an offscreen cache keyed by image URL, natural pixel dimensions, and effective gamma, so a gamma-corrected base map is recomputed only when one of those changes. It keeps up to 74 million pixels (about 290 MB) and drops the least recently drawn beyond that: enough for a whole map and all its [detail tiles](maps.md#detail-tiles).
- `canvasScaledRasterCache` — a copy of a large raster at the device size it is drawn at, made once the same size has been asked for several times in a row. Drawing a 5400-pixel map every frame costs several milliseconds; drawing the copy does not. While the camera zooms, the original is drawn.
- `keptPictures` — pictures of [kept plans](#kept-plans).

<a id="kept-plans"></a>**Kept plans.** A plan with `isKept` promises that the same object comes again while nothing in it changes. The backend draws it once into a canvas of its own and then only copies that, which halves the real frame time with some thousand aircraft in view. Copying makes the browser finish painting the map below first, so in close-ups of a large map `./dev perf` counts about 40 ms of that painting as work of the layer, while the interval between frames stays that of the plain map. Compare intervals there, not work.

The backend is mechanical. It decodes images, registers fonts, manages surfaces and caches, and issues draw calls. It does not read `SceneConfig`, does not know which base-map family is active, does not implement month-aware resolution, and does not interpret illumination modes. Its one upstream-facing signal is resource failure reporting — it can report that an image URL failed to load (`addEquirectBaseMapImageLoadFailure`), but the decision about what to do instead belongs upstream.

`LoggingRenderBackend` (`src/renderer/loggingRenderBackend.ts`) implements the same interface and records plans instead of drawing, which is what makes plan-level testing possible without a canvas.

## Chrome coordinate model

**This section describes the single most misleading part of the codebase. Read it before touching `src/renderer/displayChrome.ts` (roughly 1,900 lines).**

The top band has two styles, chosen by `chrome.layout.topBandStyle` (ADR 0048): **slim**, the default, and **full**. Both use the two coordinate models below; they differ in what is drawn and how much height it takes.

The top band renders several horizontal rows that look like they belong to one ruler. They do not. Two different coordinate models are interleaved, deliberately.

### Model A — fixed structural longitude columns

The 24 structural columns are pure geography. Column `h` spans longitude `-180 + 15h` to `-180 + 15(h+1)`, converted to x by `mapXFromLongitudeDeg`. They never move. They are the same grid the equirectangular map uses, which is why the NATO structural-zone letter row lines up with the map beneath it.

Helpers live in `src/renderer/structuralLongitudeGrid.ts` (`LON_PER_UTC_STRUCTURAL_HOUR = 360 / 24`, column index from longitude, column-center longitude). `UtcTopScaleHourSegment` carries this geometry.

The label on a structural column is a **meridian-offset grid hour** (UTC day plus `lon/15`, wrapped). It is a structural overlay label. It is not the reference civil clock.

### Model B — the phased civil hour-marker tape

The circular hour markers and the tick rail are **not** on the structural grid. They slide continuously with civil time. Their x comes from `topBandHourMarkerCenterX(...)`, which is a function of:

- the civil fractional hour-of-day in the reference IANA zone (`referenceFractionalHourOfDay`, derived via `deriveCivilProjection`), and
- an anchor fraction from `resolveTapeAnchorFraction(readPoint, width)`, which registers the tape against the resolved **read-point meridian**.

`TopBandLongitudeAnchor` holds the resolved reference meridian and its exact x on the strip. That x uses the same `mapXFromLongitudeDeg` as map pins, so the read-point indicator sits at the same place a pin at that longitude would. A selected reference city contributes **longitude for spatial registration only**; the civil time itself comes from the IANA zone.

Hour labels have a minimum readable size, so on a narrow screen the plan labels every second, third, sixth, or twelfth hour instead of all 24 (`topBandHourLabelThinning.ts`). Midnight and noon are always labelled, and the ticks always show every hour. In UTC mode the hours either side of the current one are dropped instead.

Tick geometry uses the same phased formula with fractional hour arguments. The intra-hour cadence is three majors per hour (at 1/4, 1/2, 3/4) and two minors per quarter (at 1/3 and 2/3 along each quarter), giving eight minors per hour.

### Why they must not be unified

Structural longitude sectors and civil timezone membership are **intentionally decoupled**. Civil offsets are not multiples of 15°, political zones do not follow meridians, and the product's thesis is that longitude — not political zoning — is the structural basis of the display. Snapping the phased tape onto the structural columns would destroy the civil reading; anchoring the structural row to civil time would destroy the map registration.

The source says so explicitly in the doc comment on `UtcTopScaleCircleMarker`:

> `centerX` is **not** tied to `UtcTopScaleHourSegment.centerX`; it follows the time-phased band anchored in longitude.

If you find yourself writing a helper that returns "the x for hour h", stop and decide which model you are in.

### Seam wrapping

Because the phased tape moves continuously and the strip is periodic with period `widthPx`, markers near the edges must be drawn more than once. `topBandWrapOffsetsForCenteredExtent(centerX, halfExtent, widthPx)` returns the integer offsets `k` such that `centerX + k·widthPx` is visible. Any new top-band content wide enough to straddle the seam needs the same treatment, or it will visibly pop at the antimeridian.

### Vertical layout: the slim band

The slim band is the full band's hour row alone, from the same solver and with the same markers, colors, and fonts. The tick and letter rows get no height. `drawSlimTopBandAdditions` in `displayChrome.ts` then draws over it, using `renderPlan/slimTopBandPlan.ts`:

- **Ticks**, only in the gaps. `hourMarkerSpans` measures what the hour row plan drew, and any tick that would touch it is left out, so larger markers hide more ticks. An hour with no marker gets a tick. Ticks are centered on the drawn digits. Quarter and five-minute ticks are left out where they would run together.
- **The present-time tick**, over the whole row and in front of the hours.
- **The zone letters**, over the top of the map. They reserve no height. Their depth is `letterDepthPx`, which `--map-top` includes so that panels start below them.

Boxes around large hours are taller than the row. `keepBoxesInsideRow` trims them, because there is no tick row below to cover the excess.

With the hours hidden, the band is the full band's tick row instead. The height comes from the hour marker size and padding. Settings for the tick row's background and the letter cells apply to the full band only.

### Vertical layout: the full band

The full band stacks three rows, top to bottom: the circle band (dual-hour stack, disks, annotations), the tick rail, and the timezone letter row. Their heights sum to the band height (`UtcTopScaleRowMetrics`, `TopBandLayout`).

The circle band height is computed by a **fixed-point solve**, `solveCanonicalHourMarkerDiskBandHeightPx`. Intrinsic content height (text ink metrics or glyph head geometry) determines the marker radius, which in turn affects the measured intrinsic height, so the solver iterates to convergence. Two properties are load-bearing and are called out in the source:

1. The seed intrinsic height must **not** be the disk-strip height from the circle stack, or the fixed point becomes self-referential.
2. The loop must converge on **intrinsic** content height only. Terminating on row height would let padding change the iteration count and return different intrinsics near ~1px thresholds — a bug that previously existed.

Marker scale is driven only by the converged intrinsic height. Row height is intrinsic plus resolved padding, and "Auto" padding is proportional to intrinsic height so the row tracks content when size or font changes.

### Display modes are formatting only

`TopBandTimeMode` (local 12-hour, local 24-hour, UTC-style) affects numerals and the crown annotation (`noon` / `midnight` wording in 12-hour mode, numeric `00` / `12` in 24-hour civil mode, nothing in UTC-style mode). It does **not** affect geometry. `referenceFractionalHourOfDay` is documented as unaffected by display mode, and tape positions come from `deriveCivilProjection` regardless of mode. This is the chrome-level expression of the time invariant in [`ARCHITECTURE.md`](../../ARCHITECTURE.md).
