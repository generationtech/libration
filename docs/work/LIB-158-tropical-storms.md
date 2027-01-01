# LIB-158 — Tropical storms, where they came from, and where they may go

| Field | Value |
|-------|-------|
| ID | LIB-158 |
| Status | complete |
| Created | 2027-01-01 |
| Completed | 2027-01-01 |

## Objective

The owner asked on 2027-01-01 for a layer of tropical storms, hurricanes, and typhoons: each storm's path so far, its official forecast, the many paths the models see for it, and a plume of how likely each place is to be hit. Left to the agent: which models, and what else the layer shows.

## Scope

**In**

- Every storm in the world at the time shown: a turning symbol in the color of its strength, its name, its path so far, and how far its strong winds reach.
- The official forecast as a dashed line, and on past dates what the storm then did.
- The paths of the 51 runs of ECMWF's ensemble, and a plume: the share of the runs that bring the storm near each place.
- Storms that do not exist yet but that many runs form.
- The same for a past time, as it was known then, and for a time up to ten days ahead.
- A Config section, a status line, the clicked-place card, credits, a recorded scenario, tests.

**Out**

- A cone of uncertainty: the plume says the same from real runs, and says more.
- Storms before the sources begin. Proposed as LIB-159.
- Warnings. The layer says that it is none.

## Approach

[ADR 0061](../decisions/0061-storms-from-two-sources-and-a-plume-from-the-runs.md). Two archives on the lifecycle host, GDACS for storms and ECMWF for runs, both followed in the present too, as volcanoes are (ADR 0055). `src/core` joins them into one picture at an instant; the layer hands that to the render plan. Nothing is fetched while the layer is off.

## Acceptance criteria

- With the layer on, the present shows every storm GDACS lists, or says that there is none.
- At 7 December 2026 it shows Bertrand with path, forecast, runs, and plume; in October 2024, Milton.
- Storms across 180° draw without a seam.
- The gate passes, with a new baseline that was looked at.

## Completion record

Built as planned. Beyond the request: storms that may form, with their chance; what a past storm did after the time shown; the reach of the wind; a card for the clicked storm.

Checked:

- Full gate on the final tree, with a new baseline `tropical-storms` that was looked at.
- Live against both sources: 1 January 2027 (no storm, one that may form), 7 December 2026 (Bertrand), 8 April 2026 (Maila; Vaianu near 180°, no seam), 7 November 2013 (Haiyan), 1 January 2000 (none, and why). No page errors. A past time takes about 4 to 7 seconds to load.
- Plan and draw take about 1 ms a frame in the scenario.

The gate found that a public server's content security policy would have blocked both sources. Fixed in `tools/server/securityHeaders.ts`.

Not verified: a storm that is active now, since there was none; the layer behind the production server.

Found, not done: the glow is strong over light shallow water; possible paths can be thinned if that bothers on the wall.
