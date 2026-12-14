# git-gud: Finish

Read at stage 5, after final review passes. Integration is the user's decision: present the menu, then wait.

## 1. Verify Tests

Run the plan's `full:` gate on the tree you are about to integrate. It is green when pytest exits 0, or when every failing test ID is on `<P>/.git/gg-base-red-$L.txt`; report base-red tests separately as pre-existing. Zero tests collected or no pytest summary line is a failure. If it fails, report the failures and stop. No menu until the gate is green.

Then check scope:

```bash
git -C <P> status --porcelain          # must be empty: nothing left uncommitted
git -C <P> diff --name-only $BASE..HEAD # every path must be in the plan's file map or an already reported FINDING
```

A dirty tree is a failure: commit it under its bead or report it. A changed path in neither list goes in the final report as an unplanned change.

## 2. Detect the Environment

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)
git symbolic-ref -q HEAD   # fails on a detached HEAD
```

`GIT_DIR` differing from `GIT_COMMON` means you are in a linked worktree. If `git symbolic-ref -q HEAD` prints a ref, you are on a named branch; if it fails, the HEAD is detached.

## 3. Confirm the Target

Use `main` and `origin/main` unless the user explicitly named another target. Confirm the target checkout and origin URL before proceeding. If the target is missing or conflicts with the pipeline's recorded base, ask rather than guessing. Substitute the confirmed target in the menu and commands below.

## Before the Menu: Findings

Run these in P, in order, every time before the menu is shown (all three are safe to repeat), with `<skill dir>` the directory holding this file:

1. `<skill dir>/scripts/sync-findings.sh <P>`: closes the GitHub issue of every closed `gg-finding` bead and the bead of every closed issue, across all runs. Report the lines it prints.
2. For each bead under the spec's `## Resolves` whose finding the final review and re-review did not report again: `bd close <id> --reason "Fixed in <commit> (<run label>)"`, then `gh issue close <url> --comment "Fixed in <commit> on <branch>, git-gud run <label>."`, with `<commit>` the commit that fixed it. Skip the `gh` call when the bead has no issue URL. A finding still reported stays open in both; say so.
3. File this run's unresolved findings as `final-review.md` **Unresolved Findings** describes, and list each `<bead-id> -> <issue URL>` in the summary.

## 4. Present the Menu

Use `ask_user` to present these four choices:

1. Merge to main, clean up the worktree, then push to origin/main
2. Push and create a PR, then clean up the worktree
3. Start the app in this worktree and edit something
4. Keep the worktree as-is

Then STOP and wait. Selecting option 1 or 2 explicitly authorizes its push and cleanup; spec approval alone does not. On a detached HEAD, create a named feature branch at the current commit before executing either integration option, so the work remains recoverable.

## 5. Execute Only the Chosen Option

**Merge, clean up, then push.** Confirm the feature work is committed and both checkouts are clean. From the target checkout (not the feature worktree):

```bash
git checkout main
git merge <feature>
<full test command>
```

Do not run `git pull`. If the merge or tests fail, stop and leave the branch and worktree in place. If the pipeline already used the target checkout for a simple change, skip the self-merge and never remove that checkout.

After the merged result passes, verify the feature tip is contained in local main, then clean up under section 6. Only after cleanup succeeds (or is inapplicable because this is the user's checkout), push from the target checkout:

```bash
git push origin main:main
git ls-remote origin refs/heads/main
```

Verify the remote tip matches local main. Never force-push. If the push is rejected, stop and report that the merged commits remain on local main even though the feature worktree has been removed.

**Create a PR, then clean up.** Confirm the feature work is committed, then:

```bash
git push -u origin <feature>
```

Open the PR against main with the forge CLI (for example `gh pr create`), following the repo's PR template. Verify the remote feature tip matches the local tip and the PR exists, then report its URL and clean up under section 6. If push or PR creation fails, keep the worktree. Keep both local and remote feature branches while the PR is unmerged; never force-push.

**Start the app and edit something.** Keep the existing worktree and branch. Read the project's run instructions and inspect existing processes; reuse an app already running from this worktree, or start its documented dev command with this worktree as the working directory. Use the process tool and its readiness notifications, not a shell background job or polling. Follow the host's service/port rules; do not replace an unrelated server. Report the preview URL after readiness is confirmed, then use `ask_user` to ask what to edit. Make requested edits in this same worktree. After edits, rerun verification and the applicable review before presenting this menu again. If startup fails, report the error and keep the worktree. Do not merge, push or clean up under this option.

**Keep the worktree as-is.** Report the branch name (or detached commit) and absolute worktree path. Do not merge, push, start the app or clean up.

## 6. Cleanup

There is no discard option. Cleanup is part of options 1 and 2 only. Follow SKILL.md section 5 ("Cleanup after integration") for the host-specific procedure, with these safeguards:

- Remove only the pipeline's disposable linked worktree, never the user's source checkout. If it is not disposable, keep it and explain why cleanup does not apply.
- Confirm there are no uncommitted or untracked user files. Stop only processes belonging to this worktree before removal. Never force-remove a worktree that refuses removal; report the blocker and preserve its files.
- After a merge, verify the feature tip is contained in the target branch before removing the worktree or deleting the merged local branch.
- After PR creation, verified remote preservation replaces the merge requirement for worktree removal only. Keep the unmerged local branch: on Orca omit `--delete-branch`; on Paseo skip `git branch -d`. Never delete the PR's remote branch.
- Verify the final worktree list and report anything retained. Close only finished beads and preserve unrelated work.
