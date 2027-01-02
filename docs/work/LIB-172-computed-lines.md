# LIB-172 — Computed lines

| Field | Value |
|-------|-------|
| ID | LIB-172 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

## Objective

Five layers that need no source but the clock: where each twilight ends, the day and night line of the solstices and equinoxes, the length of the day, the pull of the tide, and the locator grid of radio amateurs.

## Scope

**In**

- Twilight lines, with a tint for the gray line if wanted.
- Today's day and night line beside those of the solstices and equinoxes, at the same time of day.
- Lines of equal daylight, hour by hour, and where the Sun does not set or does not rise.
- The height that Sun and Moon would raise on a still sea that covers the Earth, with its two peaks, and whether it is spring or neap.
- The locator grid: fields, and squares when zoomed in.
- The click card tells daylight, tide pull, and locator of a place while the layer is on.

**Out**

- How dark the night is and how hard its edge: settings of the shading, not lines.
- The water at a coast. It needs a source.
- The rest of the radio layers.

## Approach

All of it is computed from the time shown, so it follows playback and works at any date. The circles come from the function that draws viewing areas, now for any radius. Contours of the tide come from the one that draws air pressure. Names stand along their lines, for which text in the `RenderPlan` can now be turned. No ADR: nothing here binds later work.

## Acceptance criteria

- All off by default, each with its settings.
- Twilight lines lie on the edges of the shading, in every season.
- Day length agrees with published tables to a minute or two; the tide with the known sizes of both tides.
- Names are readable and clear of each other on the whole world and zoomed in.
- The gate passes, with scenarios and baselines; no older baseline moves.

## Completion record

**Built.** Five layers, all off by default: Twilight lines, Solstice and equinox lines, Length of day, Pull of the tide, and Locator grid. The first four have their settings under the new topic Daylight and tides, the locator grid under Places. The click card tells daylight, tide pull, and locator.

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,457 tests in 509 files pass; build passes; 72 of 72 baselines match, five of them new; frame budget 8 of 8.
- Looked at, in the container: the five scenarios; twilight in June, and in December zoomed in across the date line; the solstice and equinox lines just before the June solstice and at the March equinox; day length in December and at an equinox; a neap tide, and the tide across the date line; the locator grid on the whole world, at 3× and at 20×; all five at once with the click card; the settings.
- Median work a frame: twilight lines 4.8 ms, length of day 3.9 ms, pull of the tide 4.4 ms, locator grid with about 500 names 11.5 ms.

**Changed on the way**

- The lines of the day length went through their own hours. Each has a gap there now.
- The height of the tide was under the marks of Moon and Sun when it mattered most, at spring tide. It moves away from them.
- The locator grid was first drawn from a kept picture, like the aircraft. In the headless browser each frame then took 52 ms of work, nearly all of it waiting; drawing the names anew takes 11.5.

**Not verified**

- The layers on the wall display.

**Known limits**

- With several of these layers on, their names can cross each other and those of other layers (LIB-143).
- Names of the locator grid do not make room for the names of pins.
- The tide is the force on a sea without land. High water at a coast can differ from it by hours and meters.
- Close to the poles the hours of daylight are many lines in little room, and some have no name.

**Left for later:** sunshine on solar panels, and the other radio layers ([`LAYERS.md`](../LAYERS.md)).
