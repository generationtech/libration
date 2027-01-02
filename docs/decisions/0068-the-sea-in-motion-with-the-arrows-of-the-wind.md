# ADR 0068 — The sea in motion uses the arrows of the wind, and fields with gaps

Status: accepted (2027-01-02, [LIB-167](../work/LIB-167-waves-and-sea-currents.md)).

## Context

Waves and currents have a direction and a size at every place of the sea, and none on land. [ADR 0066](0066-weather-from-fields-of-numbers.md) gives fields of numbers for the whole world, and [ADR 0067](0067-wind-as-streaks-that-stay-in-place.md) arrows that run with what such a field tells.

The forecasts of ECMWF have waves since March 2024 and currents since 12 November 2024. ERA5 has waves from 1940 on, and no currents. Currents of the past are kept by several centers, most behind an account, or on servers that a browser may not read.

## Decision

- Waves and Daily sea currents are two more kinds of the layer of Wind and Jet stream. Each differs by its numbers: colors, lengths, and the slowest that is shown.
- A `NumberField` may have gaps, one value that stands for "no number". A number at a place is then made of those around it that are known, and there is none where most are gaps. For what flows, a gap is a field that is exactly 0.
- Waves show two things. Their height is a picture in colors, made in the worker as that of temperature is. Their direction is given by the arrows. The worker makes eastward and northward parts out of height and direction, so that the arrows need no second form.
- Directions are mixed between two times the short way around.
- At sea a path may not touch land. It is halved until it fits, up to three times, and else left out.
- The great currents are narrower than the cells of arrows on a map of the whole Earth. In each cell the arrow of a current therefore starts where the water is fastest, not at a place by chance. Currents hardly move from day to day, so their arrows stay in place nearly as well.
- Past currents, 1993 to 2023, come from ARCO-OCEAN, a copy of the GLORYS12 reanalysis made by OGS under CC BY 4.0: one file a day for each part, open to browsers. They are means of a day, and the status line says so. Nothing is shown from 1 January to 12 November 2024, which neither source covers, and the status line says that too.
- The yearly mean under Ocean currents stays a layer of its own. It names the currents and tells warm from cold; this one shows what they do on a day.

## Consequences

- The app asks one more host, in Amazon's cloud in Milan, and only while Daily sea currents is on and the time shown is before 2024.
- A day of past currents costs 5 MB, and a time of past waves the same. Forecasts cost 1 to 3 MB for each time.
- To look for the fastest place takes work once for each new field and part of the map: 47 ms for the whole Earth. Frames afterwards cost about what wind does.
- A current that changes its course can move an arrow to another place in its cell. That is a small jump between two maps.
- Enclosed seas and coasts are as coarse as the source, a quarter of a degree, thinned to half a degree for the arrows.
