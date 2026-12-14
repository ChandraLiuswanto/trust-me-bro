# Git-Gud Final-Review Findings as GitHub Issues Design

**Status:** Approved (since 2026-12-14 14:46 WIB)

## Intent

When a git-gud run ends, the review findings it leaves unfixed get lost: they appear once in the chat summary and nowhere else. Chandra wants them tracked as GitHub issues, so the GitHub issue list holds real follow-up work. Today GitHub holds either nothing or, after the bulk `bd github sync --push-only` done on 2026-12-14, hundreds of closed per-task beads that nobody reads. Pipeline task beads stay in bd only. GitHub gets just the bugs and findings the final review produced and the run did not fix.

## Goals

- Every unresolved final-review finding becomes one GitHub issue in the project's GitHub repo and one open bd bead that links to it, so bd and GitHub agree.
- This happens automatically inside the git-gud pipeline, with no extra approval gate.
- It applies to both host copies of git-gud: `skills-orca/git-gud/` and `skills-paseo/git-gud/`.
- When a finding is solved, in this run or a later session, its bead and its GitHub issue are both closed with a pointer to the fixing commit. (Chandra's.)

## Non-goals

- Mirroring pipeline task beads to GitHub, or changing how workers get work (`bd ready --assignee`, claim, coordinator closes).
- General GitHub-to-bd sync. The only back-sync is open/closed state of `gg-finding` beads and their issues (see Resolving Findings).
- Filing base-red tests (tests that already failed before the run) or `FINDING:` unplanned-change notes from `check-bead.sh`. Those stay in the summary as today.
- Removing the issues already pushed on 2026-12-14 or the `github.repository` bd config set on six projects.

## Anti-goals

- No GitHub issue for a finding the run fixed (including Minor fixes under the cap).
- No duplicate issues when the finish step is repeated (for example after option 3, "Start the app and edit", the menu is shown again).
- A missing remote or missing `gh` auth must never block integration or fail the run.

## What Counts as an Unresolved Finding

Taken from the final review and the optional re-review, in the existing `VERDICT/FINDINGS` format (`final-review.md`):

1. **Critical/Important findings still present after the re-review.** The run already stops here for the user. File them at that stop, before reporting the blocker.
2. **Minor findings not fixed.** Every Minor finding outside the three capped fixes becomes a "report note" today. File each one at finish.
3. **Initial Critical/Important findings fixed by fix beads and cleared in the re-review are resolved.** Do not file them.

A finding the reviewer drops in the re-review counts as resolved. A finding the coordinator judges invalid is still filed, with that judgement added to the body. Chandra closes it on GitHub, and the coordinator does not silently discard reviewer output.

## Resolving Findings (Chandra's requirement; mechanism is my proposal)

A finding can be solved by a later git-gud run, by an ordinary session, or by Chandra on GitHub. Three hooks cover this:

1. **Spec stage of every git-gud run:** run `bd list -l gg-finding --status open -n 0 --json` in the project. If the request touches any open finding (same files or same behaviour), name it to the user and, when it is in scope, list it in the spec under `## Resolves` with its bead ID and issue URL. The finding's fix then gets its own task and test like any requirement.
2. **Finish of that run** (after final review passes, before the menu): for each bead in `## Resolves`, the final reviewer's verdict must not repeat the finding. Then `bd close <id> --reason "Fixed in <commit> (<run label>)"` and `gh issue close <url> --comment "Fixed in <commit> on <branch>, git-gud run <label>."`. If the re-review still reports it, leave both open.
3. **Reconcile sweep, at the start of every git-gud finish and runnable on demand:** for every `gg-finding` bead (`--all`) with an `external_ref`, compare states with `gh issue view <url> --json state`. A closed bead with an open issue gets `gh issue close` with the bead's close reason as the comment. An open bead with a closed issue gets `bd close --reason "Closed on GitHub: <url>"`. This picks up fixes made in ordinary sessions (someone ran `bd close`) or by hand on GitHub. Ship it as `skills-*/git-gud/scripts/sync-findings.sh <checkout>`, and mention it in each `SKILL.md` so any session can run it.

The issue is closed only after the fix is committed on the pipeline branch. If Chandra later picks "Keep the worktree" and never merges, the issue is still closed, with the branch named in the comment. (My call: the finding is solved in code. Reopening is one click if the branch is abandoned.)

## Approaches Considered

- **A. Per-bead mirror (`bd github sync --push-only`) of all pipeline beads.** Tried on 2026-12-14. It produced mostly already-closed task issues, and the two-way variant erased bead assignees on talos (worker handles are not GitHub users). Rejected: noise, and nothing reads it.
- **B. One issue per run with a task checklist.** Offered earlier and declined. Chandra wants issues only for bugs and findings.
- **C. One issue per unresolved finding, created with `gh issue create`, plus a matching open bead with `--external-ref` set to the issue URL. Chosen.** It is small, uses tools the pipeline already relies on (`gh` for PRs in `finish.md`, `bd`), and does not depend on `bd github` sync config being present.

`bd github push` for the single new bead was considered instead of `gh`. It was rejected because it requires per-repo `github.repository` config and a `GITHUB_TOKEN` export, and fails differently per project. (My call.)

## Design (my proposals unless marked as Chandra's)

- Scope: final-review bugs and findings only. (Chandra's.)
- Both Orca and Paseo copies. (Chandra's.)
- **Where:** a new section in each `final-review.md` ("Unresolved findings") holding the procedure, with one-line hooks: in `final-review.md`'s "remaining Critical/Important after re-review" route, and in `finish.md` before the integration menu (after the spec is set to `Done`). Each host's `SKILL.md` section 5 summary line says the summary lists the issue URLs.
- **Bead:** `bd create "<severity>: <short finding>" -t bug -p <0 Critical | 1 Important | 3 Minor> -l "$L" -l gg-finding --description "<body>" --silent`. It carries the run label, so the existing done-check must exclude `gg-finding` beads (they are follow-ups, open by design). Update the done-check wording in both `beads.md` copies accordingly.
- **Issue:** in `<P>`, `gh issue create --title "<same title>" --label git-gud --body "<body>"`. Create the `git-gud` label first if missing (`gh label create git-gud --force`). Then `bd update <bead> --external-ref <issue URL>`.
- **Body:** severity; `file:line`; the reviewer's text verbatim; the coordinator's note if any; the run label; the spec path; the branch and HEAD commit; "Found in git-gud final review (round N)". Never paste secrets or `.env` values. If the finding quotes one, write `[redacted]`.
- **Idempotence:** before creating, list `bd list -l "$L" -l gg-finding --all -n 0 --json`. A finding whose title already exists is skipped. A bead without an `external_ref` gets the issue created and linked (this recovers a half-finished earlier attempt).
- **No GitHub:** if `git -C <P> remote get-url origin` is not a github.com URL, or `gh auth status` fails, or issues are disabled, create only the beads and state "GitHub issues skipped: <reason>" in the summary.
- **Summary:** the finish summary lists each finding as `<bead-id> → <issue URL>` (or "bead only").

## Left to the Builder

The exact wording and placement inside each file, the helper script if one is cleaner than inline commands (for example `skills-*/git-gud/scripts/file-findings.sh`, shared logic in both hosts), and test scenarios in `tests/git-gud/`.

## Constraints

- Orca and Paseo copies differ in worker plumbing. The new procedure text must be identical in both `final-review.md` files apart from host-specific lines, which this change does not add.
- `skills-*/git-gud/` edits follow existing style: imperative, exact commands, no `--help` discovery.
- Never push or merge, as before. Creating issues is allowed without asking, because it is part of reporting and not integration.

## Success Criteria

1. Both `final-review.md` files contain the unresolved-findings procedure, and `cmp` shows that section identical across hosts.
2. Both `finish.md` copies invoke it before the integration menu. Both `final-review.md` "remaining Critical/Important" routes invoke it before stopping.
3. Both `beads.md` done-checks exclude `gg-finding` beads.
4. In a dry scenario on a scratch GitHub-less repo, the procedure creates beads only and reports the skip reason.
5. In a scenario with one resolved Important finding and two unfixed Minor findings, exactly two beads and two issues are created, each bead's `external_ref` equals its issue URL, and repeating the procedure creates nothing new.
6. Both `spec.md` copies tell the coordinator to check open `gg-finding` beads and add a `## Resolves` section when one is in scope. Both `finish.md` copies close resolved beads and their issues with the commit in the comment.
7. `sync-findings.sh` on a scenario with one closed bead and open issue, plus one open bead and closed issue, ends with both pairs closed, and a second run changes nothing. Without GitHub access it exits 0 and prints the skip reason.
8. Existing `tests/git-gud` scenarios still pass.

## Edge Cases

- Final review PASS with no findings: nothing filed, and the summary says "no unresolved findings".
- Reviewer output missing or inconsistent: already a blocker. File nothing, because there is no trustworthy finding list.
- `gh issue create` fails mid-list: keep created beads, report which failed. A rerun fills the gaps through the idempotence rule.
- The run stops Blocked, then Chandra fixes and resumes: the filed issues remain. The coordinator closes the matching bead with `bd close` and the issue with `gh issue close` only when a later re-review clears it.
- A `gg-finding` bead whose issue was deleted on GitHub (`gh issue view` returns not found): the sweep leaves the bead as is and reports it.
- A finding solved without a commit (judged not a bug): close the bead with that reason and the sweep closes the issue with the same text.
- Simple run in the default-branch checkout: same procedure, using that checkout as `<P>`.

## Status History

- 2026-12-14 14:44 WIB: Draft
- 2026-12-14 14:46 WIB: Waiting approval
- 2026-12-14 14:46 WIB: Revised: close findings' beads and issues when solved, in this run or a later session
- 2026-12-14 14:46 WIB: Waiting approval
- 2026-12-14 14:46 WIB: Approved
- 2026-12-14 15:35 WIB: Done. Merged to main; findings filed as #50-#53.
