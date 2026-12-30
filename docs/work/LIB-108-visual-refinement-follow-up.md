# LIB-108 — Fix what the visual refinement left rough

| Field | Value |
|-------|-------|
| ID | LIB-108 |
| Status | in progress |
| Created | 2026-12-29 |
| Completed | |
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
- **Factory look.** One control in Config → General restores the map, layers, instrument, and pin style. It keeps what belongs to the person: reference city and time zone, chosen cities, own pins, data settings, and saved configurations. It can be undone.
- **Fleck.** Repair the affected JPEG blocks in place and leave every other block's data untouched, so there is no second round of compression loss.

## Acceptance criteria

- At 390 pixels wide no two hour labels touch, and at 1920 all 24 are drawn exactly as before.
- No label in Config needs knowledge of the source code.
- After restoring, the look equals a fresh install's, the person's own settings are unchanged, and undo brings back the previous configuration.
- The top-right corner of every affected map matches the ocean around it, and pixels outside the repaired rows are identical.
- `./dev check` passes and every changed baseline has been looked at.
