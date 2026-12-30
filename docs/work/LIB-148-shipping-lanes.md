# LIB-148 — Shipping lanes

| Field | Value |
|-------|-------|
| ID | LIB-148 |
| Status | active |
| Created | 2026-12-30 |
| Completed | |

## Objective

Show the ways ships take between the great ports.

## Scope

**In** — a scene layer with the shortest ways by sea between major ports, wider where more of them run together, and the names of the straits and canals they pass.

**Out** — live ships, measured traffic, schedules, weather routing.

## Approach

The ready-made lane datasets have no licence, or several that contradict each other, so none is used. A tool computes the lanes from the public-domain coastlines and ports of Natural Earth: a shortest-path search over a grid of the sea, with the Suez and Panama canals open. The result is bundled as an Earth map file. The layer says that these are shortest ways by sea, not traffic.

## Acceptance criteria

- No lane crosses land except at the two canals.
- Europe to East Asia passes Gibraltar, Suez, Bab-el-Mandeb, and Malacca.
- Every existing baseline is unchanged.
