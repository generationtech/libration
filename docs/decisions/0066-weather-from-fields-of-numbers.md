# ADR 0066 — Weather comes from fields of numbers, read by our own GRIB reader

Status: accepted (2027-01-02, [LIB-165](../work/LIB-165-weather-field.md)).

## Context

The color maps so far start as pictures that others painted ([ADR 0064](0064-the-sea-in-three-layers-of-our-own-colors.md), [ADR 0065](0065-copernicus-maps-of-fire-danger-and-drought.md)). A picture is enough for one color at a place. It is not enough for lines of equal pressure, for arrows of wind, for a number on a card, or for a time between two pictures.

ECMWF gives its forecasts away as numbers, every quarter of a degree and every three hours, under CC BY 4.0. Google keeps all of them, lets any page read them, and lets it read one field out of a file of 100 MB. They come as GRIB2, packed with the CCSDS coder of space agencies, which no browser reads.

## Decision

- The reader is ours: `grib2.ts` and `aecDecode.ts`, some 300 lines without a dependency. It reads the one grid and the two packings that these files use, and refuses everything else by name instead of guessing. Ready-made readers are large WebAssembly builds of C libraries.
- A field is a grid of whole numbers with a step (`NumberField`), from 180° west and the North Pole. Everything after the reader sees only that, so another source needs only another reader.
- One worker reads, mixes, and makes what a layer shows. The layer gets a finished picture, and a thinner grid for the click. Nothing of the field is worked on in the thread that draws.
- A time between two fields is mixed from both. Weather moves, so this blurs a front a little within three hours; it does not jump.
- For a past time the field comes from the newest forecast that had started by then. That is the closest there is to a measurement in the same files, and the settings name the forecast.
- Forecasts serve from March 2024, when the files took their present form, to nine days ahead, which some forecast always reaches.
- Before that the numbers are from ERA5, a model led through the past by all that was measured. Google keeps every hour of it since 1940, one file for each field and hour, and lets any page read them. ERA5 exists for later years too, but ends some days or months before now, so there is one fixed day where the sources meet, and the settings name the source.
- Those files are packed with Blosc and LZ4. `blosc.ts` is again our own, about a hundred lines for that one form.

## Consequences

- A map costs two fields, 0.6 to 1.3 MB, and two small indexes. The worker keeps the fields, so a map an hour later often costs nothing.
- A map from ERA5 costs 2.3 MB, as its files cannot be read in part. At 1 day/s that is about 2.3 MB each second for each layer.
- At 1 day/s a map can take longer to arrive than its day lasts. The host therefore lets a late one finish while time plays, for every archive, and shows it until a better one is there.
- A field for another layer is one line in `weatherFields.ts` and what is made of it.
- The model knows the weather every quarter of a degree, about 28 km. A narrow valley or a small island can be off by some degrees from a thermometer there.
