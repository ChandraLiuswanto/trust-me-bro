# Standalone Git-Gud Implementation Plan

> **For workers:** run this plan through git-gud's beads (one bead per task). Do your bead yourself; never start helpers, workers or reviewers. Steps use checkbox (`- [ ]`) syntax.

**Goal:** git-gud (Orca and Paseo) and three shared skills carry every rule they need, so the obra/superpowers package can be uninstalled.

**Architecture:** Distil the used parts of superpowers into new git-gud stage files (`spec.md`, `finish.md`) and into `plan-review.md`/`beads.md`; rewrite `brainstorming`, `systematic-debugging` and `verification-before-completion` as SKILL.md-only skills in `skills/`; freeze the old brainstorming text as a test fixture so the scenario harness's control arm stays fair; then uninstall superpowers with a rollback.

**Tech stack:** Markdown skills, Python 3 harness (`tests/git-gud/run.py`), bash (`tests/host-skills.sh`), Pi CLI.

**Spec:** `docs/superpowers/specs/2026-12-02-standalone-git-gud-design.md`

**Worktree:** `P=/home/chandraliuswanto/orca/workspaces/trust-me-bro/standalone-git-gud`, branch `gg/standalone-git-gud`, base `main` (`4c87f9e`).

**Source:** `SP=/home/chandraliuswanto/.pi/agent/git/github.com/obra/superpowers/skills` (MIT, commit `22f0b46`). Read it; never edit it.

## Global Constraints

