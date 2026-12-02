# Orca Mail Worker Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax.

**Goal:** Close extension-owned Pi subagent rows when inline `worker_done` reports refer to confirmed finished Orca workers.

**Architecture:** Treat inline mail as a hint, not status: extract IDs from the payload of formatted worker-done sections, check tracked IDs with a read-only `worker-show`, and emit the existing lifecycle event only for the exact confirmed dispatch. Mail delivery remains unchanged; do not poll.

**Tech stack:** TypeScript, Pi extension API, Orca CLI, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-02-orca-mail-worker-completion-design.md`

## Global Constraints

Work in `/home/chandraliuswanto/trust-me-bro`. No dependencies, app changes, persistent state, history edits or new polls. One owner for the extension and its regression tests.

## Blast Radius

| Changed | Dependents found | Handling |
|---|---|---|
| Default extension `pi.on('input')` at `extensions/orca-mail.ts:189` | Pi input hooks; package directory discovery (`package.json:21–22`); legacy notice path in this handler | Task 1 adds a non-transforming inline branch. Do not change discovery or legacy behavior. |
| Dispatch completion bookkeeping and event at `extensions/orca-mail.ts:163–177` | Existing Bash receipt handler at lines 180–187 and legacy notice handler at lines 190–205; Orca status extension consumes the existing events | Task 1 reuses existing event path, checking for duplicate work and preserving legacy/Bash behavior. |
| New inline mail extraction and status verification in `extensions/orca-mail.ts` | New inline branch only; CLI boundary is `worker-show` via existing `orcaJson` | Task 1 validates exact active ID and recognised terminal state. No changes to `parseNotice`, `findStarts`, `findDone`, or CLI schema. |
| `tests/orca-mail.test.ts` | `node --test` convention in `tests/`; no production caller | Task 1 adds the regression. |

## Review Focus

Test multiple completion sections, ignored unrelated or malformed payloads, repeated reports while a lookup is pending, failed/mismatching status responses, and an already queued live worker report whose dispatch is still running. Verify the real native prompt reaches Pi’s hook rather than assuming an isolated extension test proves it.

### Task 1: Reconcile inline completion mail

**Files:** `extensions/orca-mail.ts`; `tests/orca-mail.test.ts`.

- [ ] Trace the v1.4.285 structured mail handoff through the native queue into Pi RPC prompt processing and the extension input hook. The actual journal shape is a `──── From: … (worker_done) ────` section with `[Payload: {"taskId":"task_x","dispatchId":"ctx_x","outcome":"succeeded"}]`. `worker-show --dispatch` returns a flat `result` with `dispatchId`, `state`, `stage` and `liveness`; live probes confirmed a settled success with `state: 'succeeded'`. If the native handoff does not reach the hook, stop and report the blocker rather than claiming the replay covers it.
- [ ] Write failing hook-level `node:test` cases that start workers through the Bash handler and inject sanitized inline mail with mocked CLI responses. Assert six ended events for six confirmed successes, a non-success event for failed/stopped responses, zero events for unknown/malformed/live/mismatched/unverifiable responses, at most one in-flight lookup per dispatch and no duplicate completion, unchanged inline delivery even while a lookup is pending, and unchanged notice and Bash receipt handling. Run `node --test tests/orca-mail.test.ts` and record the expected failure.
- [ ] Parse payload dispatch IDs only within worker-done report sections, validate their format and intersect with the tracked set. For each distinct active ID, verify with `orcaJson(['orchestration', 'worker-show', '--dispatch', id])`. Accept exact ID plus known terminal state only (confirm the current CLI vocabulary before coding). Use existing success/non-success event path. Run checks without waiting in the inline input branch; handle errors without disrupting mail or forgetting the worker. Keep at most one pending check per ID and allow another report to retry after failure. Do not add or expose a general parser API for tests.
- [ ] Run `node --test tests/orca-mail.test.ts`, `node --test tests/*.test.ts`, and `git diff --check`; record results and distinguish source tracing from a live test. Commit only the owned files.
