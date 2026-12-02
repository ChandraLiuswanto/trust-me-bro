# Orca Mail Worker Completion Design

**Status:** Done (since 2026-12-02 15:16 WIB)

## Problem

`extensions/orca-mail.ts` opens Pi subagent rows from Orca worker-start receipts. Its legacy mail handler recognizes “You have N orchestration messages” notices, but the six CODEC completion reports arrived as inline structured `worker_done` messages. The reports reached the chat without closing those rows.

## Design

When Pi receives an inline Orca `worker_done` report, use it to trigger a read-only `orca orchestration worker-show --dispatch <id>` check for matching dispatches this extension is already tracking. Only close a row when Orca confirms that exact dispatch has reached a terminal state; use the confirmed outcome to distinguish success from failure or stop. Leave the report text and normal delivery untouched. The legacy notice and Bash receipt paths keep working.

Ignore unknown IDs and duplicate reports. A report for an active worker, an unrecognized response, or a failed lookup must not close a row or block delivery. Do not add a poller, modify Orca’s native popover, or rewrite existing chat history.

## Verification

Replay sanitized examples of the inline report format through the extension with a mocked CLI. Verify that six successfully settled dispatches close their six rows, and that a failed or stopped dispatch does not show as a success. Also check that duplicate reports close a row only once, that active, unknown, and unverifiable dispatches are not closed, and that inline mail and legacy notice handling still work. Verify that the native mail path reaches the Pi hook this fix uses before claiming end-to-end coverage.

## Status History

- 2026-12-02 15:07 WIB: Draft
- 2026-12-02 15:07 WIB: Waiting approval
- 2026-12-02 15:09 WIB: Approved
- 2026-12-02 15:16 WIB: Done