- No string `superpowers:` anywhere under `skills/`, `skills-orca/`, `skills-paseo/` or `docs/superpowers/plans/` when all tasks land. Cross-references use trust-me-bro names (`brainstorming`, `systematic-debugging`, `verification-before-completion`, `ponytail-review`, git-gud file names).
- `docs/superpowers/` keeps its name; spec path `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, plan path `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`.
- Every carried-over skill is a SKILL.md only: no supporting files, no scripts. Leave out the visual companion, builder check, spikes, execution-approach choice, discard option, per-task reviewers and worktree creation.
- House style: plain language, short sentences, the reader's terms, no "your human partner" (say "the user").
- Host-neutral new files are byte-identical in `skills-orca/git-gud/` and `skills-paseo/git-gud/` (`spec.md`, `finish.md`, `plan-review.md`).
- Never push, pull, fetch, rebase, merge or touch `main`. Stage only your task's paths. One commit per task, after its checks pass.
- Do not edit `~/.pi/agent/settings.json`, the superpowers package, or `~/.pi/agent/skills/git-gud/` (Task 6 is coordinator-only).

## File Map

| Task | Owner files (only these) |
|---|---|
| 1 | `skills-{orca,paseo}/git-gud/spec.md` (new), `skills-{orca,paseo}/git-gud/finish.md` (new), `skills-{orca,paseo}/git-gud/plan-review.md` |
| 2 | `skills-{orca,paseo}/git-gud/SKILL.md`, `skills-{orca,paseo}/git-gud/beads.md` |
| 3 | `skills/brainstorming/SKILL.md`, `skills/systematic-debugging/SKILL.md`, `skills/verification-before-completion/SKILL.md` (all new) |
| 4 | `THIRD_PARTY_NOTICES.md` (new), `README.md`, line 3 of the 4 historical plans listed in Task 4 |
| 5 | `tests/git-gud/fixtures/superpowers-brainstorming.md` (new), `tests/git-gud/run.py`, `tests/git-gud/scenarios.py`, `tests/git-gud/scenarios_paseo.py`, `tests/host-skills.sh` |
| 6 | coordinator only: scenario runs, `~/.pi/agent/settings.json` via `pi uninstall`, spec status |

Tasks 1–5 write disjoint files and run in parallel. Task 6 runs after Tasks 1–5 and the final review.

## Blast Radius

| Changed | Dependents found (file:line) | Handling |
|---|---|---|
| `superpowers:brainstorming` sub-skill | `skills-orca/git-gud/SKILL.md:69`, `skills-paseo/git-gud/SKILL.md:68` | Task 2 points at `spec.md` (Task 1) |
| brainstorming overrides | `skills-orca/git-gud/SKILL.md:71` ("This overrides brainstorming's…"), `:97` excuse row; `skills-paseo/git-gud/SKILL.md:70`, `:74` | Task 2 removes the override sentence and the excuse row; gate rules stay |
| precedence clause | `skills-{orca,paseo}/git-gud/SKILL.md:17` | Task 2 rewords |
| `superpowers:finishing-a-development-branch` | `skills-orca/git-gud/SKILL.md:121`, `skills-paseo/git-gud/SKILL.md:96` | Task 2 points at `finish.md` (Task 1) |
| file table / `update_plan` example | `skills-{orca,paseo}/git-gud/SKILL.md:19-29` | Task 2 adds `spec.md`, `finish.md` |
| `update_plan` finish goal mirrored in harness | `tests/git-gud/scenarios.py:202-208` `STAGE_GOALS["split"]["finish"]`, `tests/git-gud/scenarios_paseo.py:188-194` | Task 5 sets it to the exact string Task 2 produces |
| `superpowers:writing-plans` | `skills-{orca,paseo}/git-gud/plan-review.md:7` | Task 1 |
| `superpowers:subagent-driven-development` | `skills-{orca,paseo}/git-gud/beads.md:25` | Task 2 |
| harness reads superpowers brainstorming | `tests/git-gud/run.py:30` (`BRAINSTORM`), `:62` (`build_system`), `:73` (`serve`) | Task 5 |
| shared skills list | `tests/host-skills.sh:11` `SHARED` | Task 5 |
| README requirements/install/credits | `README.md:145-147`, `:155`, `:164-165`, Skills table `:51-56` | Task 4 |
| historical plans | line 3 of `docs/superpowers/plans/{2026-11-21-big-brain-init,2026-11-21-big-brain,2026-11-22-big-brain-folders,2026-12-02-orca-mail-worker-completion}.md` | Task 4 |
| word "brainstorming/spec" | `skills-{orca,paseo}/git-gud/routing.md:9` | unaffected: names the orchestrator's stage, not a skill reference |
| "use systematic-debugging and TDD; … use brainstorming" | `skills-{orca,paseo}/git-gud/SKILL.md:11` | unaffected: now resolves to Task 3's skills |
| `docs/superpowers/specs/` path | `lib/big-brain-run.ts:129`, `tests/big-brain-run.test.ts:102`, scenario prompts `scenarios*.py:24` | unaffected: directory name kept |
| other copies of the three skill names | `~/.agents/skills`, `~/.pi/agent/skills` | unaffected: `grep -rn 'name: (brainstorming\|systematic-debugging\|verification-before-completion)'` found none |
| superpowers package entry | `~/.pi/agent/settings.json:7` | Task 6 |
| stale masked copy | `~/.pi/agent/skills/git-gud/` | unaffected: masked with `-`, never loads (spec) |

## Review Focus

1. Paseo's "nothing is created before approval" rule survives: standalone `brainstorming` and `spec.md` must not tell a Paseo run to write the spec file before `lgtm` → Task 3 Step 2 and Task 1 Step 2 checks.
2. Detached HEAD gets no local-merge option, and a failing suite on the merged result stops with branch and worktree kept → Task 1 Step 3 check.
3. The control arm still gets the frozen old brainstorming byte-for-byte, with front matter stripped by `strip_fm` → Task 5 Step 1 self-check.
4. A worker never starts helpers or reviewers (Paseo has no preamble saying so) → Task 2 Step 3 check.
5. Precedence: where a loaded shared skill differs, the git-gud file wins → Task 2 Step 2 check.

---

### Task 1: git-gud stage files `spec.md`, `finish.md`, `plan-review.md` (both hosts)

**Files:** Create `skills-orca/git-gud/spec.md`, `skills-orca/git-gud/finish.md`; modify `skills-orca/git-gud/plan-review.md`; copy all three byte-identical into `skills-paseo/git-gud/`.

**Interfaces:**
- Produces: file names `spec.md` and `finish.md` (Task 2 links them). `spec.md` H1 is `# git-gud: Writing the Spec`; `finish.md` H1 is `# git-gud: Finish`.
- Consumes: nothing.

