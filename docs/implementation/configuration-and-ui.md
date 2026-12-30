# Configuration, persistence, and the configuration panel

Part of the [implementation reference](../IMPLEMENTATION.md).

## Configuration and persistence

### The two documents

`LibrationConfigV2` (`src/config/v2/librationConfig.ts`) is the authoritative persisted application configuration. `SceneConfig` (`src/config/v2/sceneConfig.ts`) is the scene portion of it and is authoritative for scene content: `projectionId`, `viewMode`, `orderingMode`, `baseMap`, ordered `layers[]`, `illumination`, and `overlayReadability`.

`AppConfig` (`src/config/appConfig.ts`) is a **derived runtime view**, produced by `v2ToAppConfig`. It is not persisted and is not a second source of truth.

### Storage keys

| Key | Contents |
|-----|----------|
| `libration.workingConfigV2.v1` | The working `LibrationConfigV2` document |
| `libration.userPresets.v1` | Saved user presets |

### Commit lifecycle

All mutation goes through `commitWorkingV2Update` in `src/app/workingV2Commit.ts`:

1. Clone-and-normalize the current document.
2. Run the caller's `updater(draft)`.
3. **Normalize again.**
4. Apply the committed result.

Normalizing on both sides of the updater means a caller cannot leave the document in a non-canonical state, and normalization is idempotent by construction. `replaceWorkingV2FromSnapshot` takes the same path for preset loads.

Applying a commit does four things: swap the working document, re-derive `AppConfig`, conditionally rebuild the layer registry, and persist to `localStorage`. Persistence is skipped when a DEV visual scenario is active (see §2).

### Registry rebuild predicates

The registry is rebuilt when any of the following changed:

- `sceneRuntimeAffectingEqual(prev.scene, next.scene)` is false — the authoritative trigger. It compares projection, view mode, ordering mode, base-map identity/visibility/opacity/variant/presentation, illumination modes and emissive presentation, overlay-readability presentation and per-layer entries, and every runtime-affecting field of each layer instance. For `dynamicTracks` rows that includes `source.parameters` (ISS presentation: track toggles, horizons, colors, thickness, glyph, label). Those values are captured when `createDynamicTracksOverlayLayer` is constructed; omitting them from the predicate leaves a stale overlay that only refreshes when something else rebuilds the registry (LIB-039). Horizon changes also locally re-propagate the ISS track from the already-acquired TLE (LIB-041) without a network fetch. For derived `planetaryObjects` rows the same predicate deep-compares `source.parameters` (body enable/color/locus, glyph, tracks, loci) because `createPlanetaryObjectsLayer` captures presentation at construction. Color/glyph-only edits therefore rebuild the layer; locus and ground-track geometry stay in module-level caches keyed by authority, body, window, and time bucket, so a paint change does not recompute years of ephemerides. Derived `milkyWay` rows likewise deep-compare presentation parameters; celestial EQD samples stay in a date/band-width cache and Earth rotation is a GAST shift.
- Legacy `LayerEnableFlags` differ.
- The visible city id set or the custom pin list differ.
- Pin presentation, the default product font, or the top-band mode changed **and** the city-pins layer is registered in either the old or new config — because that layer captures those values at construction time.
- The top-band reference-city anchor (`displayTime.topBandAnchor`) changed **and** the Moon (`sublunarMarker`) layer is registered — because that layer captures the resolved observer location at construction. Anchor-only chrome edits do not rebuild when the Moon layer is off.

That last group is worth understanding: several layers read configuration **once, at construction**. Changing such a value therefore requires a rebuild rather than an update. If you add a layer that captures config in its constructor, you must extend these predicates or the layer will silently keep stale values.

### Normalization

`normalizeLibrationConfig` backfills defaults, clamps unsupported values, canonicalizes durable ids against their catalogs, drops identity-valued optional entries, and preserves user intent where it is representable. `assertIsNormalizedLibrationConfig` is used in tests to prove a document is canonical.

Missing keys take the **current factory defaults**. Explicit persisted values are kept. Factory presentation defaults after [LIB-035](../work/LIB-035-dynamic-live-time-integrity-and-iss-position.md): bottom HUD `chrome.layout.bottomTimeShowSeconds` is `false`; pin `labelMode` is `city` (name without time); pin `pinDateTimeDisplayMode` is `time` (no seconds when the time line is enabled). An old document that omitted those keys therefore normalizes to the new quieter defaults; a document that stored `true` / `cityAndTime` / `timeWithSeconds` keeps them. Named code presets clone `DEFAULT_APP_CONFIG` and inherit the same factory values; none pin HUD seconds or pin time as an intentional override.

