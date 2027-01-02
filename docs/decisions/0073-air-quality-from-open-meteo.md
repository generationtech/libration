# ADR 0073 — Air quality is read for places from Open-Meteo

Status: accepted (2027-01-02, [LIB-173](../work/LIB-173-air-quality.md)).

## Context

The Copernicus Atmosphere Monitoring Service (CAMS) computes how clean the air is, for the whole world every 0.4° and for Europe every 0.1°. Its own files need an account and a reader. Open-Meteo serves the same values to a browser without an account, for a list of places, as the index of the United States and that of Europe, with a part for each pollutant. The data are CC BY 4.0. The free service is for non-commercial use, up to 600 calls a minute and 10,000 a day; a place counts as one call for up to two weeks. Its server logs keep the places asked for up to 90 days.

## Decision

- The layer shows **places, not a picture of the world**: 200 great cities, each at least 250 km from the others, and the pins that are on, 40 at most.
- All parts of **both indices are asked at once**, in steps of three hours and slots of two weeks. Another scale, the reason, and most changes of the time need no new request.
- Cities and pins have **an archive each**, so that a new pin does not ask for the cities again.
- **Pins are sent rounded to a tenth of a degree**, as fine as the finest model, and only while the layer is on. The settings say that they are sent.
- The index is the highest of its parts, and that part is the reason. The index of the United States ends at 500, so a higher number is written as 500+.
- The number always stands in its mark, so that color is never the only sign.
- The settings say that the numbers are computed, not measured, and are no health warning.
- Before August 2022 only Europe has values, so only places there are asked for.

## Consequences

- The app asks one more host, `air-quality-api.open-meteo.com`.
- A screen that shows the present asks for the cities and pins every six hours, some 900 calls a day. Three screens that start within the same minute behind one address can pass the limit of a minute; what was refused is asked for again, and the status says so.
- A site that earns money needs a paid plan of Open-Meteo, or must leave the layer out.
- Near a source of smoke or a busy street the air can be much worse than the number, which stands for an area 10 to 40 km wide.
- A picture of the world needs another source ([`LAYERS.md`](../LAYERS.md#air)).