- [ ] **Step 1: Failing check**

Run: `cd $P && for h in orca paseo; do test -f skills-$h/git-gud/spec.md && test -f skills-$h/git-gud/finish.md; done; rg -c 'superpowers:' skills-orca/git-gud/plan-review.md`
Expected: test fails; rg prints `1`.

- [ ] **Step 2: Write `spec.md`** (distil `$SP/brainstorming/SKILL.md` sections "First: What Do You Actually Know?", "Look Before You Ask", "Your First Message", "The Conversation", "Play It Back", "Size the Work", "The Written Design", "Red Flags"). Target ≤ 6 KB. Opens with "Read at stage 1, before the first question. The spec gate (status header, `lgtm`, where the file lives before approval) is in SKILL.md section 1 and wins over anything here." Must cover: check what is already known and read the referenced code first; one question at a time in the user's terms; lay out 2–3 approaches with a recommendation; what the spec covers (intent and why, goals/non-goals, constraints, chosen approach, decided how, what is left to the builder, success criteria, edge cases); a self-review (placeholders, contradictions, ambiguity, scope) fixed inline. Must not contain: builder check, independent spec reviewers, visual companion, spikes, "commit the spec", any instruction about when to write the file.

- [ ] **Step 3: Write `finish.md`** (distil `$SP/finishing-a-development-branch/SKILL.md` Steps 1–5). Target ≤ 4 KB. Contents in order:
  1. Run the full suite; on failure report and stop, no menu.
  2. Environment: `GIT_DIR=$(cd "$(git rev-parse --git-dir)" && pwd -P)`, `GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" && pwd -P)`, named branch vs `git symbolic-ref -q HEAD` failing (detached).
  3. Base branch: the one recorded at worktree creation; ask only if unknown.
  4. Menu: named branch → exactly `1. Merge back to <base> locally` / `2. Push and create a Pull Request` / `3. Keep the branch as-is`; detached HEAD → exactly `1. Push as new branch and create a Pull Request` / `2. Keep as-is`. Then STOP and wait.
  5. Execute only the chosen option. Merge: from the main checkout, `git checkout <base>`, `git merge <feature>` (no `git pull`), run the full suite on the merged result; on failure stop and leave branch and worktree in place. PR: push only on the user's explicit command (`git push -u origin <feature>`, or `git push origin HEAD:refs/heads/<new>` when detached), then open the PR with the forge CLI and report the URL. Keep: report branch and worktree path.
  6. One line: no discard option; cleanup follows SKILL.md section 5 ("Cleanup after integration").

