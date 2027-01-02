# Configuration, persistence, and the configuration panel

Part of the [implementation reference](../IMPLEMENTATION.md).

## Configuration and persistence

### The two documents

`LibrationConfigV2` (`src/config/v2/librationConfig.ts`) is the authoritative persisted application configuration. `SceneConfig` (`src/config/v2/sceneConfig.ts`) is the scene portion of it and is authoritative for scene content: `projectionId`, `viewMode`, `orderingMode`, `baseMap`, ordered `layers[]`, `illumination`, and `overlayReadability`.

`sceneConfig.ts` is the entry point; import from it. The code lives in `src/config/v2/scene/`:

| Module | Holds |
|--------|-------|
| `sceneTypes.ts` | The document types and `SCENE_STACK_LAYER_IDS` |
| `factoryScene.ts` | Every default row, and the scene a new installation starts from |
| `enablement.ts` | Reading and writing what is switched on |
| `layerParameters.ts` | Range-checking each layer's source parameters, and the shared row update |
| `layerPresentation.ts` | The per-layer reads and edits the Config panel uses |
| `illumination.ts`, `overlayReadability.ts` | Their types, bounds, and normalization |
| `normalizeScene.ts` | `normalizeSceneConfig` and `cloneSceneConfig` |

A new layer with its own settings needs a row in `factoryScene.ts`, a normalizer in `layerParameters.ts`, and a read/edit pair in `layerPresentation.ts`.

`AppConfig` (`src/config/appConfig.ts`) is a **derived runtime view**, produced by `v2ToAppConfig`. It is not persisted and is not a second source of truth.

### Storage keys

| Key | Contents |
|-----|----------|
| `libration.workingConfigV2.v1` | The working `LibrationConfigV2` document |
| `libration.userPresets.v1` | Saved presets; the version of the contents is inside |
| `libration.setupTurns.v1` | The setups that take turns, when they change, and whether they do. It belongs to one screen, so settings files leave it out |
| `libration.alerts.v1` | Which alerts are on, and how they are told. It belongs to one screen too |
| `libration.alertsTold.v1` | What alerts have told, for 60 days, so that nothing is told twice |
| `libration.welcomed.v1` | Present once the first-visit welcome has been closed |

### Commit lifecycle

All mutation goes through `commitWorkingV2Update` in `src/app/workingV2Commit.ts`:

1. Clone-and-normalize the current document.
2. Run the caller's `updater(draft)`.
3. **Normalize again.**
4. Apply the committed result.

Normalizing on both sides of the updater means a caller cannot leave the document in a non-canonical state, and normalization is idempotent by construction. Presets and undo go through the same path.

Applying a commit does four things: swap the working document, re-derive `AppConfig`, conditionally rebuild the layer registry, and persist to `localStorage`. Persistence is skipped when a DEV visual scenario is active (see §2).

### Undo and redo

`updateConfig` in `App.tsx` records each user's change in a session-only history (`src/app/configHistory.ts`, [ADR 0050](../decisions/0050-undo-reverses-the-settings-a-change-touched.md)). A step holds only the settings that changed, found by comparing the documents. Undo and redo commit through the same path without being recorded. The time shown and the Sky panel are left out. `Ctrl+Z`, `Ctrl+Shift+Z`, and `Ctrl+Y` work with the panel open or closed, except in a text field, which keeps its own undo.

### When the layer registry is rebuilt

A layer keeps the values it was constructed with, so changing one of them needs a new layer. The commit path decides that by comparison, not by a list of fields ([ADR 0038](../decisions/0038-layer-plans-decide-registry-rebuilds.md)):

1. `planSceneLayers(config)` (`src/layers/sceneLayerPlan.ts`) resolves a config into a **layer plan**: one `{ kind, input }` record per enabled layer, in composition order, holding everything that layer's constructor will receive as plain data.
2. The registry is rebuilt exactly when the previous and next plans are not deep-equal (`sceneLayerPlansEqual`).

