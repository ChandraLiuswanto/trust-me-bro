import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm, chmod, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import orcaMail from "../extensions/orca-mail.ts";

const dir = await mkdtemp(join(tmpdir(), "orca-mail-"));
after(() => rm(dir, { recursive: true, force: true }));
const saved = { ...process.env };
after(() => {
  for (const k of ["ORCA_PANE_KEY", "ORCA_CLI_COMMAND", "PI_ORCA_MAIL", "ORCA_STRUCTURED_SESSION"]) saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]);
});

// Fake `orca`: worker-show --dispatch ID prints $dir/res/ID.json (exit 1 if absent), logs the call,
// and blocks while $dir/hold/ID exists. `check` reads a separate legacy mailbox fixture.
const cli = join(dir, "orca");
await writeFile(
  cli,
  `#!/bin/sh
if [ "$2" = check ]; then
  cat "${dir}/res/check.json" 2>/dev/null || exit 1
  exit 0
fi
[ "$2" = worker-show ] || exit 1
echo "$4" >> "${dir}/calls"
while [ -e "${dir}/hold/$4" ]; do sleep 0.02; done
cat "${dir}/res/$4.json" 2>/dev/null || exit 1
`,
);
await chmod(cli, 0o755);

beforeEach(async () => {
  process.env.ORCA_PANE_KEY = "x";
  process.env.ORCA_CLI_COMMAND = cli;
  delete process.env.PI_ORCA_MAIL;
  delete process.env.ORCA_STRUCTURED_SESSION;
  await rm(join(dir, "res"), { recursive: true, force: true });
  await rm(join(dir, "hold"), { recursive: true, force: true });
  await rm(join(dir, "calls"), { force: true });
  await mkdir(join(dir, "res"));
  await mkdir(join(dir, "hold"));
});

const calls = async () => (existsSync(join(dir, "calls")) ? (await readFile(join(dir, "calls"), "utf8")).split("\n").filter(Boolean) : []);
const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const reply = (id: string, state: string, dispatchId = id) =>
  writeFile(join(dir, "res", `${id}.json`), JSON.stringify({ ok: true, result: { dispatchId, state, stage: "x", liveness: "gone" } }));

function load() {
  const handlers: Record<string, Function> = {};
  const events: { name: string; data: any }[] = [];
  orcaMail({ on: (e: string, h: Function) => (handlers[e] = h), events: { emit: (name: string, data: any) => events.push({ name, data }) } } as any);
  const start = (...ids: string[]) =>
    handlers.tool_result({
      toolName: "bash",
      input: { command: "orca orchestration worker-start --json" },
      content: [{ type: "text", text: ids.map((id) => `{"dispatchId":"${id}","taskId":"task_${id}","state":"ready"}`).join("\n") }],
    });
  const inline = (...sections: { id: string; type?: string; payload?: string }[]) =>
    handlers.input({
      source: "rpc",
      text:
        "[Orca: messages, oldest first]\n\n" +
        sections
          .map(
            (s) =>
              `──── From: W (term_w) (${s.type ?? "worker_done"}) ────\nSubject: done\nbody\n[Payload: ${s.payload ?? JSON.stringify({ taskId: "task_x", dispatchId: s.id, outcome: "succeeded" })}]\n[Reply: orca orchestration reply --id msg_1 --body "..."]\n${"─".repeat(40)}`,
          )
          .join("\n\n"),
    });
  const names = (n: string) => events.filter((e) => e.name === n).map((e) => e.data);
  return { handlers, events, start, inline, names };
}

test("six confirmed successes close six rows from one inline report batch", async () => {
  const ids = ["ctx_a", "ctx_b", "ctx_c", "ctx_d", "ctx_e", "ctx_f"];
  const m = load();
  await m.start(...ids);
  for (const id of ids) await reply(id, "succeeded");
  assert.deepEqual(await m.inline(...ids.map((id) => ({ id }))), { action: "continue" });
  await settle();
  assert.deepEqual(m.names("subagent:async-complete").map((d) => d.id).sort(), ids);
  assert.equal(m.names("task:subagent:lifecycle").length, 0);
});

test("failed and stopped dispatches emit a non-success event", async () => {
  const m = load();
  await m.start("ctx_f", "ctx_s");
  await reply("ctx_f", "failed");
  await reply("ctx_s", "stopped");
  await m.inline({ id: "ctx_f" }, { id: "ctx_s" });
  await settle();
  assert.deepEqual(m.names("task:subagent:lifecycle").map((d) => d.id).sort(), ["ctx_f", "ctx_s"]);
  assert.equal(m.names("subagent:async-complete").length, 0);
});