Config stores **durable semantic ids** — base-map family ids, emissive asset ids, dynamic `sourceId`s — never resolved file paths, month-specific rasters, or feed URLs.

### The transitional legacy-flag surface

`AppConfig.layers` is a flat `LayerEnableFlags` record with one boolean per layer id. It is kept in sync with the authoritative scene, and it is still consulted in the rebuild predicates and by some construction paths.

This is a transitional compatibility surface, documented as such in the source: *"Scene is authoritative for runtime composition and overlay construction. Legacy `layers` flags remain as transitional compatibility, but scene deltas are the primary trigger surface for registry rebuilds."*

Treat the flags as derived. Do not add new product behaviour that depends on them, and do not remove them opportunistically — several predicates and tests currently read them. Collapsing this surface is a real piece of work, not a cleanup.

### Not dead code

`ALLOW_PHASE3_MUTATIONS` in `src/components/config/phase3Flags.ts` is a `const true`. It gates the config-mutation path and the user-presets panel in `App.tsx`. It reads like a leftover feature flag but it is currently load-bearing in the sense that removing it means editing live call sites; it is not an inert constant with no references.

## UI and configuration panel

The scene fills the window. The configuration UI is an overlay panel.

**Opening and closing:** press `C` to toggle, `Escape` to close, or use the launcher button. The `C` handler ignores repeats, ignores modified keypresses (`Ctrl` / `Meta` / `Alt`), and ignores the key entirely when focus is in a text-entry element, so typing a lowercase "c" into a field does not close the panel.

**Tabs** are declared once in `src/components/config/configTabs.ts`:

| Tab | Owns |
|-----|------|
| Layers | Scene stack toggles (Layer masters topic, default): lunar ground track, lunar locus, Solar eclipses, Lunar eclipses, and the other overlay masters. Internal **Layers topic** selector (UI-only, not persisted; inactive topics unmount; compact selector uses shared `.config-topic-nav` `position: sticky` inside the existing `.config-tab-panel` scroller, not the viewport; changing topic resets that panel’s `scrollTop` and does not call `updateConfig`): Map (family, preview, attribution, presentation); Illumination (moonlight, night lights; cloud participation is hidden and non-operative for Clouds v3); Eclipse System (event information / labels; solar and lunar forecast horizons and type filters; lunar eclipse visibility footprint; Moon Earth-shadow; alignment; reference-city details/chrome; independent appearance including lunar footprint color/thickness; active solar eclipse shading enable and Subtle/Normal/Dramatic intensity — presentation only, no event tour); Moon & libration (size, ring/crosshair, map/observer orientation, use-reference-city, color, thickness, motion scale); Astronomy paths (past/future track extents and stroke colors; independent Lunar locus and Solar analemma stroke color/thickness); **Space objects** (ISS presentation: orbit track, past/future segments, minute/orbit horizons, colors, thickness, glyph, size, label; **Planets**: Mercury–Neptune plus Pluto body enable/color/locus plus shared current-subpoint, glyph, ground-track, and locus style; **Milky Way**: zenith-projection Galactic plane / approximate band / ribs / Galactic center, GC altitude contours, viewing-event enable, map labels, and viewing-footprint presentation — not product-time navigation); **Earthquakes** (local USGS all-day filters: minimum magnitude, maximum age, earthquakes-only, persistent labels and label magnitude, show label on hover, live/stale/unavailable status); **Weather** (Clouds opacity slider factory 0.42 plus mosaic/observed/stale/unavailable/DEV-fixture/partial-coverage status; no empty radar/wind/lightning sections); Advanced (overlay-readability presentation and per-layer pilots). Optional live overlays (Clouds, earthquakes, ISS) remain Layer masters checkboxes. Planets and Milky Way are also Layer masters (offline astronomy, factory off). Live eclipse event rows live on the map, not in this tab. |
| Pins | Reference cities, custom pins, pin presentation |
| Chrome | Internal **Chrome topic** selector (UI-only, not persisted; inactive topics unmount; same sticky `.config-topic-nav` inside `.config-tab-panel` as Layers; changing topic resets that panel’s `scrollTop` and does not call `updateConfig`). Default **Reference & clock** (hour-label format, civil timezone source, read-point meridian / reference city). Other topics: Bottom HUD; Hour indicators; Tick tape; NATO time zones. There is no nested Chrome-area selector. |
| Geography | Geographic meridian when Chrome read point is Auto (Greenwich vs fixed coordinate) |
| Data | Internal **Data topic** selector (UI-only, not persisted; same sticky `.config-topic-nav` as Layers/Chrome). Default **Time**: pipeline mode and generic Demo-time controls. **Event playback**: merged solar / lunar / Milky Way sequencing through the shared Demo clock ([ADR 0019](../decisions/0019-domain-event-playback-belongs-to-data.md), [ADR 0020](../decisions/0020-event-playback-merges-enabled-domain-sources.md)). Data owns when the product is viewed; Layers own what is rendered. |
| General | Application-level settings, presets |