A setting that only affects a disabled layer, chrome, or a value applied every frame (global overlay readability, event information) does not change the plan and does not rebuild. To give a layer a new setting, pass it through the plan's input; the comparison then includes it without further work.

Rebuilding is cheap for layers with expensive geometry because planetary loci, ground tracks, Milky Way samples, and ISS propagation sit in module-level caches keyed by what they depend on, not on paint.

### Normalization

`normalizeLibrationConfig` backfills defaults, clamps unsupported values, canonicalizes durable ids against their catalogs, drops identity-valued optional entries, and preserves user intent where it is representable. `assertIsNormalizedLibrationConfig` is used in tests to prove a document is canonical.

Missing keys take the **current factory defaults**. Explicit persisted values are kept. Factory presentation defaults after [LIB-035](../work/LIB-035-dynamic-live-time-integrity-and-iss-position.md): bottom HUD `chrome.layout.bottomTimeShowSeconds` is `false`; pin `labelMode` is `city` (name without time); pin `pinDateTimeDisplayMode` is `time` (no seconds when the time line is enabled). An old document that omitted those keys therefore normalizes to the new quieter defaults; a document that stored `true` / `cityAndTime` / `timeWithSeconds` keeps them. 

Config stores **durable semantic ids** — base-map family ids, emissive asset ids, dynamic `sourceId`s — never resolved file paths, month-specific rasters, or feed URLs.

### Layer enablement

Whether a layer is on is stored once, in the scene: `scene.layers[].enabled`, and `scene.baseMap.visible` for the base map ([ADR 0039](../decisions/0039-scene-is-the-only-layer-enablement.md)). Read it with `isSceneLayerEnabled(scene, id)` and change it with `applyLayerEnablementToScene(scene, { id: on })`. Factory on/off comes from the default stack rows, through `buildDefaultSceneConfig`.

Documents and user presets saved by earlier builds also carry a flat `layers` record. `reviveLibrationConfigV2FromUnknown` applies it to the scene once and drops it. Nothing else knows about it.

### Not dead code

`ALLOW_PHASE3_MUTATIONS` in `src/components/config/phase3Flags.ts` is a `const true`. It gates the config-mutation path and the user-presets panel in `App.tsx`. It reads like a leftover feature flag but it is currently load-bearing in the sense that removing it means editing live call sites; it is not an inert constant with no references.

## UI and configuration panel

The scene fills the window. The configuration UI is an overlay panel.

