# LIB-095 — Split the reference docs by subsystem

| Field | Value |
|-------|-------|
| ID | LIB-095 |
| Status | complete |
| Created | 2026-12-29 |
| Completed | 2026-12-29 |

## Objective

`docs/IMPLEMENTATION.md` (about 33k tokens) and `docs/VISUAL_VERIFICATION.md` (about 18k) had to be read or paged through for any task. Split them so a session reads only the subsystem it is changing.

## Scope

**In** — moving sections into per-subsystem files, short index pages at the original paths, repointed references, repair of links broken by the LIB-094 file move.

**Out** — rewriting or re-verifying the moved text; the specs; `ARCHITECTURE.md`; `FUTURE_FEATURES.md`.

## Approach

`docs/IMPLEMENTATION.md` and `docs/VISUAL_VERIFICATION.md` stay at their paths, so existing links keep working. Sections moved verbatim to `docs/implementation/` (10 files) and `docs/verification/` (6 files); only heading levels, section numbers, and relative link prefixes changed. The implementation index maps the old section numbers to files, because completed work items cite them and are not rewritten. Cross-cutting material (areas requiring care, module map, verification procedure, general checklist) stays in the index pages.

## Acceptance criteria

- No content lost in the move.
- `AGENTS.md` routes each kind of task to the file it needs.
- No broken relative links outside archived planning documents.

## Completion record

**Summary** — the two entry pages are about 2.4k and 2.5k tokens. Subsystem files run from 0.7k to 6.8k.

**Verification** — a script compared every non-empty line of the old documents with the new set: 12 lines differ, all deliberate rewording of introductions and section references. A link and anchor check over all tracked Markdown found no broken link in any file this split created or edited. It also found links to `DEVELOPMENT_LOG.md` left broken by LIB-094, now repaired. `./dev check` was not run: no source, test, or configuration file changed.

**Visual** — not applicable; documentation only.

**Discovered, not done** — archived documents in `docs/history/` that predate LIB-094 contain relative links written for their original locations. They are left as archived.
