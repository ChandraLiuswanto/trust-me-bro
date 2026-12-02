# Standalone Git-Gud Design

**Status:** Done (since 2026-12-02 19:49 WIB); superpowers uninstall runs after a local merge

## Why

git-gud (both `skills-orca/` and `skills-paseo/`) hard-requires four obra/superpowers skills: `brainstorming`, `writing-plans`, `subagent-driven-development` and `finishing-a-development-branch`. It then spends many lines overriding them, for example brainstorming's "commit the spec", writing-plans' "which execution approach?" prompt, SDD's per-task reviewers and finishing's worktree cleanup. Installing trust-me-bro should be enough to run git-gud, and the skill should contain one set of rules instead of defaults plus overrides.

Usage over the last 30 days (4,124 Pi sessions, 87 of them git-gud runs) shows which superpowers SKILL.md files were actually read:

| Skill | Reads, all sessions | Reads in git-gud runs |
|---|---|---|
| brainstorming | 184 | 54 |
| verification-before-completion | 171 | 9 |
| systematic-debugging | 125 | 16 |
| writing-plans | 93 | 23 |
| requesting-code-review | 82 | 7 |
| finishing-a-development-branch | 36 | 21 |
| subagent-driven-development | 19 | 12 |
| test-driven-development | 5 | 0 |

No supporting file was read in more than 3 of the 4,124 sessions: builder-check-prompt 3; writing-good-tests, root-cause-tracing, implementer-prompt, task-reviewer-prompt, re-review-prompt and SDD final-review 2 each; visual-companion, defense-in-depth, condition-based-waiting, code-reviewer and the other SDD references 1 each. No script was ever run or read: the brainstorming visual-companion server, the SDD `scripts/`, `find-polluter.sh` and the TypeScript example.

**Distill rule:** carry over only what you use. A supporting file read in 3 or fewer sessions, a script never run, and any SKILL.md section that serves a dropped feature (visual companion, builder check, spikes, execution-approach choice, discard option, per-task reviewers, worktree creation) are left out. Every carried-over skill is a SKILL.md only, with no supporting files or scripts.

## Goals

1. Both git-gud variants have no `superpowers:` skill references. Every rule they need lives in their own files.
2. Three general skills are copied into `skills/` (which loads for every host) and adapted to git-gud's conventions: `brainstorming`, `systematic-debugging` and `verification-before-completion`.
3. The repo's own test harness and docs no longer assume superpowers is installed. That includes the four existing plans in `docs/superpowers/plans/` whose header requires `superpowers:subagent-driven-development`/`executing-plans` (`2026-11-21-big-brain-init.md`, `2026-11-21-big-brain.md`, `2026-11-22-big-brain-folders.md`, `2026-12-02-orca-mail-worker-completion.md`). That header line becomes: `> Historical plan, already executed. superpowers is no longer installed; run new work through git-gud.`

## Non-goals

- No change to git-gud's pipeline shape, gates, routing, beads or review budget.
- `writing-plans`, `subagent-driven-development`, `requesting-code-review`, `finishing-a-development-branch`, `test-driven-development` and `executing-plans` are not copied as standalone skills. Their parts that git-gud uses get distilled into git-gud.

## Design

### git-gud stage files (same change in `skills-orca/git-gud` and `skills-paseo/git-gud`)

