# LIB-098 — Committed visual baselines in the completion gate

| Field | Value |
|-------|-------|
| ID | LIB-098 |
| Status | proposed |
| Created | 2026-12-29 |
| Completed | |

## Objective

Commit a screenshot of every DEV scenario and compare against them in `./dev check`, so a change that moves pixels it should not fails the gate instead of passing unnoticed.

## Scope

**In** — the committed baselines, the comparison in `./dev check`, a command to accept intended changes, and the procedure.

**Out** — new scenarios; interaction captures; judging whether a difference is good, which stays with whoever reads the image.

## Acceptance criteria

- `./dev check` fails when a scenario's pixels differ from its baseline, when a scenario has no baseline, and when a baseline has no scenario.
- A failure names the scenario and leaves the new capture and a diff image to look at.
- Accepting an intended change is one explicit command, never a side effect of the gate.
- Unchanged source passes repeatedly.