Every edit routes through `updateConfig` → `commitWorkingV2Update`, so the panel cannot bypass normalization or persistence. Changes are saved immediately; there is no explicit save action.

**Demo transport** controls in the Data tab post an action (`pause` / `resume` / `reset`) into `demoTransportActionRef`, which the next frame consumes. Transport state is runtime-only and is not persisted; `demoTime.speedMultiplier` and `startIsoUtc` are persisted.

### Event playback

Event playback is a domain sequencer **above** Demo time, not a second clock ([ADR 0015](../decisions/0015-domain-tour-sequencer-drives-shared-demo-time.md), [ADR 0019](../decisions/0019-domain-event-playback-belongs-to-data.md), [ADR 0020](../decisions/0020-event-playback-merges-enabled-domain-sources.md)). Controls live under **Data → Event playback**. Layers keep presentation only.

Durable `data.eventPlayback` stores a shared date range, shared loop / lead-in / post-wait, and enabled event types (solar, lunar, Milky Way). There is no Event family selector and no MW quality-class subfilter. Pre-LIB-052 `scene.eclipseTour` migrates to solar/lunar-only prefs. LIB-052 `{ family, eclipse, milkyWay }` migrates so the previously selected family remains the enabled set; fresh configs enable all three types. Pre-LIB-057 MW `includeViewing` / `includeStrong` / `includePrime` flags are omitted; if the MW source was enabled it stays enabled. Playback speed is `data.demoTime.speedMultiplier` only. Runtime phase, current event, and owned Demo start ISO are session-only and start inactive.

On Start, each enabled source reports its first eligible event (MW by incremental chunked search — not a full-range enumeration). The earliest by canonical UTC order becomes the current event; Demo mode/enabled/start jump to its clamped lead-in. At each event’s clamped post-wait the sequencer asks all enabled sources for the next event and jumps Demo start to `max(current product time, next lead-in)` so forward playback never rewinds except Previous, Reset, loop wrap, or an explicit user date change. Loop wraps to the earliest event in range; loop off pauses at the final allowed instant. Stop deactivates sequencing and leaves product time paused. Reset returns to the **current event** lead-in. **Use current time** (and any other manual Demo start edit) deactivates sequencing. Status identifies the navigation event (`Event N`) without a full matching count.

Solar and lunar use the bundled eclipse catalogs and presentation-coupled subtype filters. Milky Way uses the chrome reference city and one viewing window per opportunity ([ADR 0021](../decisions/0021-one-primary-milky-way-viewing-event.md)). Changing enabled types, date range, or lead-in/post-wait while running deactivates playback. A reference-city change deactivates playback only when the Milky Way type is enabled. Map labels and the viewing footprint remain Layers presentation and are independent of Data playback selection.

Forecast horizons and eclipse/Milky Way presentation are not overridden. Enumeration is not performed every frame.

**Config-panel time:** while the panel is open, `configPanelProductInstantMs` tracks the render clock. It updates when the **UTC calendar month** changes (month-aware base-map selector) or when product time jumps by **≥ 1 s** (Demo seeks, including event-playback jumps). That avoids per-frame Config re-renders while still keeping viewing-window status on the same product instant as the scene.

**Accessibility:** the canvas is `aria-hidden`. Nothing in the scene is represented in the DOM. DOM-based inspection tells you nothing about what is drawn — only pixels do. This matters for any verification approach.
