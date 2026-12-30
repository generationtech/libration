# Development workflow

This document owns how Libration work is defined, executed, verified, and closed.

Current development state lives only in [`docs/STATE.md`](STATE.md). Who decides what is in [`AGENTS.md`](../AGENTS.md).

The workflow is built for an AI agent working without a human in the loop for individual steps. Its purpose is that work can be interrupted at any point and resumed by a session that knows nothing but the repository, and that every claim of completion is backed by something that was actually run or actually looked at.

## Work items

Work lives in `docs/work/LIB-###-slug.md`, on one ascending identifier sequence. Copy [`docs/work/TEMPLATE.md`](work/TEMPLATE.md).

A work item is required for any change to product behaviour, rendered output, persisted configuration, architecture, or the development process. Typo fixes, comment corrections, and link repairs need none.

Size an item so it changes one architectural area and can be verified as a unit. Split direction that spans several areas into several items and list them in `docs/STATE.md` in the order they will be done.

### Lifecycle

```
proposed → active → complete
```

Also valid: `blocked`, `abandoned`.

- **proposed** — written down, not started. The agent proposes freely: follow-ups it discovers, and the breakdown of direction the human has given.
- **active** — being executed. The agent activates an item when it falls inside the direction the human has set. Exactly one item is active at a time.
- **complete** — acceptance criteria met and the definition of done satisfied.
- **blocked** — cannot proceed; `docs/STATE.md` says what on.
- **abandoned** — will not be done; the item says why.

Items LIB-001 through LIB-093 were written under an earlier, human-gated workflow. Their status fields, approval fields, and completion records are historical and are left as written. Investigation items from that period still marked `proposed` are closed; their outcomes are recorded in the items that implemented them.

### Scope

The active item owns its scope. Work discovered along the way is recorded under **Discovered, not done** on that item and, if it is worth doing, becomes a new `proposed` item. It is never silently absorbed.

If the work turns out to need something the item did not anticipate — a new model, a persisted-configuration change, an invariant that has to move — say so on the item, decide, and record the decision (an ADR if it is durable). That is a reason to think, not a reason to stop.

## `docs/STATE.md`

A snapshot, not a log. About 40 lines.

It owns: overall status, the active item and its next concrete step, the queue of proposed items in intended order, the last completed item, blockers, known failing verification, and anything waiting on the human.

| Status | Meaning |
|--------|---------|
| `ACTIVE` | A work item is being executed |
| `BLOCKED` | Work cannot proceed |
| `IDLE` | Nothing active; the queue or the human supplies the next item |

Update it when an item is activated, when the next step changes in a way a resuming session would need, and when an item closes. Never append history, embed the roadmap, or duplicate architecture here.

## Definition of done

Every work item:

1. `./dev check` passes — type-check of `src` and `tools`, the full Vitest suite, the production build, every scenario against its committed baseline, and the frame budget.
2. If the change can alter rendered output, visual verification per [`docs/VISUAL_VERIFICATION.md`](VISUAL_VERIFICATION.md) has been done and the captures have actually been looked at.
3. The document that owns any changed truth is updated — and only that document.
4. The work item's completion record is filled in with real evidence.
5. `docs/STATE.md` is updated.
6. The work is committed and pushed.

Run the narrowest relevant tests while iterating (`./dev test <path>`). They are iteration aids, not a substitute for the gate.

A documentation-only change needs steps 3–6 only.

## Evidence

The completion record states the commands actually run and their actual summary results, what was visually inspected and what was seen, and a **Not verified** line.

1. "Expected to pass" is not "passed."
2. If a command was not run, say so.
3. "Looks fine" is not visual evidence. Name the scenario, what was inspected, and what was observed.
4. Never hide a pre-existing failure, and never call a new failure pre-existing without evidence.

Keep it short. Evidence is a few lines of facts, not a narrative.

## Known-failure ratchet

Known failures are enumerated in `docs/STATE.md`, each with the item that will remove it. The list may shrink. A work item that introduces a failure not on the list is not complete; adding to the list is a decision for the human.

## Commits

Git history is the chronology of the project; there is no separate development log. (The log kept through LIB-093 is archived at [`docs/history/DEVELOPMENT_LOG-2026-08.md`](history/DEVELOPMENT_LOG-2026-08.md).)

- One commit per intent: each distinct thing the work set out to do gets its own commit, made as soon as it is done and verified. A work item is usually one intent; a long item may be several. Do not batch unrelated intents into one commit, and do not leave finished work uncommitted.
- Push each commit to `origin/claude-era` immediately after making it. The remote is the backup and the human's window into progress.
- Each commit leaves `./dev check` passing.
- Subject in the existing style: `type(area): summary`, for example `feat(scene): add ISS as a trackable map target`. Reference the item id in the body.
- Never force-push. Tagging and releases are the human's to authorise.

### Branches

| Branch | Role |
|--------|------|
| `claude-era` | All current development. Every commit goes here and is pushed to `origin/claude-era`. |
| `cursor-era` | Fixed marker of the last commit of the earlier Cursor-based, human-gated process (`bee96ba`, LIB-093). Never committed to. |
| `main` | Left at that same commit. Not committed to, merged into, or moved unless the human says so. |

If a session finds a different branch checked out, switch to `claude-era` before doing anything else. `./dev shot --ref cursor-era` captures the pre-transition rendering for comparison.

## Completion transaction

1. Satisfy the acceptance criteria.
2. Run the definition of done.
3. Fill the completion record; set the item to `complete`.
4. Update `docs/STATE.md`: last completed, next item or `IDLE`.
5. Commit and push.
6. Activate the next queued item if it is inside the human's direction; otherwise report and stop.
