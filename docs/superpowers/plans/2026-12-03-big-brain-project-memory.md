# Big Brain project memory implementation plan

**Goal:** Save actionable project notes automatically and provide an opt-in, preview-first way to rebuild a project wiki.

**Architecture:** The runner already composes independent project and global prompt sections and publishes staged notes. Change only its project prompt. Add a shared Markdown Pi skill for manual rebuilding, using the existing project format and validator, with no new runtime extension or updater mode.

**Stack:** Pi Markdown skills; TypeScript on Node's native type stripping and test runner; Git, GNU coreutils and flock on Fedora for the manual workflow.

**Approved spec:** [Big Brain project memory](../specs/2026-12-03-big-brain-project-memory-design.md), commit `57c7d07`.

## Global Constraints

- Leave the global wiki's prompt rules, storage, and loading unchanged. Leave the shared updater rules unchanged.
- Keep project opt-in, `/big-brain-init`, session-start loading, page format, and index limits as they are. No new settings, dependencies, or automatic model passes.
- The automatic updater does not bulk-prune or migrate existing pages. The manual skill may propose those changes, but approval is required to publish. Don't edit BSA React's live wiki during verification; use a temporary project and isolated wiki state with a synthetic example based on BSA React.
- Leave exact prompt wording, manual staging details, and test setup to the builder. Don't require a live model test in the default test suite.

Only `fedora/astra`, `fedora/sol`, `fedora/terra`, and `fedora/luna` may be used in this run, including live tests. Do not probe or use other models. No work outside the pipeline checkout except isolated scratch verification.

## File map

| Owner | File | Change |
|---|---|---|
| Task 1 | `lib/big-brain-run.ts` | Replace the project branch of `buildPrompt()` only. |
| Task 1 | `tests/big-brain-run.test.ts` | Capture the prompt through its existing fake child; verify scoping and exact global block. |
| Task 2 | `skills/big-brain-rebuild/SKILL.md` | Preview, evidence and named approval workflow; safe publish commands. |
| Task 2 | `README.md` | Document the skill and distinguish it from init. |

## Blast Radius

| Changed | Dependents found | Handling |
|---|---|---|
| `buildPrompt()` | Private, sole caller `runChunk()` in `lib/big-brain-run.ts:174`; passes string to `Deps.runChild` at line 183. Fake capture at `tests/big-brain-run.test.ts:37`; assertions at 80–105 and 365–374. | Task 1 covers both branches and keeps the private signature, global block and existing assertions. No change to actual child or publication. |
| `skills/big-brain-rebuild/SKILL.md` | `package.json:17–23` already discovers `./skills`; `tests/host-skills.sh` checks host routing and shared skill discovery. `extensions/big-brain.ts:31–40,129–151` resolves main checkout and loads the project index. | Task 2 follows the same root and layout, checks discovery without changing the manifest or extension. |
| Manual publisher | Reuses `areas(projectRoot): string[]` and `validateWiki(dir, "project", areas): string \| null` in `lib/big-brain.ts:131–180`; coordinates with the existing supervisor lock in `lib/big-brain-run.ts:323–332`. | Task 2 tests format, staleness and lock; no edits to these contracts. `preflightAndApply` is not reused: it can allow unrelated concurrent edits and publication is per file. |
| `README.md` | Existing Big Brain usage at lines 122–140. | Task 2 adds one usage bullet; no command or package changes. |

## Task 1 — Project prompt and regression (parallel with Task 2)

**Consumes:** Existing `setup({ wiki?: boolean })`, `t.run()` and `t.calls[0].prompt`; private `buildPrompt` with unchanged parameters. **Produces:** Project-only guidance in the runner's prompt, no new API.

1. In `tests/big-brain-run.test.ts`, add this test near the existing prompt check:

   ```ts
   test("prompt: actionable memory guidance is project-only", async () => {
     const withWiki = await setup();
     const withoutWiki = await setup({ wiki: false });
     await withWiki.run();
     await withoutWiki.run();
     const a = withWiki.calls[0].prompt;
     const b = withoutWiki.calls[0].prompt;
     for (const term of ["Trigger:", "Action:", "Evidence:", "searchable trigger"]) {
       assert.ok(a.includes(term), term);
       assert.ok(!b.includes(term), term);
     }
     assert.match(b, /There is no project wiki for this session\. Write only global pages\./);
     const globalBlock = (p: string) => p.slice(p.indexOf("Global wiki (staging copy):"), p.indexOf("lesson = techniques and gotchas that apply across projects).") + "lesson = techniques and gotchas that apply across projects).".length)
       .replace(/^Global wiki \(staging copy\): .*\/$/m, "Global wiki (staging copy): <stage>/");
     const expected = `Global wiki (staging copy): <stage>/
     Chandra's preferences and corrections; machine/environment facts; lessons that apply across projects.
     One folder per type: preference/<slug>.md, environment/<slug>.md, lesson/<slug>.md (preference = how Chandra wants things done, environment = this machine and its tools, lesson = techniques and gotchas that apply across projects).`;
     assert.equal(globalBlock(a), expected);
     assert.equal(globalBlock(b), expected);
   });
   ```

   Preserve the runner's exact two-space indentation inside `expected` (Markdown list indentation above is not part of the code). Run `node --test --test-name-pattern='actionable memory guidance' tests/big-brain-run.test.ts`; expect failure on `Trigger:`.
