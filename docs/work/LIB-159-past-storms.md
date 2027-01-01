# LIB-159 — Past tropical storms since 1980

| Field | Value |
|-------|-------|
| ID | LIB-159 |
| Status | complete |
| Created | 2027-01-01 |
| Completed | 2027-01-01 |

## Objective

[LIB-158](LIB-158-tropical-storms.md) shows storms back to 2013 and not when time runs fast. The owner asked for each storm's own historical track, and past storms were proposed as the next step. Any storm since 1980 should show, and a whole season should play in a minute.

## Scope

**In**

- Every storm since 1980 that reached 34 knots, from a file that comes with the app, cut from NOAA's IBTrACS.
- That file for times before 2013 at any speed, and up to the end of 2025 when time runs faster than 30 min/s.
- Its credit, its entry in the register, its status line, tests.

**Out**

- Forecasts and possible paths for those times. None are on record.
- Years before 1980, when satellites missed storms.
- A map of where storms have passed. An idea in [FUTURE_FEATURES](../FUTURE_FEATURES.md#tropical-storms).

## Approach

Only the columns that U.S. agencies filled in, since those of other agencies have terms of their own. A place every six hours, as steps of a tenth of a degree, and the wind in knots. The storm archive chooses between the file and GDACS when it plans what to load, so nothing after it changes ([ADR 0061](../decisions/0061-storms-from-two-sources-and-a-plume-from-the-runs.md)).

## Acceptance criteria

- At 28 August 2005, 18:00 UTC, Katrina is at category 5 in the Gulf of Mexico, with its path and what it did next.
- A season plays at 1 day/s and at 1 week/s without gaps.
- Nothing is downloaded from another site for these times.
- The gate passes.

## Completion record

Built as planned: 3,995 storms with 110,938 places in 203 KB.

Checked:

- Full gate on the final code: 3,877 tests, 49 baselines unchanged, frame budget 6 of 6.
- In the browser: Katrina at category 5 on 28 August 2005 at 18:00 UTC, with path, outcome, and card; Andrew, Lester, and Polly in the status on 24 August 1992; still pictures of the 2005 season while it played at 1 day/s and 1 week/s. No page errors.
- The numbers of storms a year are likely ones, and 2010 is the lowest, as is known.

The first look in the browser showed no storms, though the tests passed: in development React mounts twice, and the second lifecycle host was made without the record. Both are now made from the same function in `App.tsx`.

Not verified: every moment of a playing season, only pictures from it; the layer behind the production server.

About one storm in ten is missing, since the U.S. agencies have no track for it.