- [ ] **Step 4: Edit `plan-review.md`**: replace line 7 with the writing-plans rules (distil `$SP/writing-plans/SKILL.md` "Plan Document Header", "Global Constraints", "Review Focus", "Task Structure", "What a Step Contains", "Self-Review"): save to `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`, linking the spec; header (goal, architecture, tech stack, spec path); `## Global Constraints` (spec's project-wide rules verbatim); file map before tasks; bite-sized tasks with exact paths, per-task **Interfaces** (Consumes/Produces, exact names and types) and TDD steps (failing test, run it fails, minimal code, run it passes, commit) with real code and exact commands plus expected output, no placeholders; `## Review Focus` (likeliest untested failure inputs, each with a test added to the owning task); self-review checklist (spec coverage, placeholder/step scan, name and type consistency, Review Focus coverage, proportion) fixed inline. No execution-approach handoff: "git-gud always continues to beads." Keep the Blast Radius section and reviewer prompt unchanged. Target: file grows by ≤ 3 KB.

- [ ] **Step 5: Copy to Paseo and verify**

Run: `cd $P && cp skills-orca/git-gud/{spec,finish,plan-review}.md skills-paseo/git-gud/ && for f in spec finish plan-review; do cmp skills-orca/git-gud/$f.md skills-paseo/git-gud/$f.md; done; rg -n 'superpowers:|visual companion|builder check|[Dd]iscard|subagent' skills-*/git-gud/{spec,finish,plan-review}.md; wc -c skills-orca/git-gud/{spec,finish,plan-review}.md; rg -n 'Interfaces|Global Constraints|Review Focus|docs/superpowers/plans/' skills-orca/git-gud/plan-review.md; rg -n 'detached|merged result' skills-orca/git-gud/finish.md`
Expected: no `cmp` output; first rg prints nothing; spec.md ≤ ~6000 B, finish.md ≤ ~4000 B; the last two rg calls each print matches.

- [ ] **Step 6: Commit** `git add skills-orca/git-gud/{spec,finish,plan-review}.md skills-paseo/git-gud/{spec,finish,plan-review}.md && git commit -m "git-gud: inline spec, plan and finish rules"`

### Task 2: git-gud `SKILL.md` and `beads.md` (both hosts)

**Files:** Modify `skills-orca/git-gud/SKILL.md`, `skills-paseo/git-gud/SKILL.md`, `skills-orca/git-gud/beads.md`, `skills-paseo/git-gud/beads.md`.

**Interfaces:**
- Consumes: `spec.md`, `finish.md` (Task 1 file names only).
- Produces: `update_plan` finish example goal exactly `"Read finish.md: finish, integration menu, wait"` (Task 5 copies it into `STAGE_GOALS["split"]["finish"]`).

- [ ] **Step 1: Failing check** `cd $P && rg -c 'superpowers' skills-{orca,paseo}/git-gud/{SKILL,beads}.md` → Expected: counts ≥ 1 per file.

- [ ] **Step 2: SKILL.md (both hosts)**
  - Line 17: replace "where they differ from `pi-agents`, brainstorming or another sub-skill's defaults" with "where another loaded skill (`pi-agents`, `brainstorming`, `systematic-debugging`, `verification-before-completion`) differs, the git-gud file wins"; keep the rest of the line.
  - File table: row 1 becomes `| 1. Spec and approval; picking the worktree | \`spec.md\` and this file |`; row 5 becomes `| 5. Finish and cleanup | \`finish.md\`, this file and \`beads.md\` |`.
  - `update_plan` example (line 29): replace `"Finish"` with `"Read finish.md: finish, integration menu, wait"`.
  - Section 1 first paragraph: replace the `REQUIRED SUB-SKILL: superpowers:brainstorming.` sentence with "Read `spec.md` and follow it through the self-review, with requirements, success criteria and edge cases."; keep "do not add independent spec-hardening reviewers".
  - Orca: delete the sentence "This overrides brainstorming's \"commit the spec\" step: the commit happens only after approval, in the pipeline worktree." and replace it with "The commit happens only after approval, in the pipeline worktree."; delete the excuse row starting `| "Brainstorming requires a committed spec`.
  - Paseo: replace "This overrides brainstorming's \"write the spec to `docs/superpowers/specs/` and commit it\" step and the Pipeline Worktree ordering: the spec file is written only after approval." with "This overrides the Pipeline Worktree ordering: the spec file is written only after approval."; delete the excuse row starting `| "Brainstorming requires a committed spec`.
  - Section 5: replace the `REQUIRED SUB-SKILL: superpowers:finishing-a-development-branch.` sentence with "Read `finish.md`: verify tests, detect the environment and confirm the base branch."; keep the rest of the paragraph (STOP, push only on command, approval does not authorize integration).

- [ ] **Step 3: beads.md (both hosts)**: replace the opening of line 25 "Use superpowers:subagent-driven-development for implementation discipline, but override its fresh-agent and per-bead two-stage review defaults: reuse owners and **do not launch per-bead reviewers**." with "Reuse owners and **do not launch per-bead reviewers**." (keep the rest of the line). Add these bullets to the worker-prompt list:
  - "Give the worker the bead's full task text from the plan (with Global Constraints and its Interfaces), not a pointer to go read the plan."
  - "Do the bead yourself: never start helpers, other workers or reviewers. Review comes only from the coordinator's final review."
  - "When the task is unclear or blocked, report `NEEDS_CONTEXT` or `BLOCKED` with the exact question instead of guessing."
  - Replace "Follow TDD." with "Follow TDD: write the failing test, watch it fail, write the minimal code, watch it pass."

- [ ] **Step 4: Verify** `cd $P && rg -n 'superpowers:|Brainstorming requires' skills-{orca,paseo}/git-gud/{SKILL,beads}.md; rg -n 'spec\.md|finish\.md' skills-{orca,paseo}/git-gud/SKILL.md; rg -n 'BLOCKED|never start helpers' skills-{orca,paseo}/git-gud/beads.md; rg -n 'Nothing is created before approval|written only after approval' skills-paseo/git-gud/SKILL.md; rg -n 'loaded skill' skills-{orca,paseo}/git-gud/SKILL.md`
Expected: first rg empty; each other rg prints matches in every listed file.

- [ ] **Step 5: Commit** `git add skills-{orca,paseo}/git-gud/{SKILL,beads}.md && git commit -m "git-gud: drop superpowers sub-skills"`

### Task 3: shared skills in `skills/`

**Files:** Create `skills/brainstorming/SKILL.md`, `skills/systematic-debugging/SKILL.md`, `skills/verification-before-completion/SKILL.md`.

**Interfaces:**
- Produces: skill names `brainstorming`, `systematic-debugging`, `verification-before-completion` (front matter `name:`), each with a `description:` starting "Use when". Tasks 4–5 rely on these names and paths.
- Consumes: nothing.

- [ ] **Step 1: Failing check** `cd $P && ls skills/{brainstorming,systematic-debugging,verification-before-completion}/SKILL.md` → Expected: "No such file".

- [ ] **Step 2: `brainstorming`** (rewrite `$SP/brainstorming/SKILL.md`, target ≤ 8 KB). Front matter `name: brainstorming`, description "Use before creative work the user wants to shape with you — a feature, component or behaviour change — to agree a design before anything gets built." Body: what is already known, look before asking, one question at a time, approaches with a recommendation, play it back, size the work, the written design (same contents list as `spec.md`), red flags. Spec file: `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` with a `**Status:**` line under the title and a `## Status History` section (timestamps from `date '+%Y-%m-%d %H:%M %Z'`), reviewed in chat. Outside git-gud: write the file at the review step and commit it after the user approves. A short paragraph: "When git-gud is running, follow git-gud's spec gate instead (Orca writes the spec uncommitted before `lgtm`; Paseo writes no file until after `lgtm`)." Final step: offer git-gud for autonomous delivery, or write the plan inline using a short "Plan rules" section in this file (header with goal and spec link, file map, bite-sized TDD tasks with exact paths, real code and commands, no placeholders, self-review, save to `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`). No visual companion, builder check, spikes or subagents.

- [ ] **Step 3: `systematic-debugging`**: copy `$SP/systematic-debugging/SKILL.md` and edit only: line 112's pointer becomes one inline paragraph on root-cause tracing (walk back up the call chain from the symptom to the original trigger; fix at the source, not where it surfaced); line 177's `superpowers:test-driven-development` becomes a pointer to a new short section "## Red-green test first" (failing test that reproduces the bug, watch it fail for the expected reason, minimal fix, watch it pass, run the full suite); line 189's `superpowers:verification-before-completion` becomes `verification-before-completion`; delete the "## Supporting Techniques" section and any other reference to `root-cause-tracing.md`, `defense-in-depth.md`, `condition-based-waiting.md`, `find-polluter.sh`; "your human partner" → "the user". Everything else stays verbatim.

- [ ] **Step 4: `verification-before-completion`** (condense `$SP/verification-before-completion/SKILL.md`, target ≤ 2.5 KB): iron law ("no completion claim without fresh verification evidence"), the gate function (identify the command, run it fully, read output and exit code, then claim), common failures and red flags in one short table, plus git-gud examples: the bead done-check `bd list -l "$L" --all -n 0 --json` (every bead `closed`) and the full suite before the integration menu.

- [ ] **Step 5: Verify** `cd $P && rg -n 'superpowers|human partner|visual|builder check|\.sh\b|root-cause-tracing\.md' skills/{brainstorming,systematic-debugging,verification-before-completion}/SKILL.md; for s in brainstorming systematic-debugging verification-before-completion; do head -3 skills/$s/SKILL.md; ls skills/$s; done; wc -c skills/*/SKILL.md; rg -n 'Paseo' skills/brainstorming/SKILL.md; diff <(rg -c '^## ' $SP/systematic-debugging/SKILL.md) <(rg -c '^## ' skills/systematic-debugging/SKILL.md)`
Expected: first rg empty; each dir lists only `SKILL.md` with `name:` matching; the Paseo rg prints the deferral line; the heading-count diff shows at most a one-heading change (Supporting Techniques removed, Red-green added).

- [ ] **Step 6: Commit** `git add skills/brainstorming skills/systematic-debugging skills/verification-before-completion && git commit -m "skills: standalone brainstorming, systematic-debugging, verification"`

### Task 4: notices, README, historical plan headers

**Files:** Create `THIRD_PARTY_NOTICES.md`; modify `README.md`; modify line 3 of `docs/superpowers/plans/2026-11-21-big-brain-init.md`, `docs/superpowers/plans/2026-11-21-big-brain.md`, `docs/superpowers/plans/2026-11-22-big-brain-folders.md`, `docs/superpowers/plans/2026-12-02-orca-mail-worker-completion.md`.

**Interfaces:** Consumes the file paths in the File Map (Tasks 1, 3, 5). Produces nothing.

- [ ] **Step 1: Failing check** `cd $P && test -f THIRD_PARTY_NOTICES.md; rg -c 'superpowers:' docs/superpowers/plans` → Expected: test fails; 4 files counted.

- [ ] **Step 2: `THIRD_PARTY_NOTICES.md`**: heading "obra/superpowers", source URL `https://github.com/obra/superpowers` at commit `22f0b46`, the list of derived files (`skills/brainstorming/SKILL.md`, `skills/systematic-debugging/SKILL.md`, `skills/verification-before-completion/SKILL.md`, `skills-{orca,paseo}/git-gud/{spec,finish,plan-review,beads}.md`, `tests/git-gud/fixtures/superpowers-brainstorming.md`), then the full text of `/home/chandraliuswanto/.pi/agent/git/github.com/obra/superpowers/LICENSE` verbatim.

- [ ] **Step 3: README**: Skills table gains rows for `brainstorming`, `systematic-debugging`, `verification-before-completion` (one line each); "Requires" drops the obra/superpowers bullet (lines 145–147); Install drops `pi install git:github.com/obra/superpowers`; Credits keeps superpowers, reworded to "obra/superpowers by Jesse Vincent; git-gud's spec, plan and finish rules and three shared skills are adapted from it (see THIRD_PARTY_NOTICES.md)".

- [ ] **Step 4: Plan headers**: in each of the 4 plans replace line 3 with exactly `> Historical plan, already executed. superpowers is no longer installed; run new work through git-gud.`

- [ ] **Step 5: Verify** `cd $P && rg -n 'superpowers:' docs/superpowers/plans; rg -n 'obra/superpowers' README.md; rg -c 'Permission is hereby granted' THIRD_PARTY_NOTICES.md; for f in 2026-11-21-big-brain-init 2026-11-21-big-brain 2026-11-22-big-brain-folders 2026-12-02-orca-mail-worker-completion; do sed -n 3p docs/superpowers/plans/$f.md; done`
Expected: first rg empty (this plan file does not contain that string either); README rg shows only the Credits line; count `1`; four identical historical header lines.

- [ ] **Step 6: Commit** `git add THIRD_PARTY_NOTICES.md README.md docs/superpowers/plans/2026-11-21-big-brain-init.md docs/superpowers/plans/2026-11-21-big-brain.md docs/superpowers/plans/2026-11-22-big-brain-folders.md docs/superpowers/plans/2026-12-02-orca-mail-worker-completion.md && git commit -m "docs: superpowers notice, README and historical plan headers"`

### Task 5: test harness

**Files:** Create `tests/git-gud/fixtures/superpowers-brainstorming.md`; modify `tests/git-gud/run.py`, `tests/git-gud/scenarios.py`, `tests/git-gud/scenarios_paseo.py`, `tests/host-skills.sh`.

**Interfaces:**
- Consumes: `skills/brainstorming/SKILL.md` path (Task 3, may not exist yet; code reads it lazily); finish goal string `"Read finish.md: finish, integration menu, wait"` (Task 2).
- Produces: `brainstorm_file(skill_dir: pathlib.Path) -> pathlib.Path` in `run.py`.

- [ ] **Step 1: Fixture and failing self-check**: `cp $SP/brainstorming/SKILL.md tests/git-gud/fixtures/superpowers-brainstorming.md` (byte-for-byte, no header). Then write `$P/.scratch/run_selfcheck.py` (not committed; `.scratch/` is git-excluded) with:

```python
import pathlib, sys, tempfile
sys.argv = ["run.py"]
sys.path.insert(0, "tests/git-gud")
import run
d = pathlib.Path(tempfile.mkdtemp())
assert run.brainstorm_file(d) == run.FIXTURE_BRAINSTORM
body = run.strip_fm(run.brainstorm_file(d).read_text())
assert body.startswith("# Brainstorming"), body[:40]
(d / "spec.md").write_text("y")
assert run.brainstorm_file(d) == run.HERE.parent.parent / "skills/brainstorming/SKILL.md"
print("ok")
```

Run: `cd $P && python3 .scratch/run_selfcheck.py`
Expected now: `AttributeError: module 'run' has no attribute 'brainstorm_file'`.

- [ ] **Step 2: run.py**: delete the `BRAINSTORM = …` line; add

```python
FIXTURE_BRAINSTORM = HERE / "fixtures/superpowers-brainstorming.md"

def brainstorm_file(skill_dir):
    # Old git-gud (no spec.md) ran with superpowers brainstorming; keep that baseline frozen.
    return HERE.parent.parent / "skills/brainstorming/SKILL.md" if (skill_dir / "spec.md").exists() else FIXTURE_BRAINSTORM
```

Replace both `BRAINSTORM.read_text()` calls (`build_system`, `serve`) with `brainstorm_file(skill_dir).read_text()`. Update the docstring: brainstorming is the arm-appropriate copy, and the control-arm recipe uses `git show main:skills-orca/git-gud/…` with a fresh arm name because results are cached per arm.

- [ ] **Step 3: scenarios**: in `scenarios.py` and `scenarios_paseo.py` set `STAGE_GOALS["split"]["finish"] = "Read finish.md: finish, integration menu, wait"`.

- [ ] **Step 4: host-skills.sh**: `SHARED=(skill:web-scraping skill:writing-like-a-human skill:brainstorming skill:systematic-debugging skill:verification-before-completion)`.

- [ ] **Step 5: Verify** rerun the Step 1 self-check → `ok`; then `cd $P && cmp tests/git-gud/fixtures/superpowers-brainstorming.md $SP/brainstorming/SKILL.md && rg -n 'obra/superpowers' tests; python3 -c "import ast,sys; [ast.parse(open(f).read()) for f in sys.argv[1:]]" tests/git-gud/run.py tests/git-gud/scenarios.py tests/git-gud/scenarios_paseo.py; bash -n tests/host-skills.sh`
Expected: `cmp` silent, rg empty, no syntax errors.

- [ ] **Step 6: Commit** `git add tests/git-gud/fixtures/superpowers-brainstorming.md tests/git-gud/run.py tests/git-gud/scenarios.py tests/git-gud/scenarios_paseo.py tests/host-skills.sh && git commit -m "tests/git-gud: frozen brainstorming baseline, standalone skills"`

### Task 6 (coordinator, after Tasks 1–5 and the final review): suite, finish, uninstall, rollback

- [ ] **Step 1: Pre-uninstall checks**
  - `cd $P && rg -n 'superpowers:' skills skills-orca skills-paseo docs/superpowers/plans` → empty; `rg -n 'obra/superpowers' tests` → empty.
  - `node --test tests/*.test.ts` → all pass; `bash tests/host-skills.sh --assert` → `PASS`.
  - Scenario suite, both hosts, fresh arms. Control dirs: `mkdir -p tests/git-gud/out/control-standalone-<h>-skill && for f in $(git ls-tree --name-only main skills-<h>/git-gud/); do git show main:$f > tests/git-gud/out/control-standalone-<h>-skill/$(basename $f); done`. Run `python3 tests/git-gud/run.py control-standalone-<h> tests/git-gud/out/control-standalone-<h>-skill --host=<h>` and `python3 tests/git-gud/run.py gg-standalone-<h> skills-<h>/git-gud --host=<h>` for `h` in `orca`, `paseo` (`PI_AGENTS_FILE=$P/skills-<h>/pi-agents/SKILL.md`). Pass: candidate TOTAL ≥ control TOTAL per host; read every FAIL `why` in `out/<arm>/judged.json`.
**Ordering (my call):** Pi loads trust-me-bro from the main checkout (`../../trust-me-bro` in settings.json), so the new skills only go live once this branch is on `main`. Steps 2–3 therefore run only after the user picks **merge locally** from the integration menu and the merged suite is green. If the user picks PR or keep, report that the uninstall is pending until the branch lands on `main`, and stop.

- [ ] **Step 2: Uninstall** `mkdir -p /var/tmp/pi-scratch && cp ~/.pi/agent/settings.json /var/tmp/pi-scratch/settings.json.pre-superpowers-uninstall && pi uninstall git:github.com/obra/superpowers`.
- [ ] **Step 3: Post-uninstall checks** `pi list` (no superpowers); `test ! -e ~/.pi/agent/git/github.com/obra/superpowers`; `rg -n superpowers ~/.pi/agent/settings.json` empty; RPC `get_commands` from a fresh `pi --mode rpc --no-session` lists each of `brainstorming`, `systematic-debugging`, `verification-before-completion` once, with `sourceInfo.path` under `/home/chandraliuswanto/trust-me-bro/skills/`; `bash tests/host-skills.sh --assert` → `PASS`.
- [ ] **Step 3b: Rollback on any failure** `pi install git:github.com/obra/superpowers && cp /var/tmp/pi-scratch/settings.json.pre-superpowers-uninstall ~/.pi/agent/settings.json`, set spec `Blocked: <reason>`, report.
- [ ] **Step 4:** after the final review passes: spec status `Done`, commit, release workers, integration menu (`finish.md` rules), wait. Steps 2–3 follow a merge-locally choice.