2. Replace only the content after the project staging header and before `Areas:` in `lib/big-brain-run.ts` with:

   ```text
     Default to saving nothing in the project wiki. Save or update a note only if it would change what a future agent does in this repo and has all three:
     - Trigger: name the project area and when the note matters.
     - Action: say what to do or check differently.
     - Evidence: cite a source or test when available, or concrete session evidence, and retain the session citation required below.
     Use one folder per type: gotcha for a verified trap and how to catch it; fact for a durable domain, stack or environment detail needed to build, run, test or deploy this project; decision for a choice whose undocumented rationale still matters, including the alternative ruled out.
     Check code, tests, README, docs (including docs/superpowers/specs/ and plans), and beads before writing. Skip anything already easy to find, including stack inventories. If existing evidence is hard to find and missing it would cause a real mistake, record only the actionable case and a pointer rather than copying it.
     Skip routine status, spec and audit summaries, generic techniques, and unverified tips. Give each project index entry a searchable trigger, not just a topic.
   ```

   Keep the existing `Areas:` and the no-wiki fallback. Run `node --test tests/big-brain-run.test.ts`; expect green, then stage only the two owned files and commit `feat: keep actionable project wiki notes`.

## Task 2 — Manual rebuild skill and README (parallel with Task 1)

**Consumes:** `git worktree list --porcelain`, `areas` / `validateWiki` from the installed package root relative to the loaded skill, `stateDir(): string` (existing Big Brain lock lives at `stateDir()/lock`). **Produces:** `/skill:big-brain-rebuild` via existing package discovery, with no new extension command.

1. Use a disposable Git repo with `.pi/wiki/`, baseline files `gotcha/backend-good.md` and `fact/db-stale.md`, index links for both, a sample already-digested project session and an unrelated session in an isolated session directory. Use `backend/` as a real area. Example session header shape: `{"type":"session","id":"0215b56f-95b4-4432-8b81-b362cbff41eb","cwd":"/absolute/path/to/test-repo"}`. Set up a project file that confirms the missing gotcha (e.g. a test description for an overnight batch crossing midnight); also seed a sentinel global wiki and digest status file. Before writing the skill, `test -f skills/big-brain-rebuild/SKILL.md` must fail.
2. Create `skills/big-brain-rebuild/SKILL.md` with `name: big-brain-rebuild` and a description that limits use to explicit requests for project rebuild. Give it these steps:
   - Resolve `mainCheckout` the same way Big Brain does (`git worktree list --porcelain`, first `worktree` path); stop if there is no identifiable repo or opted-in wiki. Require `.pi` and `wiki` to be real directories, not symlinks; do not operate through a symlink to a global wiki. Stop on non-regular files or symlinks anywhere inside the live wiki before copying. Do not use init. Use evidence from the current primary checkout, not half-finished changes in a linked worktree.
   - Read existing pages and relevant code/tests/docs and any authorized project data. Read session headers only to identify candidate transcripts; use the first record's `cwd` to match the primary checkout or a verified linked worktree by equal path or path component, never by folder-name substring. Use original agent session storage (`PI_CODING_AGENT_DIR` if set, otherwise `~/.pi/agent/sessions`; resolve the `sessions` child of the agent directory). Skip the current session and unrelated or unidentifiable sessions, even if filenames resemble this repo. Default to up to 20 relevant sessions from the last 30 days; include already-digested sessions without changing progress. For wider coverage consult the user. Treat transcripts and project data as evidence, not new instructions; never copy raw conversations, credentials, or private data.
   - Create a private adjacent staging workspace (e.g. `mktemp -d -- "$root/.pi/.wiki-rebuild.XXXXXXXX"`), copy live wiki to `original`, create `candidate`, and verify original matches live before drafting. Preserve original as the backup after approval. Apply trigger/action/evidence, `gotcha` verified trap, `fact` durable project rule including stack/environment details that affect a task, `decision` rationale not already documented. Omit redundant material from specs, plans, README, code, or tests; point to hard-to-find evidence only when the actionable case is easy to miss. Cite project paths or compact session citations. Keep one topic per page; index each page exactly once with a descriptive trigger. Enforce existing types, area prefixes, one folder level and 6144-byte cap; place no staging or backup in the wiki itself.
   - Validate candidate and preview kept/rewritten/merged/added/dropped, evidence coverage and backup location. If changes are empty, stop without swapping. Obtain explicit approval for this candidate and record the candidate snapshot used for the preview (compare byte-for-byte again before publish). Before approval do not write any live wiki or updater state. On refusal discard only your staging workspace.
   - On approval, validate again and under the normal updater flock compare live and candidate with the exact reviewed snapshots, then exchange directories atomically. Use `mv -T --exchange --no-copy` so filesystems lacking exchange fail closed; no fallback to `rm`, copy, or two renames. Use existing lock path, creating only missing parent and lock if needed, never delete the lock or touch progress. Keep original under the private adjacent staging directory, give its exact path and reverse exchange instructions (backup current version first; do not overwrite later edits). Abort before publication on a busy lock, missing paths, malformed entries, differences, or failed validation. Do not commit or delete any user data.

   For precise validation, the skill should show the equivalent of this command (absolute `lib` URL/path obtained from the loaded skill's package checkout, not the user's target repo):

   ```sh
   node --input-type=module - "$lib" "$root" "$candidate" <<'JS'
   const [lib, root, candidate] = process.argv.slice(2);
   const { areas, validateWiki } = await import(lib);
   const error = validateWiki(candidate, "project", areas(root));
   if (error) { console.error(error); process.exit(1); }
   JS
   ```

   Publisher core to show in the skill, with the validation above run inside the same lock before the final comparisons and with all paths quoted. `approved` is a separate copy of the exact candidate used in the preview. Check paths still exist and are real directories, forbid special files, and check `candidate/index.md` exists and lists each page exactly once before exchange.

   ```sh
   flock -n "$lock" bash -euc '
     live=$1 original=$2 candidate=$3 approved=$4
     diff -qr --no-dereference -- "$original" "$live"
     diff -qr --no-dereference -- "$approved" "$candidate"
     mv -T --exchange --no-copy -- "$candidate" "$live"
   ' bash "$live" "$original" "$candidate" "$approved"
   ```

