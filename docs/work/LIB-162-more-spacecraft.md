# LIB-162 — More spacecraft

| Field | Value |
|-------|-------|
| ID | LIB-162 |
| Status | complete |
| Created | 2027-01-01 |

## Objective

The map shows one spacecraft, the International Space Station. The owner asked for more: China's space station Tiangong, the Hubble telescope, and groups of satellites, each with the area it can be seen from.

## Scope

**In**

- Tiangong and Hubble, always named, with their path over the next orbit.
- Groups, each with its switch and color: bright satellites, navigation, weather, amateur radio.
- The area a satellite can be seen from: of Tiangong, Hubble, and the satellite that was clicked; or of all; or of none. The same area for the ISS, as a setting.
- A card for a clicked satellite, which goes along with it: what it is, height, speed, sunlight or shadow, how far it can be seen.
- Following Tiangong and Hubble, as the ISS.

**Out**

- When a satellite passes over a pin, and whether it will be bright.
- How many navigation satellites are above a place.
- Starlink and other groups of thousands.
- A card for the ISS.

## Approach

CelesTrak, the source for the ISS, also gives whole groups. It counts requests, so each group is asked for only while it is on, every 6 hours, and never twice in 2 hours, also after a reload or an error. Since July 2026 new objects have catalogue numbers that its two-line format cannot hold, so the groups are read as CSV.

An archive per group stands behind the lifecycle host and holds the orbits; the layer moves them to the time shown with SGP4. Orbits are good for days, not months: a satellite is shown only near the time its orbit was measured, and the settings say so when none is.

## Acceptance criteria

- Tiangong and Hubble are where other trackers put them.
- Only what is on is asked for.
- Areas are right over a pole and across the edge of the map.
- At a time too far away to know, nothing is drawn and the settings say why.
- The pictures of the ISS do not change unless its new setting is on.
- The gate passes.

## Completion record

**Built.** The layer Satellites, off by default, under Space objects: Tiangong, Hubble, and weather, navigation, amateur radio, and bright satellites, with areas for the main ones, all, or none. A card that goes along with the clicked satellite. Tiangong and Hubble under Target. The ISS has the setting Show visibility area, off by default. Why it is so: [ADR 0063](../decisions/0063-satellites-only-while-their-orbits-are-good.md).

**Evidence, 2027-01-01 and 2027-01-02**

- Gate, run in its parts: type-check clean; 3,991 tests pass; build passes; 53 of 53 baselines match, two of them new (`satellites`, `satellites-all`), so the pictures of the ISS did not change; frame budget 6 of 6.
- Places at 2027-01-01 18:00 UTC against other trackers: the ISS, as read from the group of bright satellites, 0.1 km from wheretheiss.at; Hubble 3 km from tle.ivanstanojevic.me, at the same height.
- Looked at: both scenarios, the settings, the cards of Tiangong and GOES 19, an area over the South Pole and one across the edge of the map, following Tiangong, the area of the ISS.
- Tests cover one request for a group at most in two hours, also after a reload and a refusal, that groups that are off are not asked for, and that nothing is drawn too far from the measurement.
- With every group and all areas on (`satellites-all`), a frame takes 22.5 ms of work (median), 3.9 of them for drawing the satellites.
- Live, with CelesTrak, 2027-01-02 04:12 UTC: each of the six files was asked for once and answered with between 1 and 156 orbits (0.4 to 23 KB). Switching the layer off and on, and a reload, asked for nothing. All groups, Tiangong, and Hubble were on the map.

**Not verified**

- Tiangong against another tracker from the same orbit. The one asked used a predicted orbit dated 2027-01-05, four days ahead, and was 125 km away.
