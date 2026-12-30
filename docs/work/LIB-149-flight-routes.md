# LIB-149 — Flight routes

| Field | Value |
|-------|-------|
| ID | LIB-149 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

Show which cities airlines fly between.

## Scope

**In** — a scene layer with the great circles between airports that had flights in 2019, thinned to a choice of how many, and the names of the largest airports.

**Out** — live aircraft, tracks as flown, schedules, numbers of flights (the source has none), airlines.

## Approach

Pairs of airports come from the origin-destination statistics of the GAIA inventory (Teoh et al., 2023, CC BY 4.0), which holds the pairs with at least 50 flights in 2019. Positions of airports come from OurAirports (public domain). The bundled file holds airports and pairs only; the app works out the great circles when it loads them. As the source has no flight counts, routes are ranked by how many others their airports have. The map credits the source and gives the year.

## Acceptance criteria

- Every pair shown is in the source, and both its airports are where OurAirports has them.
- The credit is on the map when the layer is on, clear of the credits of other layers.
- The world can still be read under the most routes that can be chosen, and the frame budget holds.
- Every existing baseline is unchanged.
