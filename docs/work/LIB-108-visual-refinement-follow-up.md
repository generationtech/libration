# LIB-108 — Fix what the visual refinement left rough

| Field | Value |
|-------|-------|
| ID | LIB-108 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-30 |
| Branch | `claude-era-visual-refinement` |

## Objective

[LIB-107](LIB-107-visual-refinement.md) ended with four known faults. The owner asked for all four to be fixed.

## Scope

**In**

- Hour numbers that overlap when the screen is narrow.
- Configuration labels written for developers.
- No way back to the factory look from Config.
- The pale fleck at the top-right corner of NASA's Blue Marble images.

**Out**

- Merging the branch into `claude-era`, which is the owner's decision.
- Any other phone layout work.

## Approach

- **Hour numbers.** The render plan drops labels, not the renderer: it keeps every hour, every second, third, sixth, or twelfth, whichever is the smallest step at which the drawn labels clear each other. Ticks stay.
- **Labels.** Visible words and accessible names change together. Stored values, ids, and option meanings do not.
- **Factory look.** One control in Config → General restores the map, layers, instrument, and pin style. It keeps what belongs to the person: reference city and time zone, chosen cities, own pins, data settings, and saved configurations. It can be undone until the look is edited again. Which layers are shown, live ones included, counts as the look.
- **Fleck.** Repair the affected JPEG blocks in place and leave every other block's data untouched, so there is no second round of compression loss.

## Acceptance criteria

- At 390 pixels wide no two hour labels touch, and at 1920 all 24 are drawn exactly as before.
- No label in Config needs knowledge of the source code.
- After restoring, the look equals a fresh install's, the person's own settings are unchanged, and undo brings back the previous configuration.
- The top-right corner of every affected map matches the ocean around it, and pixels outside the repaired rows are identical.
- `./dev check` passes and every changed baseline has been looked at.

## Completion record

**Summary**

- Hour numbers: the band labels fewer hours when 24 do not fit; ticks stay.
- Labels: every Config label, hint, and hover title reworded. The Chrome tab is now Instrument.
- Factory look: Config → General → Factory look, with Undo restore for the rest of the session.
- Fleck: `maps:repair-corner` filled the wedge in 44 files. Every pixel below row 96 (row 16 in thumbnails) is identical, and each file changed by less than 1 KB.

**Verification** — `./dev tsc`, 2982 tests, the production build, 27/27 baselines, and the frame budget 4/4. The first frame-budget run failed 3 of 4 while another user's video encode was using about ten cores; it passed once that ended. The label commit (`ff80637`) left three tests failing in `App.configPhase3MutationsGuard.test.tsx`, because only the Config tests were run before it; `db2f090` fixed them.

**Visual** — 26 baselines changed, all only in the top 35 rows of the map, where the wedge was. The repaired corner was looked at brightened across the ±180° join in one image of each family. The reworded topics, the factory look before and after restoring, and the idle screen with the toolbar gone were looked at 1920 wide.

**Not verified** — hour numbers in UTC mode on a narrow screen, which only a test covers; any browser other than Chromium.

**Discovered**

- `world-equirectangular-topography.jpg` is credited to Natural Earth, but its pixels are identical to the October image of NASA's Blue Marble with topography and bathymetry. Its name, credit, and links in the catalog and in `docs/maps/MAP_ASSET_SOURCES.md` are wrong, and it duplicates a map already in the list.
- At 390 pixels wide the eclipse panel covers much of the map and the toolbar covers the clock readout.
- The capture harness keeps the toolbar visible on purpose, so an idle screen cannot be captured without removing its style.