- **New `spec.md`**, distilled from brainstorming. It covers: checking what is already known, one question at a time in the user's terms, laying out approaches with a recommendation, what the spec must cover (intent and why, goals/non-goals, constraints, chosen approach, decided how, what is left to the builder, success criteria, edge cases), and a self-review pass (placeholders, contradictions, ambiguity, scope). It drops the builder-check subagent, because git-gud already forbids independent spec reviewers, and the visual companion server. SKILL.md section 1 replaces `REQUIRED SUB-SKILL: superpowers:brainstorming` with "read `spec.md`". The spec-gate rules stay in SKILL.md.
- **`plan-review.md` gains the plan-writing rules** distilled from writing-plans: the plan header (goal, spec link, architecture), file map first, bite-sized tasks with exact paths, real code and exact commands with expected output (no placeholders), TDD steps per task, and the self-review (spec coverage, placeholder scan, type/name consistency). It also keeps three sections that parallel workers depend on: **Global Constraints** (project-wide requirements copied verbatim from the spec), per-task **Interfaces** (Consumes/Produces with exact names and types, because a worker sees only its own task), and **Review Focus** (the likeliest untested failure inputs, each with a test assigned to the task that owns the code), plus their self-review check. It also states the save path, `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`, which today comes only from writing-plans. It drops the "which execution approach?" handoff, because git-gud always goes to beads.
- **`beads.md`** drops the subagent-driven-development line and keeps its own worker-prompt list. Two parts of SDD that it does not state yet are added inline: a worker reports `BLOCKED` or `NEEDS_CONTEXT` instead of guessing, and it gets the full task text rather than being told to go and read the plan. A third, the no-subagents contract from SDD, is also added: the worker does its assigned bead itself and never starts helpers, other workers or reviewers (review comes only from the coordinator's final review). This matters most in Paseo, which has no injected worker preamble. The existing "Follow TDD" bullet expands to one line: failing test first, watch it fail, minimal code, watch it pass.
- **New `finish.md`**, distilled from finishing-a-development-branch. Before the menu: verify the full test suite, detect the environment (`GIT_DIR` vs `GIT_COMMON`, named branch vs detached HEAD) and find the base branch. Menu: three options (merge locally, push and open a PR, keep as-is). On a detached HEAD, only two options are offered (push and PR, keep as-is), with no local merge. Then stop and wait. After the user chooses, it executes only that option, with these safeguards. For a local merge: merge, run the full suite on the merged result, and on failure stop with the branch and worktree left in place. Push happens only on the user's explicit command. It drops the discard option and its own worktree cleanup, because git-gud's cleanup rules (`orca worktree rm` / Paseo equivalent, `branch -d` only) already govern that. SKILL.md section 5 points at `finish.md`.
- SKILL.md's file table and `update_plan` example goals list the new files. The leftover lines that override brainstorming's defaults go away, because brainstorming is no longer a sub-skill. That covers "This overrides brainstorming's commit the spec step" and the excuse row about brainstorming requiring a committed spec (Orca SKILL.md:71,97; Paseo SKILL.md:70,74). The spec-gate rules they protect stay. The precedence clause at SKILL.md:17 stays, reworded to "where another loaded skill (`pi-agents`, `brainstorming`, `systematic-debugging`, `verification-before-completion`) differs, the git-gud file wins". The reason: the standalone brainstorming loads on every host, and the hosts differ on spec-file timing (Orca writes it uncommitted before approval; Paseo writes nothing before approval). "For trivial fixes, use systematic-debugging and TDD" stays, and now refers to the trust-me-bro skill.

### Standalone skills in `skills/`

Each one is a rewrite of the superpowers original that keeps its core method but follows trust-me-bro's house style: plain language, the reader's terms and git-gud's conventions. The cross-references go to trust-me-bro names, never `superpowers:`.

- **`skills/brainstorming/SKILL.md`** is for user-led design work. It uses the same spec path, `Status:` header and history, and chat-first review as git-gud. Outside git-gud it writes the spec file at the review step and commits it after approval. When git-gud is running, it says to follow git-gud's spec gate instead, including Paseo's no-file-before-approval rule. Its final step offers git-gud for autonomous delivery, or writing the plan inline for user-led work. The short plan rules live inside this SKILL.md itself: header, file map, bite-sized TDD tasks with exact paths, no placeholders, self-review, and save to `docs/superpowers/plans/YYYY-MM-DD-<topic>.md`. They can't live in git-gud's `plan-review.md`, because `extensions/host-skills.ts` loads `skills-orca/`/`skills-paseo/` only under a host, so a plain Pi session could not resolve that reference. It has no visual companion or builder check.
- **`skills/systematic-debugging/SKILL.md`** is the heaviest standalone user: 125 reads, only 16 of them from git-gud, across many projects, and climbing (28 sessions on 12-02 alone). So its body stays nearly whole, including the four phases, red flags and rationalization tables. The edits are limited to the cross-references, the inline TDD section and the tracing paragraph described here. It keeps the four phases (root cause, pattern, hypothesis, implementation) and the "three failed fixes means question the architecture" rule. TDD's red-green-refactor goes inline as a short section, so no TDD skill is needed. Root-cause tracing (walk back up the call chain to the original trigger) becomes one short paragraph inside Phase 1. All supporting files and scripts are dropped.
- **`skills/verification-before-completion/SKILL.md`** keeps the iron law and the gate function in condensed form, and adds git-gud's done-check examples (`bd list -l … --all`, full test suite before the integration menu).

### Licensing and docs

- New `THIRD_PARTY_NOTICES.md` with the superpowers MIT notice (Copyright (c) 2025 Jesse Vincent), naming the files derived from it.
- `README.md`: remove superpowers from requirements and the install block, describe the new skills, and keep the credit.
- `docs/superpowers/` stays as the spec and plan directory name, because existing specs and plans live there and renaming would only churn paths. This is my call.

### Tests and local config

- `tests/git-gud/run.py`: today, both the system-prompt loader (line 62) and `serve()` (line 73) read superpowers brainstorming. The control arm (old git-gud from HEAD) still needs that file to be fair. So the current brainstorming SKILL.md is frozen byte-for-byte into `tests/git-gud/fixtures/superpowers-brainstorming.md`, including its original YAML front matter. No explanatory header is added, so `strip_fm()` still works, and its attribution is listed in `THIRD_PARTY_NOTICES.md`. Both paths use it only when the arm's skill dir has no `spec.md`. The candidate arm gets `spec.md` from its own skill dir, and its brainstorming system-prompt slot gets the new `skills/brainstorming/SKILL.md`, matching what a live Pi session loads. The comparison uses fresh arm names (for example `gg-standalone` and `control-standalone`), because `run_one()` reuses cached results in `out/<arm>/`.
- `tests/host-skills.sh`: add the three new shared skills to `SHARED`.
- Last step: uninstall the superpowers package with `pi uninstall git:github.com/obra/superpowers`. This removes its entry from `~/.pi/agent/settings.json` and `~/.pi/agent/git/github.com/obra/superpowers/`. It runs only after every **pre-uninstall** check below passes. If a **post-uninstall** check fails, roll back by reinstalling with `pi install git:github.com/obra/superpowers`, restoring the backed-up settings.json, and reporting the failure as a blocker. Before uninstalling, settings.json is backed up to `/var/tmp/pi-scratch/settings.json.pre-superpowers-uninstall`.
- Consequence: `writing-plans` (about 70 reads outside git-gud in 30 days) and `requesting-code-review` (about 75) are no longer available as standalone skills. For user-led planning, trust-me-bro's `brainstorming` ends by writing the plan inline using the short plan rules built into that skill. For code review, the installed `ponytail-review` already covers it.
- The disabled stale copy at `~/.pi/agent/skills/git-gud/` (masked with `-` in settings.json) is left alone. It still mentions superpowers, but it never loads.

### Review routing for this run (user override, this run only)

The user asked for this override for this run only. It does not change the routing table or review budget in git-gud's files. It replaces the single reviewer in `plan-review.md` and `final-review.md`/`routing.md` with a two-reviewer panel:

- **Plan review:** two fresh read-only Pi workers, `fedora/opus` and `fedora/astra`, both at `--effort high`, given the same verbatim plan-review prompt. They are new workers, not the spec judges from this design phase. There is still one round, and Issues from either reviewer are fixed inline.
- **Final gate:** two more fresh read-only workers, `fedora/opus` and `fedora/astra` at `--effort high`, again not the plan reviewers, given the same final-review prompt. The verdict is FAIL if either reviewer returns a Critical or Important finding. The optional single re-review goes to the same two via `send --to dispatch:<last>`. Every other final-review rule stays: the minor-fix cap, the stop on unresolved blockers, and no extra rounds.

## Success criteria

**Pre-uninstall (superpowers still installed):**

- `rg -n 'superpowers:' skills skills-orca skills-paseo docs/superpowers/plans` returns nothing. `rg -n 'obra/superpowers' tests` returns nothing, because the fixture is a frozen copy and not a path into the package.
- `bash tests/host-skills.sh --assert` passes. Before the uninstall it can't tell which copy of a same-named skill loaded, so source paths are checked only after the uninstall.
- The git-gud scenario suite (`tests/git-gud/run.py`, orca and paseo hosts, fresh arm names) meets the repo's pass rule: candidate total ≥ control total, with every FAIL reason read by hand.

**Post-uninstall:**

- `pi list` shows no superpowers package, `~/.pi/agent/git/github.com/obra/superpowers` is gone, and `rg -n superpowers ~/.pi/agent/settings.json` returns nothing.
- A fresh `pi --mode rpc` `get_commands` lists `brainstorming`, `systematic-debugging` and `verification-before-completion` exactly once each, and each one's source path is under `/home/chandraliuswanto/trust-me-bro/skills/`.
- `bash tests/host-skills.sh --assert` passes again.

**Advisory, not a gate:** distilled files should be clearly shorter than their sources, for example `spec.md` and the new `brainstorming` well under the source's 15 KB. `systematic-debugging` is exempt.

## Edge cases

- Running sessions keep the old skill text until restarted, which is fine.
- Other repos that already have a `docs/superpowers/specs/` file keep their paths. Their executable instructions, such as plan headers that require `superpowers:` skills, are not audited and may point at skills that no longer exist.
- Between adding the trust-me-bro skills and the uninstall, Pi's `loadSkills` keeps the first skill per name. superpowers comes before `../../trust-me-bro` in settings.json, so the superpowers copies win and the new ones are shadowed. That's harmless, because the post-uninstall `get_commands` check is what proves the trust-me-bro copies load.

## Status History

- 2026-12-02 16:27 WIB: Draft
- 2026-12-02 16:27 WIB: Waiting approval
- 2026-12-02 16:29 WIB: Revised: uninstall the superpowers package as the final step
- 2026-12-02 16:29 WIB: Waiting approval
- 2026-12-02 16:30 WIB: Revised: distill rule, keep only used content; no supporting files or scripts
- 2026-12-02 16:30 WIB: Waiting approval
- 2026-12-02 16:31 WIB: Revised: systematic-debugging body kept nearly whole, exempt from half-size rule
- 2026-12-02 16:31 WIB: Waiting approval
- 2026-12-02 16:36 WIB: Revised: Astra review fixes (finish safeguards, plan sections, frozen test baseline, pre/post-uninstall checks with rollback, historical plan headers, size rule advisory)
- 2026-12-02 16:36 WIB: Waiting approval
- 2026-12-02 16:47 WIB: Revised: judge round 1 (no-subagents worker rule; plan rules inside standalone brainstorming; plan save path; drop leftover brainstorming overrides; shadowing edge case; headerless fixture; candidate gets new brainstorming)
- 2026-12-02 16:47 WIB: Waiting approval
- 2026-12-02 16:48 WIB: Revised: judge round 2 (keep git-gud precedence clause naming loaded skills; brainstorming defers to git-gud's spec gate; fixture keeps front matter)
- 2026-12-02 16:48 WIB: Waiting approval
- 2026-12-02 16:56 WIB: Revised: user override, fresh Opus high + Astra high panel for plan review and final gate
- 2026-12-02 16:56 WIB: Waiting approval
- 2026-12-02 16:57 WIB: Approved
- 2026-12-02 19:49 WIB: Done: implemented, final review PASS (Opus + Astra), scenarios orca 211/216 vs 204/216 control, paseo 197/200 vs 195/200; uninstall pending merge
