# LIB-164 — Fire danger, drought, floods, and resting volcanoes

| Field | Value |
|-------|-------|
| ID | LIB-164 |
| Status | active |
| Created | 2027-01-02 |

## Objective

The map shows what is happening: fires, eruptions, storms, earthquakes. The owner asked for what may happen and what is missing beside them: where a fire would spread easily, where it is too dry, where land is flooded, and the volcanoes that are quiet now.

## Scope

**In**

- Fire danger and Drought: two layers that color the land.
- Floods: a layer of marks, for now and for past times.
- Resting volcanoes: a choice within the Volcanoes layer.
- For each: off by default, a card on click, and settings.

**Out**

- The water itself. NASA's flood map has gaps of whole countries on most days.
- Drought as the points of GDACS: one point for an area as large as a continent.
- Forecasts of floods.
- How dangerous a volcano is.

## Approach

Three commits. Fire danger and drought first, on the archive that the sea uses. Then floods from GDACS, which the storms use, on the pattern of the volcanoes. Then the resting volcanoes, from a file made once from NOAA's list, as they do not change.

## Acceptance criteria

- Fire danger and Drought name the day of their map, and say why when there is none.
- Floods show those running at the time shown; a click says where, since when, and links to GDACS.
- A volcano that erupts is never drawn twice.
- With all four off, nothing is asked for and no other picture changes.
- The gate passes.
