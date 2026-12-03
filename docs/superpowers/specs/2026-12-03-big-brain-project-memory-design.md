# Big Brain: Project Memory Worth Keeping

**Status:** Done (since 2026-12-03 10:41 WIB)

## Why

Project memory should carry hard-won, repo-specific knowledge into a fresh Pi session. BSA React's `.pi/wiki/` has useful regression cases, such as testing a multiline XLSX description at the overflow template boundary. It also has notes that repeat specs, record old delivery status, or summarize a whole audit. Those take up space in the index without helping the next agent decide what to do.

## Approach

Keep the existing `.pi/wiki/` format and tighten only the project-specific portion of the automatic updater prompt in `lib/big-brain-run.ts`. [Pi-blackhole can collect and filter notes from past project sessions for Markdown export](https://github.com/k0valik/pi-blackhole/blob/72f1d646c06b008eb4cefb797b9f80ab95828b95/src/commands/blackhole-export.ts#L248-L262), but the export still needs curation and does not maintain or load Big Brain's wiki index in a fresh session. Keep Big Brain for that job. Don't add a second model pass before testing the stricter prompt.

The project updater defaults to saving nothing. Save or update a note only when all three are present:

1. **Trigger:** Name the project area and the condition that makes the note relevant.
2. **Action:** Say what a future agent should check or do differently.
3. **Evidence:** Support it with a source or test reference where available, or with concrete evidence in the session. Keep the existing session citation.

Keep the existing `gotcha`, `fact`, and `decision` types. A fact or decision earns a page only if it changes what a future agent should do and isn't already easy to find in code, tests, docs, or beads. A regression test can support a note when the reason to run it in that situation isn't obvious. Skip routine status, spec summaries, generic techniques, and unverified tips. Use searchable index summaries that name the trigger, not just the topic.

## Manual rebuild: `big-brain-rebuild`

Add a shared Pi skill at `skills/big-brain-rebuild/SKILL.md`. When explicitly invoked, it rebuilds only the current project's `.pi/wiki/` from three sources: the existing wiki, current project evidence (code, tests, docs and relevant data the user authorizes), and selected Pi session history belonging to that project. Use current project evidence to check historical claims. Read a bounded selection of sessions, including already-digested ones when relevant; state which sessions or date range were covered rather than claiming a complete replay. Don't read unrelated projects' sessions or copy secrets, private data, or raw transcripts into the wiki.

Apply the same trigger, action and evidence rule. Keep, rewrite, merge or drop existing notes as warranted. Add missing notes only if the evidence supports them. Rebuild the index from the resulting pages, using the existing project format, page types, area prefixes and index limit. Keep evidence references that a later session can follow without needing the original chat in context.

Stage the proposed rebuild outside the live wiki and show the user what would be kept, rewritten, added or dropped. Do not publish without explicit approval. Before publishing, validate the staged wiki, verify that the live wiki has not changed since the preview, and make a recoverable backup. If validation fails or the live wiki changed, leave it untouched. If no project or opted-in wiki can be identified, stop rather than creating one. Never call `/big-brain-init` for a rebuild: it can update the global wiki and does not replay already-digested sessions. Do not alter global memory or normal updater progress.

## Scope and safeguards

- Leave the global wiki's prompt rules, storage, and loading unchanged. Leave the shared updater rules unchanged.
- Keep project opt-in, `/big-brain-init`, session-start loading, page format, and index limits as they are. No new settings, dependencies, or automatic model passes.
- The automatic updater does not bulk-prune or migrate existing pages. The manual skill may propose those changes, but approval is required to publish. Don't edit BSA React's live wiki during verification; use a temporary project and isolated wiki state with a synthetic example based on BSA React.
- Leave exact prompt wording, manual staging details, and test setup to the builder. Don't require a live model test in the default test suite.

## Acceptance

1. A focused regression check confirms that the stricter rules appear only for projects with a wiki and that the global prompt text is unchanged.
2. Run Pi with a temporary `HOME`, `PI_CODING_AGENT_DIR`, and wiki state so the test cannot touch the live global wiki or digest progress. In session A, give the updater a synthetic multiline XLSX overflow example with a distinctive detail absent from the project's files, plus a routine project status update. Wait for publication to finish and inspect the project wiki: the page and index describe the gotcha and what to test, no status note is saved, and the isolated global wiki is unchanged for these project-only inputs.
3. Start session B in the same temporary project with a new session ID, after publication. Keep session A's transcript and updater artifacts out of B's reach while leaving the project wiki in place. Ask what to check when changing the XLSX overflow path without giving the answer. Verify from the tool trace that B reads the saved page found via `.pi/wiki/index.md`, then gives the saved regression check including the distinctive detail. If the live check can't run, report it as unverified.
4. Existing Big Brain tests still pass. A repo without `.pi/wiki/` still gets global memory only.
5. Exercise `big-brain-rebuild` on an isolated wiki with a useful old note, a stale note, and a missing gotcha supported by that project's session history and current repo evidence. Confirm that the preview keeps, drops, and adds the right notes, and that the project wiki is untouched until approval. After approval, verify that the published index matches the pages, the original wiki is recoverable, and global files and normal digest progress are unchanged. Verify on the fixture that live edits after preview prevent publication.

## Status History

- 2026-12-03 00:33 WIB: Waiting approval
- 2026-12-03 00:37 WIB: Revised: add the manual, project-only `big-brain-rebuild` skill using the wiki, project evidence, and Pi session history.
- 2026-12-03 00:37 WIB: Revised: incorporate Astra's Blackhole export clarification and strengthen the fresh-session isolation and recall checks.
- 2026-12-03 00:37 WIB: Waiting approval
- 2026-12-03 00:50 WIB: Approved (`lgtm`).
- 2026-12-03 01:11 WIB: Implementation passed independent review with no findings. Node tests, host-skill checks, and the rebuild shell fixture passed. Isolated live sessions showed project publication and recall; the harness exited on an extra assertion about B-local state after the recall checks passed. Awaiting the integration decision.
- 2026-12-03 10:41 WIB: User authorized a local merge into `main` on the existing evidence, with no push or live rerun.
