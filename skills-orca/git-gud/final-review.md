# git-gud: Bounded Final Review

Read before requesting the final review and when routing its verdict.

## 4. Bounded Final Review

**Total budget: one plan review, one final review, at most one final re-review.** No stronger-model gate or additional deep pass. Reuse/replacement never resets this budget.

Use one suitable independent Pi reviewer from the final-review routing row (`routing.md`), preferably the plan reviewer; create only if none qualifies. Supply the spec/plan paths, diff/base reference and test evidence. Review the whole implementation against the spec for correctness, code quality, regressions/tests and security/edge cases in one verdict. Freeze reviewed files until it returns. Record scope, reviewer, revision, verdict and rounds used.

Final review and optional re-review name their scope and return:

```
VERDICT: PASS | FAIL
FINDINGS:
- [Critical|Important|Minor] <file:line> — <what is wrong, evidence>
(or: - none)
```

Critical or Important findings force FAIL; Minor findings do not block. A missing or inconsistent verdict is a blocker: report and stop for the user's decision. Do not automatically request clarification, replace the reviewer, add rounds or silently assume PASS.

Route valid results mechanically:

- **Initial Critical/Important findings:** create fix beads, link coupled dependencies, and dispatch to original owners with green tests and task commits. Send the **same reviewer one follow-up** with `send --to dispatch:<last review dispatch>` (it reopens the reviewer's session), carrying finding/fix deltas and affected invariants; broaden scope for cross-cutting changes.
- **Remaining or new Critical/Important findings after that re-review:** file them under **Unresolved Findings** below, then report unresolved blockers and stop for the user. No further autonomous fix/review cycle; integration is not ready.
- **Minor findings:** these fixes land after the last review, so they are capped. Fix at most **3** Minor findings, each **≤20 changed lines** and **≤60 lines in total** (insertions + deletions from `git diff --numstat`). Each fix gets its own commit with the full suite passing. List them in the summary under **Unreviewed changes** (finding → commit, “not independently reviewed”). Every other Minor finding becomes a report note and is filed at finish under **Unresolved Findings**. No splitting a fix to fit the cap, and no additional review round for nits. Critical/Important findings never go here.
- **Clean pass:** proceed to Finish, without another gate.

## Unresolved Findings

A finding the run leaves unfixed becomes one open bead and one GitHub issue, so the follow-up is tracked in both. Unresolved means a Critical/Important finding still reported after the re-review, or a Minor finding outside the three capped fixes. A finding the re-review cleared, or one fixed under the Minor cap, is resolved: never file it. A finding you judge invalid is still filed, with your judgement as its note; the user closes it.

Write one line per unresolved finding to `$(git -C <P> rev-parse --absolute-git-dir)/gg-findings-$L.tsv` (inside the git dir, so never committed; in a linked worktree `<P>/.git` is a file): `severity<TAB>file:line<TAB>reviewer text verbatim<TAB>your note or empty`, severity `Critical`, `Important` or `Minor`. Replace any secret or `.env` value with `[redacted]`. Then run, with `<skill dir>` the directory holding this file:

    <skill dir>/scripts/file-findings.sh <P> "$L" <spec path> <review round> "$(git -C <P> rev-parse --absolute-git-dir)/gg-findings-$L.tsv"

It prints `<bead-id> -> <issue URL>` per finding, or `bead only (<reason>)` when the project has no GitHub origin, `gh` is not authenticated or issues are disabled. Put those lines in the summary. Rerunning is safe: it skips findings already filed and links any bead still missing its issue, so after a `FAILED` line rerun once and report what still fails. No unresolved findings: file nothing and say "no unresolved findings".

A filed finding that a later re-review clears (a resumed run) is closed in both places: `bd close <id> --reason "Fixed in <commit> (<run label>)"` and `gh issue close <url> --comment "Fixed in <commit> on <branch>, git-gud run <label>."`.