**Opening and closing:** press `C` to toggle, `Escape` to close, use the Config button in the toolbar, or the Close button in the panel header. The `C` handler ignores repeats, ignores modified keypresses (`Ctrl` / `Meta` / `Alt`), and ignores the key entirely when focus is in a text-entry element, so typing a lowercase "c" into a field does not close the panel. `T`, `E`, `F`, `P`, and `/` follow the same rules; `/` opens the panel with the search field in use; `T` toggles the timeline, `E` the event browser, `F` the flights, and `P` the performance overlay ([frame profiling](rendering-and-chrome.md#frame-profiling)).

**Toolbar.** Target, Mode, Reset view, Sky, Events, Flights, Timeline, and Config share one bar, `.scene-toolbar`, at the bottom right of `.scene-controls`; that moves beside the panel when it is open. Up to 64rem wide the bar leaves out its labels and the controls that cannot be used. Up to 48rem it is trimmed further and sits at the top of the map instead, clear of the clock readout: the frame reports where the map starts (`onMapTop`), and the shell passes that to CSS as `--map-top`. After 12 seconds without input and with the panel closed, `useIdle` adds `app-shell--idle`, which fades the controls and hides the pointer over the canvas; any input brings both back, and keyboard focus still reaches the bar. The screenshot tools hold the bar visible so a capture does not depend on how long it took.

**Timeline.** `Timeline` (`src/components/timeline/`) shares `.scene-controls` with the toolbar: beside it where there is room before the clock, otherwise above it. The shell passes the height of the two to CSS as `--controls-height`, which the eclipse panel sits above. The dates slide under a fixed brass line that marks the time shown, and a small ivory marker is the real present. Dragging holds the clock; a click goes to that time; the wheel changes the period, from an hour to 80 years. `timelineScale.ts` chooses ticks and labels in the display zone, and the step buttons move by one tick. The component reads the clock in its own animation frame and draws the dates on a small canvas only when they have moved. Arrow keys, Page Up and Page Down, Home, Space, `+`, and `-` work while the dates have focus.

**Eclipse information.** `EclipseInfoPanel` opens by itself for a new event, except on a phone-sized screen (up to 48rem wide or 30rem high), where it starts as its "Eclipse info" button.

**Sky panel.** `SkyPanel` (`src/components/sky/`) shows the Sun and Moon over the reference city: altitude, direction, the day's rises and sets, and a chart of both altitudes from midnight to midnight on the clock the readout uses. The Sky button toggles `chrome.layout.skyPanelVisible`, which is saved and off by default. `src/core/observerSky.ts` computes it with astronomy-engine for an observer at the city, so the Moon's parallax is included, and with refraction, so it agrees with an almanac; its tests hold US Naval Observatory figures. The day is computed again only when the date or the city changes. The panel stands on the clock readout, whose top the frame reports (`onReadoutTop`, `--readout-top`). On a phone the eclipse panel takes its place while open. Below that, with or without a reference city, is the Moon’s orbit from `src/core/lunarOrbit.ts`: distance and apparent size, and the next perigee, apogee, and nodes, soonest first. astronomy-engine is within about ten minutes and 15 km of published perigees and apogees, so times are given to the hour and distances to 100 km. The eclipse at a node comes from the eclipse authority. The searches hold their answer until the first event passes.

**Event browser.** `EventPanel` (`src/components/events/`) lists a calendar year of `skyEventsOfYear` in the display zone. Without a year chosen it shows the year of the next event after the time shown, so late in December it is already on the next one; a year paged or gone to stays until the shown time moves to another. A click goes to the event at real speed, and Play runs through it (`skyEventPlayback`). `skyEventLayers.ts` knows which layer shows an event, for the button that turns it on, which is the only thing the panel saves. It stands where the Sky panel does and pushes that aside, or hides it up to 64rem wide, shares its `.side-panel` finish, and fades with the controls when idle.

**Flights.** `FlightPanel` (`src/components/flights/`) takes a flight number and says where the flight is, or in plain words why it is not shown (`flightProblemText.ts`). It takes the place of the event browser, one at a time, and shares its behaviour through `.side-panel--passing`. Closing it leaves the flight on the map; Remove takes it off. Its switch for all aircraft is the one of the scene layer `liveAircraft`, with a line that says how many there are or what is missing.

**Size.** The controls are laid out in rem. `followPresentationScale` (`src/app/documentScale.ts`) sets the root font size to the same scale the canvas uses, so on a 4K screen the controls double with the instrument. Positions the frame reports to the shell are converted from the canvas's layout pixels to page pixels first.

**Style.** `src/App.css` holds the palette as custom properties, matching `src/config/visualPalette.ts`, and the panel's styles are in `ConfigShell.css`. A setting is a `.config-control-row`: label left, control right, a hairline between rows. Checkboxes are native inputs drawn as switches. Use these classes rather than inline styles.

**Tabs** are declared once in `src/components/config/configTabs.ts`:

| Tab | Owns |
|-----|------|
| Layers | Scene stack toggles (Show or hide topic, default), grouped as Map, Places and routes, Sun and Moon, Planets and stars, Time, and Live data: lunar ground track, lunar locus, lunar horizon, Solar eclipses, Lunar eclipses, and the other overlay masters. Internal **Layers topic** selector (UI-only, not persisted; inactive topics unmount; compact selector uses shared `.config-topic-nav` `position: sticky` inside the existing `.config-tab-panel` scroller, not the viewport; changing topic resets that panel’s `scrollTop` and does not call `updateConfig`): Map (family, preview, attribution, presentation); Illumination (moonlight, night lights; cloud participation is hidden and non-operative for Clouds v3); Eclipse System (event information / labels; solar and lunar forecast horizons and type filters; lunar eclipse visibility footprint; Moon Earth-shadow; alignment; reference-city details/chrome; independent appearance including lunar footprint color/thickness; active solar eclipse shading enable and Subtle/Normal/Dramatic intensity — presentation only, no event tour); Moon & libration (size, ring/crosshair, map/observer orientation, use-reference-city, color, thickness, motion scale); Astronomy paths (past/future track extents and stroke colors; independent Lunar locus, Lunar horizon, and Solar analemma stroke color/thickness; lunar locus nodes; lunar horizon moonlit area); **Daylight and tides** (twilight lines, solstice and equinox lines, length of day, pull of the tide: colors, thickness, names, tint); **Space objects** (ISS presentation: orbit track, past/future segments, minute/orbit horizons, colors, thickness, glyph, size, label; **Planets**: Mercury–Neptune plus Pluto body enable/color/locus plus shared current-subpoint, glyph, ground-track, and locus style; **Milky Way**: zenith-projection Galactic plane / approximate band / ribs / Galactic center, GC altitude contours, viewing-event enable, map labels, and viewing-footprint presentation — not product-time navigation); **Earthquakes** (local USGS all-day filters: minimum magnitude, maximum age, earthquakes-only, persistent labels and label magnitude, show label on hover, live/stale/unavailable status); **Weather** (Clouds opacity slider factory 0.42 plus mosaic/observed/stale/unavailable/DEV-fixture/partial-coverage status; no empty radar/wind/lightning sections); Advanced (overlay-readability presentation and per-layer pilots). Optional live overlays (Clouds, earthquakes, ISS) remain Show or hide checkboxes. Planets and Milky Way are also Show or hide (offline astronomy, factory off). Live eclipse event rows live on the map, not in this tab. |
| Pins | Reference cities, custom pins (`src/config/v2/pins.ts`, also used by Add pin on the card of a clicked place), routes from pin to pin (`PinRoutesSection.tsx`; `pins.routes` holds pin ids, and normalization drops the ones that are gone), pin presentation |
| Instrument (id `chrome`) | Internal **Instrument topic** selector (UI-only, not persisted; inactive topics unmount; same sticky `.config-topic-nav` inside `.config-tab-panel` as Layers; changing topic resets that panel’s `scrollTop` and does not call `updateConfig`). Default **Reference time** (hour format, time zone, reference meridian). Other topics: Clock readout; Top band (style); Hour markers; Tick marks; Zone letters. With the slim top band the last two offer only visibility; `FullTopBandOnly` wraps their styling. |
| Geography | Geographic meridian when the reference meridian under Instrument is Automatic (Greenwich vs fixed coordinate) |
| Data | Internal **Data topic** selector (UI-only, not persisted; same sticky `.config-topic-nav` as Layers/Instrument). Default **Time**: data mode and generic Demo-time controls. **Event playback**: merged sequencing of eclipses, Milky Way windows, seasons, supermoons, and conjunctions through the shared Demo clock ([ADR 0019](../decisions/0019-domain-event-playback-belongs-to-data.md), [ADR 0020](../decisions/0020-event-playback-merges-enabled-domain-sources.md)). Data owns when the product is viewed; Layers own what is rendered. |
| General | Presets, setups that take turns, alerts, and the main and panel fonts |
| Extras | What a person gets from others and adds ([below](#extras-and-about)). None of it is a setting: it is in neither the stored document, an exported file, nor a preset |
| About (the ⓘ button in the header, not in the tab strip) | Our own license, the source code, the notices, and the credits from the register |

Panel wording is written for the person using the instrument, not for the code: ids, stored values, and test ids keep their internal names (`chrome`, `layerMasters`, `utc24`), and a control's `aria-label` says what its visible label says.

Each Layers topic is a module in `src/components/config/layersTopics/`, or one of the `*Section.tsx` files for the larger subjects. `LayersTab.tsx` only selects between them. Single-value controls use the rows in `ConfigFieldRows.tsx`, and scene edits go through `sceneEdit.ts`; a read-only panel has no editor, so its controls are disabled.

**Presets** ([ADR 0051](../decisions/0051-presets-hold-parts-of-the-settings.md)). `src/config/v2/configParts.ts` divides the document into parts; a new setting must be given to one, or its test fails. `src/config/builtInPresets.ts` holds the presets that come with Libration, and `src/app/useUserPresets.ts` the saved ones. Presets saved by version 1 held a whole document and are read as having every part.

**Setups that take turns** ([ADR 0071](../decisions/0071-a-setup-is-shown-over-the-users-own-settings.md)). `SetupTurner` (`src/app/setupTurner.ts`) decides whose turn it is, by the computer's clock and not by the time shown, and `showSetup` (`workingV2Commit.ts`) shows it. While setups take turns there are two documents. `session.ownV2Ref` is the user's own and the only one stored; `workingV2Ref` is what is shown, always the own one with a single setup on it. `commitWorkingV2Update` repeats a change in the own document, setting by setting, where the setup had left the value alone (`repeatChanges`); a preset or file the user picks goes into both whole. A turn clears undo, and none comes while the panel is open.

**Alerts** ([ADR 0072](../decisions/0072-alerts-are-about-now-and-belong-to-a-screen.md)). `useAlerts` (`src/app/useAlerts.ts`) looks every 15 seconds, and only while the map shows the present. `alertFacts` takes what the sources have brought, `alertsAt` (`src/core/alerts.ts`) says what is worth telling, and `AlertWatch` leaves out what was told and holds the notices. Places come from the user's own document (`ownV2Ref`), not from a setup shown over it. `AlertNotices.tsx` draws the notices; the rings are placed once a frame through `view.noticePlaces` and `onNoticePlaces` of the frame loop. `visiblePass.ts` finds the next pass of the ISS that can be seen: high enough, in sunlight, over a place where it is dark. What an alert needs from the sources is in [dynamic data](dynamic-data.md#arming).

<a id="extras-and-about"></a>**Extras and About** ([ADR 0059](../decisions/0059-every-third-party-thing-is-in-one-register.md)). `DataProvidersSection.tsx` shows who flights come from, what each provider needs, and the user's own key for adsb.lol, which [the relay](platform-and-startup.md#the-relay) has the browser keep in a cookie. `OpenSkyAccount.tsx` does the same for an OpenSky account: the steps to one, its terms to accept, and the two fields, which the file that OpenSky offers fills when pasted. `UserFontsSection.tsx` takes the original fonts we may not pass on. `src/userFonts/` knows each by the name inside the file, looks inside zip files, keeps the bytes in IndexedDB, and swaps the face (`swapFontFace`) under the same font id, so a saved setting needs no change either way. What the browser does not have comes from the `extras/` folder of the copy, if its server is the dev server or the preview: `tools/extras/extrasPlugin.ts` names the fonts found there in a `<meta>` of the page and answers `/extras/fonts/<id>`. Builds, the public server, and the visual harness (`LIBRATION_NO_EXTRAS`) never use the folder. `AboutTab.tsx` draws the register in `src/licensing/register.ts`; `FontOptions` names a font by what is in use.

**First visit.** Until a setting is changed there is no stored document, and startup fits the factory settings to the device (`suitDevice`, `src/config/startingPlace.ts`): the reference city that keeps the browser's time zone, or else the zone itself at the meridian of its winter clock, and the hour format of the browser's language. `Welcome` (`src/components/welcome/`) shows once over the running map and sets place, hours, and a built-in preset through the ordinary `updateConfig`, so its choices can be undone. `src/app/welcomeState.ts` decides whether to show it: never with stored settings, without storage, or in a DEV scenario. It gives way to the Sky and Events panels, fades after 90 seconds without input, and can be shown again from the General tab.

**Search.** `src/components/config/settingsSearch.ts` finds settings by the start of each word. There is no list of settings to maintain: when the field gets the focus, `ConfigShell` renders every tab and topic out of sight and reads the labels, headings, hints, tooltips, and choices from the result. A setting that is not shown at the moment, because of another one, is not found. A new kind of row must match `ROWS` there. Going to a result opens its tab on the right topic and finds the row again by its place and label.

**Files.** `src/config/v2/settingsFile.ts` writes the current settings and the saved presets, or one preset, as JSON in the same form, and reads them back with the same checks. Nothing in a file is used until it is chosen; its presets are added to those already here and never replace one. A file with a higher `version` than the build knows is refused.

Every edit routes through `updateConfig` → `commitWorkingV2Update`, so the panel cannot bypass normalization or persistence. Changes are saved immediately; there is no explicit save action.

**Demo transport** controls in the Data tab post an action (`pause` / `resume` / `reset`) to `ProductClock.pendingTransport`, which the next frame consumes. Transport state is runtime-only and is not persisted; `demoTime.speedMultiplier` and `startIsoUtc` are persisted.

### Event playback

Event playback is a domain sequencer **above** Demo time, not a second clock ([ADR 0015](../decisions/0015-domain-tour-sequencer-drives-shared-demo-time.md), [ADR 0019](../decisions/0019-domain-event-playback-belongs-to-data.md), [ADR 0020](../decisions/0020-event-playback-merges-enabled-domain-sources.md)). Controls live under **Data → Event playback**. Layers keep presentation only.

Durable `data.eventPlayback` stores a shared date range, shared loop / lead-in / post-wait, and enabled event types: solar, lunar, Milky Way, seasons, supermoons, and conjunctions. There is no Event family selector and no MW quality-class subfilter. Pre-LIB-052 `scene.eclipseTour` migrates to solar/lunar-only prefs. LIB-052 `{ family, eclipse, milkyWay }` migrates so the previously selected family remains the enabled set; fresh configs enable every type. A saved document from before LIB-129 has the last three on only if it had all of the first three on, so a deliberate choice is kept. Pre-LIB-057 MW `includeViewing` / `includeStrong` / `includePrime` flags are omitted; if the MW source was enabled it stays enabled. Playback speed is `data.demoTime.speedMultiplier` only. Runtime phase, current event, and owned Demo start ISO are session-only and start inactive.

On Start, each enabled source reports its first eligible event (MW by incremental chunked search — not a full-range enumeration). The earliest by canonical UTC order becomes the current event; Demo mode/enabled/start jump to its clamped lead-in. At each event’s clamped post-wait the sequencer asks all enabled sources for the next event and jumps Demo start to `max(current product time, next lead-in)` so forward playback never rewinds except Previous, Reset, loop wrap, or an explicit user date change. Loop wraps to the earliest event in range; loop off pauses at the final allowed instant. Stop deactivates sequencing and leaves product time paused. Reset returns to the **current event** lead-in. **Use current time** (and any other manual Demo start edit) deactivates sequencing. Status identifies the navigation event (`Event N`) without a full matching count.

Solar and lunar use the bundled eclipse catalogs and presentation-coupled subtype filters. Seasons, supermoons, and conjunctions come from [`astronomical-events.md`](astronomical-events.md); they are instants, so the lead-in and wait are measured from the same moment. Milky Way uses the chrome reference city and one viewing window per opportunity ([ADR 0021](../decisions/0021-one-primary-milky-way-viewing-event.md)). Changing enabled types, date range, or lead-in/post-wait while running deactivates playback. A reference-city change deactivates playback only when the Milky Way type is enabled. Map labels and the viewing footprint remain Layers presentation and are independent of Data playback selection.

Forecast horizons and eclipse/Milky Way presentation are not overridden. Enumeration is not performed every frame.

**Config-panel time:** while the panel is open, `configPanelProductInstantMs` tracks the render clock. It updates when the **UTC calendar month** changes (month-aware base-map selector) or when product time jumps by **≥ 1 s** (Demo seeks, including event-playback jumps). That avoids per-frame Config re-renders while still keeping viewing-window status on the same product instant as the scene.

**Accessibility:** the canvas is `aria-hidden`. Nothing in the scene is represented in the DOM. DOM-based inspection tells you nothing about what is drawn — only pixels do. This matters for any verification approach.
