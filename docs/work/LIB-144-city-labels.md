# LIB-144 — City labels

| Field | Value |
|-------|-------|
| ID | LIB-144 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

An optional layer that names the cities of the world, more of them the closer the camera is. First of the "Places and routes" layers the owner asked for ([backlog](../FUTURE_FEATURES.md#map-layers-not-yet-built)).

## Scope

**In** — a dot and a name for each city that has room, the most important first; capitals marked; clear of the city pins; settings for color, size, how many, and capitals only. Off by default. A "Places and routes" group and topic in Config → Layers.

**Out** — local time beside each name (the pins have it), names in other languages, keeping clear of the names of other layers.

## Approach

Places from Natural Earth's 1:10m populated places (public domain), sorted by the zoom at which Natural Earth would first show them, bundled in the format of the other maps of Earth ([ADR 0053](../decisions/0053-bundled-maps-of-earth.md)). The plan picks and places names for the view it draws. The layer gets the names the pins draw from the scene plan, as the eclipse and Milky Way layers do.

## Acceptance criteria

- At the whole world the great cities are named and no two names overlap. Zooming in brings more.
- A pin and its city are not both named.
- Names do not jump while the map is dragged.
- Every other baseline is unchanged. The frame budget holds.

## Completion record

- The layer `cityLabels` is off by default. Settings are under Config → Layers → Places and routes, a new topic, and the switch is in a new group of that name, with the city pins.
- 7342 places in 90 KB, loaded when the layer is first switched on. About 50 names on the whole world, 250 at the closest.
- `renderPlan/pointLabels.ts` finds room for names beside points: right, left, below, or above. A first version looked for neighbors in too few cells of its grid, so names came and went while the map was dragged. With the real places and 100 steps of one pixel at four zooms, none is lost now; a test covers it.
- The source marks Lagos, Yangon, and Johannesburg as capitals of a kind and is behind on Astana, Gitega, and Dodoma. The tool corrects these.
- New scenario and baseline `city-labels`. The 37 others are unchanged.
- Looked at: the whole world, Europe at two zooms, and the topic, at 1920×1080.
- Gate: type-check and build clean, 3438 tests, 38 of 38 baselines, frame budget 5 of 5.
- Limits: names of other layers (plates, currents, climate) may cross a city's. Research stations in Antarctica are named, as the source lists them. Not checked at 4K.
