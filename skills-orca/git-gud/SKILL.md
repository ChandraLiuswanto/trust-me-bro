---
name: git-gud
description: Use when Pi runs inside Orca with SoL-Pi installed and the user hands over a vague or underspecified feature for autonomous, end-to-end delivery, especially long-running work likely to create large observations or context pressure.
---
# Git-Gud (Orca)

Turn a rough idea into verified code with one spec-approval gate, autonomous execution, and bounded independent review. Integration remains the user's decision.

**Pipeline:** Brainstorm → approved spec → plan → one plan review → parallel beads → final review → at most one fix/re-review cycle → integration menu and WAIT.

Use for underspecified features the user wants delivered whole. For trivial fixes, use systematic-debugging and TDD; for user-led work, use brainstorming. An existing spec/plan permits starting later only when the spec has passed the approval gate below.

## Files and Stages

This skill is split. **Before acting in a stage, `read` its file** (same directory as this SKILL.md). Spec approval, worktree choice, context recovery and finish are in this file.

The split files are part of this skill and carry its full authority: where another loaded skill (`pi-agents`, `brainstorming`, `systematic-debugging`, `verification-before-completion`) differs, the git-gud file wins. When a stage needs commands, write the actual commands from its file; do not substitute `--help` discovery.

| Stage / event | Read first |
|---|---|
| 1. Spec and approval; picking the worktree | `spec.md` and this file |
| Launching, reusing or re-routing any worker or reviewer | `routing.md` |
| 2. Plan, Blast Radius, the one plan review | `plan-review.md` and `routing.md` |
| 3. Any `bd` command, dispatching lanes, the done-check | `beads.md` |
| An Orca escalation with a stopReason; a silent, stuck or missing worker; the user says stop/replace a worker | `workers.md` |
| 4. Final review, re-review, Minor fixes | `final-review.md` |
| 5. Finish and cleanup | `finish.md`, this file and `beads.md` |

When you initialize `update_plan` after approval, start each step's goal with the file to read, e.g. "Read plan-review.md, routing.md: plan + one review", "Read beads.md: create beads, dispatch lanes", "Read beads.md, workers.md: implementation until done-check passes", "Read final-review.md: final review", "Read finish.md: finish, integration menu, wait". After compaction, re-read the in-progress step's file before acting.

**Hard rules (the files give the full procedure):**

- Before the exact `lgtm`/`LGTM` reply, the only thing created is the uncommitted spec file in the current checkout (section 1).
- The spec's `Status:` line and `## Status History` stay current at every transition (section 1).
- Workers: Pi on `fedora/` models only, via `worker-start --agent pi --model fedora/<m> --effort <e>` (Orca owns and releases them). Never `terminal create` + `worker-start --terminal`: those workers are never released and linger as dead `retained`/`unverifiable` entries.
- Never replace a worker without a confirmed `worker-stop`; silence is not a stopReason; never poll. Reviewers are never replaced.
- Every bead carries this run's unique label; never `bd init` on an error other than "No active beads workspace found"; done means every labelled bead is `closed` (`bd list -l "$L" --exclude-label gg-finding --all -n 0 --json`), not counting `gg-finding` follow-ups.
- One plan review, one final review, at most one re-review. Minor fixes after it: at most 3, ≤20 lines each, ≤60 total.
- Never push, merge or choose integration for the user.

## Delegation and Worktree

**REQUIRED SUB-SKILL: `pi-agents`** for every worker and reviewer. It owns launch, model selection, context delivery and completion handling. Delegate only through Orca orchestration workers (`orca orchestration worker-start`). Never use `pi -p`/`pi --mode rpc` subprocesses or generic Pi `Agent`/`SubagentWorkflow`. If Orca orchestration or a required workflow capability is unavailable, report a blocker instead of quietly substituting another tool.

Record the pipeline worktree (see Pipeline Worktree) by its ID and absolute checkout path, following the Same-Worktree Pipelines contract in `pi-agents`. Every `worker-start` passes `--worktree path:<pipeline path>`. Never use `new-child`/`new-top-level` per stage or bead. This overrides delegated skills' isolation defaults unless the user explicitly requests otherwise. Serialize overlapping edits, shared-output builds and Git mutations; freeze reviewed files during review. Preserve existing work. For legacy multi-worktree runs, report the mismatch and agree on safe consolidation before launching editors; never discard changes to enforce placement.

## Pipeline Worktree

The pipeline never runs in a checkout on the default branch (`main`, `master`, or the target of `origin/HEAD`). Only after the spec gate opens (section 1), run `git branch --show-current` and pick exactly one row, judging "simple" from the approved spec:

| Current checkout | Pipeline worktree |
|---|---|
| Default branch, change not simple | Create one: `orca worktree create --name <topic> --branch gg/<topic> --base-branch <default> --json`. Record its worktree ID and absolute path. |
| Non-default branch | The current worktree. |
| Default branch, change simple | The current checkout. Record `simple: <reason>` in plan decisions. |

**Simple** means all of the following: one task, at most two files, no schema/migration/route/public-contract change, and no parallel workers. Anything else counts as not simple.

Running `git switch -c` inside the default-branch checkout does not meet this rule, because the user's checkout must stay on its branch. Write the spec, plan, beads and every commit inside the pipeline worktree, and run your own commands there (`git -C <path>`, `cd <path> &&`). Create the worktree once per pipeline, never per stage or bead.

## Context Recovery

