# git-gud: Finish

Read at stage 5, after final review passes. Integration is the user's decision: present the menu, then wait.

## 1. Verify Tests

Run the project's full test suite on the tree you are about to integrate. If it fails, report the failures and stop. No menu until the suite is green.

## 2. Detect the Environment

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)
git symbolic-ref -q HEAD   # fails on a detached HEAD
```

`GIT_DIR` differing from `GIT_COMMON` means you are in a linked worktree. If `git symbolic-ref -q HEAD` prints a ref, you are on a named branch; if it fails, the HEAD is detached.

## 3. Find the Base Branch

Use the base branch the pipeline worktree was created from (the default branch, unless the user named another). Ask the user only if it is unknown. Merging into the wrong base is expensive to undo.

## 4. Present the Menu

On a named branch, present exactly:

```
1. Merge back to <base> locally
2. Push and create a Pull Request
3. Keep the branch as-is
```

On a detached HEAD, present exactly:

```
1. Push as new branch and create a Pull Request
2. Keep as-is
```

Then STOP and wait for the user's choice.

## 5. Execute Only the Chosen Option

**Merge locally.** From the main checkout (not the worktree):

```bash
git checkout <base>
git merge <feature>
<full test command>
```

Do not run `git pull`. Run the full suite on the merged result. If it fails, stop and leave the branch and worktree in place; the merge is local and recoverable.

**Push and create a Pull Request.** Push only on the user's explicit command:

```bash
git push -u origin <feature>
# detached HEAD: git push origin HEAD:refs/heads/<new>
```

Then open the PR against `<base>` with the forge CLI (for example `gh pr create`), following the repo's PR template if there is one, and report the PR URL. Never force-push; a rejected push means the remote moved, so investigate and tell the user.

**Keep as-is.** Report the branch name and the worktree path.

## 6. Cleanup

There is no discard option. Cleanup follows SKILL.md section 5 ("Cleanup after integration"). Never force-remove a worktree that refuses removal; show the user its uncommitted files instead.
