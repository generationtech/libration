# LIB-169 — Lightning

| Field | Value |
|-------|-------|
| ID | LIB-169 |
| Status | complete |
| Created | 2027-01-02 |
| Completed | 2027-01-02 |

## Objective

Show where lightning struck in the half hour before the time shown, now and as far back as open sources go.

## Scope

**In**

- Lightning as bolts that grow with its amount and fade with age, from a satellite of EUMETSAT and from NOAA's network on the ground.
- Its color, how solid it is, a status line with the time of each source, and credits.

**Out**

- Single flashes, and bolts that flicker: the sources do not say when within five or fifteen minutes a flash was.
- A card on click.
- The past over the Americas from NOAA's satellites, whose files need a reader.

## Approach

[ADR 0070](../decisions/0070-lightning-from-two-services-that-each-see-part-of-the-world.md). A worker reads the pictures of both services back into places and strengths. The archive of any other layer does the rest, for the present too. The addresses of map services, until now a part of the clouds in true colors, moved to a file of their own that both layers use.

## Acceptance criteria

- Off by default, with settings and a status line that says from when each part is, and where nothing is known.
- Dense storms stay readable on the whole world, and show more when zoomed in.
- Playback up to 1 h/s shows lightning nearly all the time, and asks for nothing where the layer is not shown.
- The gate passes, with a scenario and a baseline.

## Completion record

**Built.** The layer Lightning, off by default, with its settings and status under Layers → Weather.

**Evidence, 2027-01-02**

- Gate, run in its parts: type-check clean; 4,351 tests in 493 files pass; build passes; 67 of 67 baselines match, one of them new (`lightning`); frame budget 8 of 8. The scenario takes 3.4 ms of work a frame (median).
- Live, in the container. Now: 3.4 s after switching on, 0.38 MB, "up to 05:20 UTC" from the satellite and "up to 05:15 UTC" from the network, at 05:34. 10 July 2025, 15:00: 4.2 s, 0.39 MB, the satellite alone, and the status says why. 1 May 2025 and 2028: the status says why there is none, and nothing is asked for.
- Playback: 1 min/s with a new picture every 5 s, no gap. After the change below, 10 min/s had no gap in the last run of 30 s once the first had come, and all its requests were answered. 1 h/s had one gap of 2.7 s soon after the start, then none. 6 h/s is not shown, and asks for nothing.
- Looked at: the scenario on the whole world and zoomed into Africa, and the settings beside the live map.

**Changed on the way**

- At first one reading stood for 15 minutes at 10 min/s, and for an hour at 1 h/s. One reading takes about three seconds, so the map was often empty at the first speed and nearly always at the second. They stand for one and for four hours now.
- The glow was one flat disc with a hard edge. It is four fainter ones in each other.

**Not verified**

- The layer on the wall display.
- What is shown when one of the services is down, except in tests.

**Known limits**

- 10 to 25 minutes late at best.
- When a service is slow, fast playback can have gaps of a few seconds. They show no lightning, and the status says that it loads.
- None is known over India, Thailand, Sumatra, the south of Australia, New Zealand, and Chile. At past times there is only the satellite's part, from the eastern Americas to the Middle East.
- The two sources measure amounts in ways that cannot be compared.

**Left for later:** the past over the Americas, and a card on click ([`LAYERS.md`](../LAYERS.md)).
