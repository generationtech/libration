# LIB-098 — Committed visual baselines in the completion gate

| Field | Value |
|-------|-------|
| ID | LIB-098 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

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

## Completion record

**Summary** — 27 baselines at 1920×1080 in `tools/visual/baselines/` (35 MB, lossless WebP, about 30% smaller than PNG). `./dev baselines check` compares exact pixels and is the last step of `./dev check`; `./dev baselines update` accepts intended changes. The gate never writes a baseline.

Changes to the shared harness, which also affect `./dev shot`: a frame counts as settled after 1.5 s without change (before: two equal screenshots in a row); the text caret is hidden, so a focused field can settle; each parallel job has its own browser; captures are decoded by ImageMagick outside the Node process. `pngDiff.ts` now compares decoded images only.

**Verification**

- `./dev check` on unchanged source: passed twice, baselines 27/27 both times. A separate `./dev baselines check` before them: 27/27 in 48 s. The first full gate took 89 s.
- `./dev check` with one pixel altered in the `terminator` baseline, the `night` baseline removed, and an extra `not-a-scenario` baseline: exit 1, naming exactly those three (`1 px … box 700,500 1x1`, `no baseline`, `baseline has no scenario`); the other 25 matched. Captures and the diff image were written. The files were restored and their checksum matched.
- `./dev shot --compare`: two captures of `terminator` and `night` identical; `terminator` with the Config panel open reported as different.

**Visual** — all 27 baselines were looked at on a reduced contact sheet, `baseline` and `milky-way` also at full size: expected scenario, map, chrome, and panels in each.

**Not verified** — whether another CPU or host renders the same pixels; all runs were on the development host.
