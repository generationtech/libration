# LIB-149 — Flight routes

| Field | Value |
|-------|-------|
| ID | LIB-149 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show which cities airlines fly between.

## Scope

**In** — a scene layer with the great circles between airports that had flights in 2019, thinned to a choice of how many, and the names of the largest airports.

**Out** — live aircraft, tracks as flown, schedules, numbers of flights (the source has none), airlines.

## Approach

Pairs of airports come from the origin-destination statistics of the GAIA inventory (Teoh et al., 2023, CC BY 4.0), which holds the pairs with at least 50 flights in 2019. Positions of airports come from OurAirports (public domain). The bundled file holds airports and pairs only; the app works out the great circles when it loads them. As the source has no flight counts, airports are ranked by how many others they have flights to and how far they are from a better one, with one airport to a city. The map credits the source and gives the year.

## Acceptance criteria

- Every pair shown is in the source, and both its airports are where OurAirports has them.
- The credit is on the map when the layer is on, clear of the credits of other layers.
- The world can still be read under the most routes that can be chosen, and the frame budget holds.
- Every existing baseline is unchanged.

## Completion record

- `tools/earth/prepareFlightRoutes.ts` packs 180 airports and the 4009 pairs among them into `flight-routes.bin` (39 KB). `src/core/flightRoutes.ts` bends the routes once the map loads, about 0.1 s. The layer is off by default, under Places and routes, with a choice of 55, 110, or 180 airports.
- Airports are ranked by how many others they have flights to, less when near a better one. By links alone the map was all Europe, North America, and China; by distance alone London was missing.
- Of 2233 airports in the source, 5 small ones are not in OurAirports under any code tried, and are left out. None would be among the 180.
- With city labels on, those name the cities, so that no city is named twice. Names of other layers can still overlap (queued).
- Type-check, build, and 3490 tests pass. In the gate run one old test failed, which compares two times of a few milliseconds; the whole suite passed when run again. The 41 earlier baselines are unchanged; `flight-routes` is new. Frame budget 5/5. The layer takes 2.2 ms a frame, 3.6 at Many.
