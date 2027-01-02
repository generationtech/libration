# ADR 0064 — The sea is three layers, read from daily maps and painted in our own colors

Status: accepted (2027-01-02, [LIB-163](../work/LIB-163-sea-in-color.md)). Follows [ADR 0045](0045-archives-followed-by-product-time.md) and [ADR 0055](0055-rain-and-snow-from-one-archive.md).

## Context

NASA makes three maps of the sea for each day: its temperature, how far that is from usual, and how much of it is ice. They are open data, cover the whole world, and are ready one or two days later. NASA's own colors are bright on a white page. Under this map's night, grid, and names they are too loud, and the picture does not say what a color stands for.

## Decision

- Temperature, warmer or colder than usual, and ice are three layers, each with its own switch and opacity. Ice goes well with either of the others. Temperature and its difference from usual are two readings of the same water, so together their colors mix. That is allowed, and the settings say so.
- As with rain, one archive per layer serves the present and the past. The newest map stands in for up to 10 days, and the settings name the day shown and how far it is behind.
- Every one of NASA's colors stands for one step of its scale. They are read back into steps and painted in our own colors. Water about as warm as usual is clear, so that only what is unusual is seen.
- The steps are kept beside the picture, on a grid of a quarter of a degree, so that a click on the sea can name the temperature. The renderer does not see them.
- A small map (1440 × 720) comes first, and then the detailed one of the same day (3600 × 1800), if time is not running fast.
- The layers lie under day and night. Night darkens them like the rest of the map, since they belong to the Earth and not to the sky. The time of day stays readable, at the cost of weak colors on the night side.

## Consequences

- If NASA changes its colors, unknown ones are left clear. The tables in `gibsSeaColorMaps.ts` have to be renewed then.
- NASA's scale for the difference ends at 3 °C. In a strong El Niño a wide area has the same color, and the click says "at least".
- From 1981 to August 2002 there is temperature only, from a coarser series.
- Reading at night needs the click, or day and night switched off.
