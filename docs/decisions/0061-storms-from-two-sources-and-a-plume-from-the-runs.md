# ADR 0061 — Storms come from two sources, and the plume is counted from the runs of a model

Status: accepted (2027-01-01). Extends [ADR 0059](0059-every-third-party-thing-is-in-one-register.md).

## Context

The owner wants tropical storms with their past and their possible futures, for the whole world and without an account. No one source has both. The U.S. centers publish model guidance for the Atlantic and eastern Pacific only, and not in a way a browser may read. GDACS, run by the European Commission and the United Nations, gathers the bulletins of all warning centers. ECMWF publishes the storm tracks of its ensemble, 51 runs for every ocean, under CC BY 4.0. Both answer browsers, and both keep their past.

GDACS's terms do not say plainly what may be done with its data. The owner approved it on 2027-01-01.

## Decision

- **GDACS says what is known**: positions, winds, and the official forecast. **ECMWF says what may come**: the runs. They are matched by place and time, never by name, since the two name storms differently.
- **Runs are ECMWF's only.** One ensemble whose members are equally likely can be counted. A mix of models, as on the news, cannot: its lines are not equally good, and the mix differs by ocean.
- **The plume is a count, not a drawing**: for each place, the share of the 51 runs whose storm passes within 120 km of it in the days chosen. That is the measure ECMWF itself uses. There is no separate cone.
- **A storm that may form** is one the model numbers from 70 on. It is shown when at least a fifth of the runs make it a tropical storm, and only if it starts in the tropics, since the same list holds winter storms.
- **A past time shows what was known then**: the bulletin and the run of that time. What the storm did afterwards is a separate line that can be turned off.
- **The runs are read in the browser** from ECMWF's BUFR file by a decoder for that one template. It refuses anything else.
- Files come from ECMWF's mirror at Google, which answers more readily than its others.

## Consequences

- Winds in the runs are too low for strong storms, because the model's grid is coarse. So runs are drawn in one color, and strength is colored only where it was measured or officially forecast.
- Runs begin in 2023 and GDACS in 2013. Before, parts of the picture are missing, and the status says which.
- If ECMWF changes its template the runs disappear, and the status says so. The storms stay.
- Before 2013, and for time that runs too fast to fetch, tracks since 1980 come from a file in the app, cut from NOAA's IBTrACS ([LIB-159](../work/LIB-159-past-storms.md)). It has no forecasts, and the credit and status say that it is the source.
- GDACS passes on bulletins some hours late. Between bulletins a storm is where its forecast puts it.
