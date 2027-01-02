# ADR 0065 — Fire danger and drought are maps from Copernicus, painted like the sea

Status: accepted (2027-01-02, [LIB-164](../work/LIB-164-land-at-risk.md)). Extends [ADR 0064](0064-the-sea-in-three-layers-of-our-own-colors.md) to dry land.

## Context

Fire danger and drought cover areas, not points. The Copernicus Emergency Management Service draws both as pictures of the whole world, one color for each class, open to any page and free to pass on. GDACS, which the storms come from, lists droughts too, but as one point for an area that can be as large as a continent, with a start and hardly ever an end.

## Decision

- Two more layers of the kind that shows the sea, now called color maps. They share the archive, the worker, the grid that a click reads, and the part of the settings; each group has its own colors and its own way to find the right map.
- Drought is the map, not the points of GDACS. A dot on a continent says where the editors put it, and nothing of where it is dry.
- Classes keep the names their makers give them, and get our colors, from light to dark. Low fire danger is clear: most land has it on most days, and the map should show through.
- Fire danger is a forecast for eight days ahead, so the layer follows the time shown into the future, as tropical storms do. A day's map is asked for again every six hours until the day is over.
- The newest map of drought is four to six weeks old. It stands for the present up to 80 days, and the settings name its day.
- Fire danger starts at January 2024. The service holds nothing from 2018 to 2023, and for a day before that it answers with its newest forecast, without an error. The layer therefore never asks outside the range.

## Consequences

- The classes are those of Europe's fire service, made for a forecast of weather. A desert with nothing to burn can be rated high at its edges. The settings say that the map does not show fires.
- At the edge of the ice of Greenland single cells are rated extreme. That is in the source, and is not edited out.
- Two filled maps of the same land cover each other. Fire danger lies on top, and the settings say so while both are shown.