test("unknown, malformed, live, mismatched and unverifiable reports close nothing", async () => {
  const m = load();
  await m.start("ctx_live", "ctx_mis", "ctx_err", "ctx_odd");
  await reply("ctx_live", "ready");
  await reply("ctx_mis", "succeeded", "ctx_other");
  await reply("ctx_odd", "weird");
  await m.inline(
    { id: "ctx_live" },
    { id: "ctx_mis" },
    { id: "ctx_err" },
    { id: "ctx_odd" },
    { id: "ctx_untracked" },
    { id: "x", payload: "{not json" },
    { id: "x", payload: JSON.stringify({ dispatchId: "bad id; rm" }) },
    { id: "ctx_live", type: "status" }, // not a worker_done section
  );
  await settle();
  assert.equal(m.events.filter((e) => e.name !== "subagent:async-started").length, 0);
  assert.ok(!(await calls()).includes("ctx_untracked"));
});

test("mentions outside worker_done sections do not trigger lookups", async () => {
  const m = load();
  await m.start("ctx_q");
  await reply("ctx_q", "succeeded");
  await m.inline({ id: "ctx_q", type: "question" });
  await settle();
  assert.deepEqual(await calls(), []);
  assert.equal(m.names("subagent:async-complete").length, 0);
});

test("one lookup per dispatch in flight, delivery not delayed, retry after failure, no duplicate completion", async () => {
  const m = load();
  await m.start("ctx_p");
  await writeFile(join(dir, "hold", "ctx_p"), "");
  await reply("ctx_p", "succeeded");
  assert.deepEqual(await m.inline({ id: "ctx_p" }), { action: "continue" }); // returns while lookup pends
  await m.inline({ id: "ctx_p" });
  await settle();
  assert.deepEqual(await calls(), ["ctx_p"]);
  assert.equal(m.names("subagent:async-complete").length, 0);
  await rm(join(dir, "hold", "ctx_p"));
  await settle();
  assert.equal(m.names("subagent:async-complete").length, 1);
  await m.inline({ id: "ctx_p" }); // already closed: no new lookup, no duplicate
  await settle();
  assert.equal((await calls()).length, 1);
  assert.equal(m.names("subagent:async-complete").length, 1);

  await m.start("ctx_r");
  await m.inline({ id: "ctx_r" }); // lookup fails (no response yet)
  await settle();
  assert.equal(m.names("subagent:async-complete").length, 1);
  await reply("ctx_r", "succeeded");
  await m.inline({ id: "ctx_r" }); // another report retries
  await settle();
  assert.equal(m.names("subagent:async-complete").length, 2);
});

test("a queued report whose dispatch is still running leaves the row open", async () => {
  const m = load();
  await m.start("ctx_run");
  await reply("ctx_run", "ready");
  await m.inline({ id: "ctx_run" });
  await settle();
  assert.equal(m.events.filter((e) => e.name !== "subagent:async-started").length, 0);
});

test("legacy notice and Bash receipt paths still close rows", async () => {
  const m = load();
  await m.start("ctx_bash", "ctx_legacy");
  await writeFile(join(dir, "res", "check.json"), JSON.stringify({
    ok: true, result: { messages: [{ type: "worker_done", payload: { dispatchId: "ctx_legacy" }, body: "Legacy report" }] },
  }));
  await m.handlers.tool_result({
    toolName: "bash",
    input: { command: "orca orchestration check" },
    content: [{ type: "text", text: '{"type":"worker_done","payload":{"dispatchId":"ctx_bash"}}' }],
  });
  assert.deepEqual(m.names("subagent:async-complete"), [{ id: "ctx_bash" }]);
  const legacy = await m.handlers.input({ text: "You have 1 orchestration message. Run `orca orchestration check --run run_example`." });
  assert.equal(legacy.action, "transform");
  assert.match(legacy.text, /Legacy report/);
  assert.deepEqual(m.names("subagent:async-complete"), [{ id: "ctx_bash" }, { id: "ctx_legacy" }]);
  assert.deepEqual(await m.handlers.input({ text: "hello" }), { action: "continue" });
});

test("native chat sessions leave worker rows to Orca's worker dock", async () => {
  process.env.ORCA_STRUCTURED_SESSION = "1";
  const m = load();
  await m.start("ctx_n1", "ctx_n2");
  await reply("ctx_n1", "succeeded");
  await m.inline({ id: "ctx_n1" });
  await settle();
  assert.deepEqual(m.events, []);
});
