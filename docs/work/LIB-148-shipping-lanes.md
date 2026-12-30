# LIB-148 — Shipping lanes

| Field | Value |
|-------|-------|
| ID | LIB-148 |
| Status | complete |
| Created | 2026-12-30 |
| Completed | 2026-12-30 |

## Objective

Show the ways ships take between the great ports.

## Scope

**In** — a scene layer with the shortest ways by sea between major ports, wider where more of them run together, and the names of the straits and canals they pass.

**Out** — live ships, measured traffic, schedules, weather routing.

## Approach

The ready-made lane datasets have no licence, or several that contradict each other, so none is used. A tool computes the lanes from the public-domain coastlines of Natural Earth and our own list of ports and trades: a shortest-path search over a grid of the sea, with canals and narrow straits given by hand. The result is bundled as an Earth map file. The layer says that these are shortest ways by sea, not traffic.

## Acceptance criteria

- At the scale of the map, no lane crosses land except at the two canals.
- Europe to East Asia passes Gibraltar, Suez, Bab-el-Mandeb, and Malacca.
- Every existing baseline is unchanged.

## Completion record

- `tools/earth/shippingLanesLib.ts` finds shortest ways by sea on a globe, `shippingTrades.ts` lists 42 ports, 144 trades, and the canals and straits, and `prepareShippingLanes.ts` writes `shipping-lanes.bin` (8 KB). The layer is off by default, under Places and routes.
- Type-check, build, and 3477 tests pass. The 40 earlier baselines are unchanged; `shipping-lanes` is new. Frame budget 5/5.
- Lengths against published port distances, twelve pairs: within 3 %, but Sydney–Auckland was 9 % short, because it reached Auckland from the wrong coast. An approach by hand corrects that.
- Lengths against a grid of 0.15 degrees, all 144 trades: this found the Sunda, Gaspar, and Lombok straits and the one at Cape Malea closed, now open. The most left over is Odesa–Piraeus, 7.5 % longer than need be; most are within 3 %.
- Against the full coastline, lanes cross land at the canals. Elsewhere they touch it for up to some 30 km in narrow straits, at approaches to ports, and at islets.
- The trades are our own choice of large ports. The width of a lane says how many of them use it, not how many ships.
