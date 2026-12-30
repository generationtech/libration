# LIB-096 — Vitest 5 upgrade

| Field | Value |
|-------|-------|
| ID | LIB-096 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

Move the test runner from Vitest 3 to Vitest 5, clearing the audit advisories recorded in LIB-094 that have no fix on the Vitest 3 line. The first of three items in phase 1 (regression safety net).

## Scope

**In** — the `vitest` dev dependency, and whatever test or configuration changes the two major versions require.

**Out** — other major upgrades (Vite 8, happy-dom 21); any change to `src/` product code; any weakened or removed assertion.

## Acceptance criteria

- The same 286 files and 2875 tests run and pass as on Vitest 3.2.7.
- `./dev check` passes.
- No audit advisory remains that is fixed by Vitest 5.

## Completion record

**Summary** — `vitest` `^3.2.4` → `^5.1.2` (3.2.7 → 5.1.2 installed). No test, configuration, or `src/` change was needed. Vite, happy-dom, and Playwright versions did not move. `.vitest/`, the runner's new artifact directory, is git-ignored.

**Verification**

- Before: `vitest run` on 3.2.7, 286 files / 2875 tests passed.
- After: `vitest run` on 5.1.2, 286 files / 2875 tests passed. The list of test files and the test count of each are identical between the two runs.
- `tsc` clean for `src` and `tools`; `vite build` succeeded. These are the steps of `./dev check`, run side by side as separate commands rather than through `./dev check` itself.
- `npm audit`: the Vitest, `@vitest/mocker`, and tinypool advisories are gone. One remains (happy-dom, below).

**Visual** — not applicable; no runtime dependency or source changed.

**Discovered, not done** — `npm audit` reports happy-dom <= 21.0.3 (high), fixed only in the next major, 21. It is a test-only DOM and parses no untrusted HTML here.