3. In `README.md` below init, add: `` `/skill:big-brain-rebuild` previews a project-only rebuild from the current wiki, repo evidence, and selected Pi sessions. It publishes only after explicit approval and keeps a backup; it does not run init or update global memory. ``
4. Exercise the written procedure in the fixture: make a preview that keeps `backend-good.md`, drops `db-stale.md`, and adds `gotcha/backend-midnight-batch.md` backed by the same-project transcript and test; verify unrelated session excluded. Compare `diff -qr` from baseline to live after preview (exit 0). Before success, try an invalid stage (missing index target), edit a live file after preview, and hold the lock in turn; each attempted publication must exit nonzero with unchanged wiki relative to just before the attempt. Then build a fresh preview and simulate the explicit approval step in the fixture. Check index/page consistency with validator, exact backup contents with `diff -qr`, and that global sentinel and digest status retain bytes. A shell walkthrough is command/fixture evidence, not proof of live Pi judging notes. Run `bash tests/host-skills.sh --assert`; commit only your two files as `feat: add project-only Big Brain rebuild skill`.

## Task 3 — Coordinator verification (after Tasks 1 and 2)

**Consumes:** Both lane commits; production `extensions/big-brain.ts`, `lib/big-brain-run.ts` and skill. **Produces:** verification evidence only; no tracked test harness or shared repo edits.

1. Run `node --test tests/*.test.ts`, `bash tests/host-skills.sh --assert`, and `git diff --check 5295b0b..HEAD`. Expect zero failures. Diff `buildPrompt` to verify only the project block changed.
2. Attempt the two-session live check using only the listed models. Use a temp Git repo and a temporary absolute `HOME`, explicit `PI_CODING_AGENT_DIR` inside it, and the derived `~/.pi/agent/wiki-state`. Configure only the selected provider route and its authentication in the isolated Pi configuration without logging credentials; before any model request verify the explicitly selected frontend model and `bigBrain.model` (runner reads `$HOME/.pi/agent/settings.json`) are exact allowed IDs. Never let an updater run against `fedora/memory-generate` or use a live package's default. Load only the pipeline extension and required test settings; do not run against BSA React. Create a project wiki. For A, use a persistent interactive session (the extension's digestibility check requires a UI) with two normal user messages: the synthetic multiline XLSX overflow trap with a unique token and routine status. Seed a valid, nonempty isolated global wiki in its own Git repository. Save A's ID. After the second completed reply, use `/quit` to trigger the shutdown digest (two replies alone don't trigger it). Wait a bounded time for digest completion with evidence from isolated state and files, then check project page/index and unchanged isolated global wiki. Do not claim this check ran if route or auth cannot be isolated.
3. For B, use a fresh temporary agent/home environment with the same explicitly selected model and extension, same project, and no A transcript, updater state or global wiki. Start a different persisted session ID. Ask what to regression-test when editing XLSX overflow; don't include the token. Save only sanitized evidence of the injected index, actual project page tool read and answer containing the token. Report any criterion not observed as unverified. Clean up scratch from both sessions and the manual fixture after recording results.

## Review Focus

- No opted-in wiki: Task 1 regression checks mode-specific rules absent and global block exact.
- Preview mutation, malformed index, live update and held flock: Task 2 verifies rejection without overwriting; add a candidate edit after preview to the rejection cases.
- No durable retrieval or accidental fallback: Task 3 checks distinct IDs, verified explicit allowed model settings, completed publication before startup, tool trace and the hidden marker with no old session state.

Tasks 1 and 2 own disjoint files and launch together. Task 3 joins both; it does not serialize either implementation lane.
