---
name: verification-before-completion
description: Use when you are about to claim work is complete, fixed, or passing, or before committing or opening a pull request.
---

# Verification Before Completion

## The iron law

**No completion claim without fresh verification evidence.** Run the check on the current changes in this turn. If you haven't run it, or can't run it, say what remains unverified.

## The gate

Before making a claim:

1. Identify the command that would prove it.
2. Run the full command. Don't use a narrower check to support a broader claim.
3. Read the output and exit code. Check for failures, skipped checks, or results that don't cover the claim.
4. Claim only what the evidence shows. If the check fails, report the failure and the evidence instead.

## Common failures and red flags

| If you hear yourself say | Check instead |
|---|---|
| “It should pass.” | Run the relevant tests and read the results. |
| “It builds; the tests are fine.” | Run the tests. The build proves only that it builds. |
| “It passed earlier.” | Run it again against the current changes. |
| “Someone said it's done.” | Run the check yourself and inspect the result. |
| “The regression test passed.” | Confirm it failed for the expected reason before the fix and passes after it. |

## In git-gud

- Before you say all beads in the run are done, run `bd list -l "$L" --exclude-label gg-finding --all -n 0 --json` with the run label in `L`. Check that it returns the run's beads and that every bead is `closed`. `gg-finding` beads are open follow-ups and do not count.
- Run the project's full suite before showing the integration menu. If it fails, report the failure and stop without showing the menu.
