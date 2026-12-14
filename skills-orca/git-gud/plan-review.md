# git-gud: Plan and One Review

Read when starting stage 2, right after the spec is approved and committed.

## 2. Plan and One Review

Write a separate implementation plan, saved to `docs/superpowers/plans/YYYY-MM-DD-<topic>.md` and linking to the approved spec. Assume the builder is skilled but knows nothing about this codebase and sees only its own task.

**Header:** goal (one sentence), architecture (2–3 sentences), tech stack, and the spec path.

**`## Global Constraints`:** the spec's project-wide rules (versions, naming, exact values, forbidden patterns), copied verbatim. A builder sees only its own task, so a rule that lives only in the spec is a rule it never sees.

**File map before tasks:** every file to create or modify and what it is responsible for. Files that change together live together; follow the codebase's existing patterns.

**Tasks:** bite-sized, each with exact file paths and its own **Interfaces** block:

- **Consumes:** what it uses from earlier tasks, with exact names and types.
- **Produces:** what later tasks rely on, with exact names, signatures and types.

Each task follows TDD in 2–5 minute steps: write the failing test, run it and see it fail, write the minimal code, run it and see it pass, commit. Steps carry real code and exact commands with expected output. No placeholders: no "TBD", "add error handling", "similar to Task N" or a step that says what to do without showing how.

**`## Gates`:** declared test commands, copied into worker prompts and run by `scripts/check-bead.sh`.

- `full:` one command for the whole suite, e.g. `cd backend && uv run pytest -q`.
- One row per task: `Task N: <targeted pytest command> | owns: <comma-separated paths from the file map>`. The command must select that task's tests (file paths or `-k`), never the whole suite, and must run with `-q` or default output so pytest prints its summary line.

A task without a gate row is a plan gap. Non-Python work names its own command, which must print a pytest-style `N passed` summary or be reported as a tests-that-only-read gap.

**`## Review Focus`:** the likeliest failure inputs that tests do not cover yet (empty input, boundaries, malformed data, concurrency, partial failure). Each one gets a test added to the task that owns that code.

**Self-review**, fixed inline before the reviewer runs:

1. **Spec coverage:** every spec requirement maps to a task.
2. **Placeholder and step scan:** every step lets the builder write exactly one reasonable thing; a line that decides nothing is a gap.
3. **Name and type consistency:** names, signatures and types match across tasks and their Interfaces.
4. **Review Focus coverage:** each listed input has a test in its owning task.
5. **Proportion:** the plan's size fits the work; cut steps nobody needs.
6. **Gates:** every task has a targeted gate row whose `owns:` list matches its file map rows; run each command once with `--collect-only -q` and fix any that collect zero tests (new test files count once the task creates them).

No execution-approach handoff: git-gud always continues to beads.

The plan MUST contain a `## Blast Radius` section, built from repository evidence (grep/LSP for callers, importers, subclasses, serializers, API clients, migrations, config, tests) before tasks are written. One row per changed symbol, schema, route, config key or shared file:

| Changed | Dependents found (file:line) | Handling |
|---|---|---|
| `fn/table/route` | every caller or consumer | `Task N` edits it · `Task N` adds a regression test · unaffected because <evidence> |

Every dependent ends in a task or an evidenced "unaffected". A dependent needing edits joins the ownership map like any other file.

Create one fresh independent Pi reviewer from the plan-review routing row (`routing.md`). Use this calibrated prompt verbatim, substituting paths; do not turn it into an adversarial attack:

```
You are a plan document reviewer. Verify this plan is complete and ready for implementation.

**Plan to review:** [PLAN_FILE_PATH]
**Spec for reference:** [SPEC_FILE_PATH]

## What to Check

Completeness (TODOs, placeholders, missing steps) · Spec Alignment (covers every
requirement, no scope creep) · Task Decomposition (clear boundaries, actionable
steps) · Buildability (could an engineer follow this without getting stuck?) ·
Gates (every task has a targeted pytest command that selects its own tests,
and an owns: list matching the file map) ·
Blast Radius (spot-check the changed symbols: a caller, consumer or contract the
plan's Blast Radius section misses, or an "unaffected" claim without evidence,
is an Issue)

## Calibration

**Only flag issues that would cause real problems during implementation.**
An implementer building the wrong thing or getting stuck is an issue.
Minor wording, stylistic preferences, and "nice to have" suggestions are not.

Approve unless there are serious gaps — missing requirements from the spec,
contradictory steps, placeholder content, or tasks so vague they can't be acted on.

## Also return a file-ownership map — BOTH halves are required

1. Tasks writing the same file with no dependency chaining them.
2. Tasks writing disjoint files, which MUST stay unblocked and run in parallel.

A fully serial chain is a FAILED review, not a safe one. Target shape: several
independent heads (one file owner each) feeding a chain only where a file is
genuinely shared.

## Output Format

**Status:** Approved | Issues Found

**Issues:** [Task X]: [issue] - [why it matters]

**File ownership:** collisions: ... | must-parallel: ...

**Recommendations (advisory, do not block approval):** ...
```

Exactly one reviewer and one round. Fix **Issues** inline before creating beads, including missing requirements. **Recommendations** are advisory: drop or report them, never implement them as extra scope. No second plan review and no human gate. An unusable review is a blocker, not permission to invent approval or reset the budget.
