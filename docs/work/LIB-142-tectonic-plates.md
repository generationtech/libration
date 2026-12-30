# LIB-142 — Tectonic plates

| Field | Value |
|-------|-------|
| ID | LIB-142 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer of the boundaries of Earth's plates. Third of the four "Earth" layers the owner asked for, with the open licence and the credit it needs.

## Scope

**In** — boundaries by what happens there: parting, sliding past, one going under the other, and meeting without that. Teeth on the plate that stays up. Names of the plates. Two colors, thickness, and names can be set. Off by default. The credit is on the map.

**Out** — how fast plates move, volcanoes, and plates of the past.

## Approach

PB2002 (Bird, 2003) as GeoJSON, bundled as ADR 0053 says. Its steps say which plate goes under, by the slash between the plates' codes. The tool turns each step of a subduction so that the plate that stays up is on the left, and joins only steps that run the same way. Names stand where a plate is widest.

Credits of different sources stack in rows. `sceneLayerPlan.ts` works out the row, so layers and plans need not know of each other.

## Acceptance criteria

- Known boundaries have the right kind, and known subductions the right side, by test against the bundled file.
- Teeth can be told at the world view and zoomed in, and do not clump.
- Two credits do not cover each other.

## Completion record

- The layer `tectonicPlates` is off by default, with two colors, thickness, and names under Config → Layers → Earth. The credit is drawn on the map.
- Credits of different sources stand in rows, with no gap for a layer that is off.
- The bundled file is 15 KB: 1,499 lines and 47 names. Five of the 52 plates are too narrow for a name.
- Tests on that file check the kind of six well-known boundaries, and which plate stays up at the Andes, Japan, the Marianas, Java, and Mexico.
- `placeAreaLabels` moved from the time zones plan to `mapItems.ts`; its behavior is the same.
- New scenario and baseline `tectonic-plates`. The 35 others are unchanged.
- Looked at: the whole world, Southeast Asia zoomed in, and the settings. Short pieces of subduction in the Molucca Sea first made a clump of teeth; a line now needs room for one.
- Gate: type-check and build clean, 3393 tests, 36 of 36 baselines, frame budget 5 of 5. The budget first failed while another program kept about ten cores busy; the commit before failed by as much under that load.
- `joinLines` now keeps the way of the first line. Making the country borders again would give the same borders, some of them run the other way, so their file was left as it is.
- Not checked: at 4K, and with the map following an object.
