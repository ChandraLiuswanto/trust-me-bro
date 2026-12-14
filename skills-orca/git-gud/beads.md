# git-gud: Beads and Parallel Implementation

Read before any `bd` command and before deciding the run is done.

## 3. Beads and Parallel Implementation

Inside the recorded checkout (run every bd call as `cd <P> && bd …`; `bd -C` fails before a database exists):

```bash
cd <P>
out=$(bd where 2>&1); rc=$?
# rc=0: reuse the database. Never re-init: a second init prints "Aborting." and exits 0.
# Output contains "No active beads workspace found": bd init --stealth --non-interactive
# Anything else (connection refused, permission, …): blocker. Report it; do not init.
L="gg:<topic>-$(date +%Y%m%d%H%M)-$(openssl rand -hex 2)"   # this run's label; record it in plan decisions
A=$(bd create "Task A" -l "$L" --silent)
B=$(bd create "Task B" -l "$L" --silent)
bd dep "$A" --blocks "$B"  # B waits for A
```

**Base gate, before the first dispatch:** record `BASE=$(git -C <P> rev-parse HEAD)` in plan decisions, then run the plan's `full:` gate once. Save the IDs of tests that already fail (`grep -E '^(FAILED|ERROR) ' | awk '{print $2}'`) to `<P>/.git/gg-base-red-$L.txt` (inside `.git`, so it is never committed). Report the count to the user; base-red tests never block a bead and are not the worker's to fix. Zero tests collected or a crash on base is a blocker: report it before dispatch.

Every bead this run creates (tasks, fixes, cleanup) carries `-l "$L"`. Write the literal label into worker specs; workers do not have `$L`. The database may already hold beads from earlier runs; filter by `$L`, never by topic alone. In a worktree, the database lives in the main checkout's `.beads/`, so removing the worktree does not delete beads.

Never use `--deps "blocks:A"`: that direction is reversed; the typed dependency is `blocked-by:A`. Build dependencies from the reviewed ownership map. Disjoint-file tasks remain unblocked; shared-file writers chain. Uncertainty about a specific pair may justify one dependency, not serializing the whole graph. If the first `bd ready` yields one bead despite several independent new-file tasks, fix over-serialization before dispatch.

Reuse owners and **do not launch per-bead reviewers**. Dispatch independent ready lanes concurrently; blocked chains advance as blockers close. Each worker prompt requires:

- Check live task ownership and dependencies. The actor ID is the worker's handle: the `terminal` field of the `worker-start` JSON (`structworker_…`, stable across follow-ups), `$ORCA_TERMINAL_HANDLE` inside the worker. The coordinator assigns with `bd update "$ID" --assignee "<handle>"`. The worker takes only assigned ready work: `bd ready --assignee "$ORCA_TERMINAL_HANDLE" --json` lists it. Then claim one ID with `bd --actor "$ORCA_TERMINAL_HANDLE" update "$ID" --claim --json`. `ready --claim` cannot be combined with `--assignee`. If nothing is ready, wait; never take another owner's fix or bypass blockers.
- (Coordinator) Paste the bead's full task text from the plan into the prompt (with Global Constraints and its Interfaces), not a pointer to go read the plan.
- Do the bead yourself: never start helpers, other workers or reviewers. Review comes only from the coordinator's final review.
- When the task is unclear or blocked, report `NEEDS_CONTEXT` or `BLOCKED` with the exact question instead of guessing.
- (Coordinator) Paste the task's gate row verbatim: its targeted command and `owns:` list.
- Follow TDD: write the failing test, watch it fail, write the minimal code, watch it pass. Run the task's gate command exactly as given and commit each bead separately once green. Start every commit subject with the bead ID: `<bead-id>: <summary>`. Per-task commits remain the history; never squash them during autopilot.
- Stage only explicit task paths; never `git add -A` or `git add .` in the shared worktree. Serialize Git mutations. On `index.lock`, wait and retry; never delete it.
- Never push, pull, fetch or rebase.
- Message the coordinator mid-turn only for a blocker or a fact another lane needs now (`orca orchestration ask` for a blocker, or `orca orchestration send --type escalation` for a fact another lane needs); never for progress, commit notices or review requests. Everything else goes in the `worker_done` body, which Orca's injected preamble requires.
- Do not close the bead; the coordinator closes it after re-running the gate. End `worker_done` with three lines: `Gate: <exact command>`, `Exit: <code>`, `Summary: <pytest summary line, e.g. 5 passed in 1.2s>`, plus the commit hash. A gate that collected zero tests is not green.

**Heartbeat:** Right after the first lanes are dispatched, start one timer with the `process` tool: name `git-gud-heartbeat`, command `while true; do sleep 270; echo HEARTBEAT; done`, notify `onSuccess: ignore` and `logMatches: [{pattern: "HEARTBEAT", repeat: true, on: "turn"}]`. 270 s stays inside the 5-minute prompt-cache window. On a heartbeat turn, do one read-only check: status counts from `cd <P> && bd list -l "$L" --all -n 0 --json` and `orca orchestration worker-show` for each live worker. Report one line only if something changed since the last check, then end the turn. A heartbeat never nudges, stops or re-dispatches a worker; it is not a stopReason. Stop it with `process stop` when the done-check passes or the run goes `Blocked:`.

**Bead check (coordinator, after every `worker_done`):** run

```bash
~/trust-me-bro/skills-orca/git-gud/scripts/check-bead.sh <P> <bead-id> <claimed N passed> "<owns list>" "<gate command>" <P>/.git/gg-base-red-$L.txt
```

Exit 0: `cd <P> && bd close <bead-id>`. Exit 1: send the script output to the same worker with `send --to dispatch:<id>`; it fixes and reports again. Two failed checks on one bead go to the user. `FINDING:` lines (a file outside the task's `owns:` list) never block; collect them for final review. The exception: if a `FINDING:` path is in the `owns:` list of another bead that is still open, do not close yet. In the shared worktree that may be the other lane's unfinished edit committed by the wrong worker; ask both workers which edit it is before closing either bead.

Shared worktree: the gate sees other lanes' uncommitted edits. If the re-run fails in a test that imports a file another open bead owns, wait for that bead and re-run once before blaming the worker.

**Coordinator:** Record each `worker_done` in the run roster. Batch routine passes into one summary at the end of the phase instead of replying to each completion. Surface failures and blockers promptly. In the summary, distinguish tests that ran from checks that only read files.

**Done-check** before final review: `cd <P> && bd list -l "$L" --exclude-label gg-finding --all -n 0 --json`. The run is done only when every bead in it is `closed`. Beads labelled `gg-finding` are follow-ups for unresolved findings, open by design; they never count. An open, in_progress, blocked or deferred bead means it is not done. An empty `bd ready` never means done: it hides in_progress and blocked beads, and a plain `bd list` hides closed beads and stops at 50 rows. Tests attached to an edit prove only that command's scope; still perform the prescribed targeted and broad verification. Do not close blocked or failing work merely to reach final review.
