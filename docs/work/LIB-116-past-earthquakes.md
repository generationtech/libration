# LIB-116 — Past earthquakes

| Field | Value |
|-------|-------|
| ID | LIB-116 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

Show the earthquakes of the time on screen, from the USGS catalogue. Builds the archive path the ISS and cloud items reuse. Part of phase 6.

## Acceptance criteria

- Earthquakes appear at any past time, from the same provider as the live feed.
- Live behaviour is unchanged.
- A time with no data says so.
- No request is made from a frame, in a DEV scenario, or faster than the provider allows.