- Retrieve needed packed-output pages with `obs_recall` instead of rerunning commands to recover omitted output.
- After compaction, restore ownership, pending turns, processed completions and verification state from the plan, roster and repository evidence. Resume the existing work rather than restart; verify side effects before retrying.
- After an Orca restart or a fresh coordinator, read before acting: `git -C <P> status` and `git -C <P> log main..HEAD`, `orca orchestration run-use --id <run>`, `worker-list --run <run>`, `worker-show`/`worker-read --dispatch <id>` per roster entry, `inbox --terminal run:<run> --limit 50 --full`, and the bead done-check (`beads.md`). Retry only dispatches proven stopped or failed (see `workers.md`).

## 1. Spec and Approval

Read `spec.md` and follow it through the self-review, with requirements, success criteria and edge cases. Do not add independent spec-hardening reviewers.

**Only the spec file is created before approval.** Write it in the current checkout (usually `main`/`master`) at `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, leave it **uncommitted**, show the full spec in chat and ask for approval there. Until the gate opens, the only other state you change is `update_plan`: no other files (not even `.scratch`), no git-exclude edits, no `git add`, commits, branches, worktrees, beads, terminals or workers. The commit happens only after approval, in the pipeline worktree.

**Spec status header.** The spec starts with a status line directly under its title and ends with a history section. Timestamps come from `date '+%Y-%m-%d %H:%M %Z'`; never invent them.

```markdown
# <Topic> Design

**Status:** Waiting approval (since 2025-06-01 14:05 WIB)

...spec body...

## Status History

- 2025-06-01 13:40 WIB: Draft
- 2025-06-01 14:05 WIB: Waiting approval
```

Statuses: `Draft` → `Waiting approval` → `Approved` → `Done`, plus `Blocked: <reason>` at any point. On every transition, rewrite the `Status:` line (with the new time) and append one history line; never edit or delete earlier history lines. Transitions:

- First presented in chat: `Waiting approval`. Feedback instead of `lgtm`: append `Revised: <one-line change>`, then `Waiting approval` again when re-presented.
- Exact `lgtm`: `Approved` (after-approval step 2).
- Stopping for a blocker (below, or a review blocker): `Blocked: <reason>`; when work resumes, append `Unblocked` and restore the previous status. Commit these updates in the pipeline worktree.
- Final review passed and the integration menu is about to be shown: `Done` (section 5), committed.

| Excuse | Reality |
|---|---|
| "Writing the spec in a worktree is not building" | A worktree, branch or commit before approval is work done ahead of the gate. Pre-approval, the spec lives only in the current checkout. |
| "The user said get everything ready while they're away" | Ready means the spec in chat. The gate opens only on the approval reply. |

**The gate** opens only when the **entire trimmed reply** to the latest presented spec is exactly **`lgtm`** or **`LGTM`**. Anything else is feedback: other spellings (“Lgtm”), “approved”, “looks good”, “no cap”, “not lgtm”, “lgtm but rename X”, “Lgtm, ship it”. Address it, re-present the spec, and say that a reply of exactly `lgtm` starts the run. A keyword in the initial request pre-approves nothing.

**After approval**, in order:

1. Pick the pipeline worktree (Pipeline Worktree above). Then name the Orca run: `orca orchestration run-create --objective "gg: <topic>" --json`; record its run ID in plan decisions. Later `worker-start` calls join this bound run; otherwise Orca names it after the first task (e.g. "Plan review").
2. If P is not the current checkout, `mv` the uncommitted spec into `<P>/docs/superpowers/specs/` (same filename) so the user's checkout is left clean. Set status `Approved` (section 1 header rules) and commit the spec in P. The implementation plan is a separate later file.
3. Show the remaining stages once and say: “No further human approval gates before integration; blockers still stop execution.”

Then initialize the complete active `update_plan`; keep one step in progress and record concise evidence at phase/bead boundaries. Run without plan approval, breakdown confirmation or progress check-ins. Stop only for an unresolvable blocker, genuine spec ambiguity, unavailable required capabilities, or the review blockers below. This autonomy does **not** authorize integration.

## 5. Finish and Wait

Before presenting integration options, run `orca orchestration worker-list --json` and `worker-release --dispatch <id> --json` any roster worker still listed open (kept-open advisors, or one whose automatic release has not happened yet). Never close your own `$ORCA_TERMINAL_HANDLE`. Record the releases in plan progress. Leftover `retained`/`unverifiable` rows from workers launched in self-created terminals are cosmetic and covered in `pi-agents` (never run `orchestration reset` unprompted).

**Cleanup after integration** (when the user asks): close only finished beads, by explicit ID; leave open or blocked ones open. Remove the pipeline worktree and its merged local branch together with `orca worktree rm --worktree path:<P> --delete-branch --json` (from outside P). If the result shows the branch kept, try `git -C <source checkout> branch -d gg/<topic>`; `-d` refuses unmerged work, so if it refuses too, keep the branch and tell the user. Never force-delete with `git branch -D`. A remote branch is deleted only on the user's explicit request.

Before the summary, set the spec status to `Done` and commit it in P.

Give a concise summary of commits, tests and results, review outcomes/rounds, unresolved findings (each `<bead-id> -> <issue URL>`, from `final-review.md` **Unresolved Findings**) and blockers. Any session can reconcile finding beads with their GitHub issues by running `scripts/sync-findings.sh <checkout>` from this skill's directory. Mention relevant routing substitutions or limitations. No fixed report template is required; do not hide failures behind a success summary.

Read `finish.md`: verify tests, detect the environment and confirm the base branch. Present its four options (merge + cleanup + push / PR + cleanup / start the app in this worktree and edit / keep the worktree), then **STOP and wait for the user's choice**. Execute only the chosen option; selecting merge or PR authorizes its push and cleanup. Follow `finish.md` for PR cleanup: preserve unmerged branches. Spec approval and “no further gates” authorize implementation, not merging, touching the base branch or choosing integration for the user.
