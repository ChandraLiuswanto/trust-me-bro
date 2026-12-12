import { appendFile, copyFile, mkdir, readdir, readFile, rename, rm, rmdir, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import {
  GLOBAL_TYPES,
  INDEX_CAP,
  MAX_PAGE_LINES,
  PROJECT_TYPES,
  areas,
  chunk,
  citation,
  condense,
  globalWiki,
  parseEntries,
  projectWiki,
  sliceAfter,
  stateDir,
  userCount,
  validateWiki,
  writeAtomic,
  type Chunk,
  type Reg,
  type SessState,
  type State,
} from "./big-brain.ts";

export type Deps = {
  home: string;
  runChild: (prompt: string, roots: string[], timeoutMs: number) => Promise<number>; // exit code
  bdMemories: (projectRoot: string) => Promise<string>; // "" if bd absent or no .beads/
  now: () => Date;
  pidAlive: (pid: number) => boolean;
};
export type WikiPair = { staged: string; live: string; hashes: Map<string, string> }; // hashes: live page path -> sha256 at staging time

const CHILD_TIMEOUT = 5 * 60_000;
const MAX_FAILURES = 3;
const exec = promisify(execFile);
const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
const readOr = (p: string) => readFile(p, "utf8").catch(() => null);

// index.md plus type/x.md, one folder level; skips .git and dot-entries
async function mdFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const d of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (d.name.startsWith(".")) continue;
    if (d.isFile() && d.name === "index.md") out.push(d.name);
    if (!d.isDirectory()) continue;
    for (const f of await readdir(join(dir, d.name), { withFileTypes: true }))
      if (f.isFile() && f.name.endsWith(".md") && !f.name.startsWith(".")) out.push(`${d.name}/${f.name}`);
  }
  return out;
}

// removes the type dirs of these paths that are now empty
async function rmEmptyDirs(root: string, paths: string[]): Promise<void> {
  for (const d of new Set(paths.filter((p) => p.includes("/")).map(dirname)))
    await rmdir(join(root, d)).catch((e) => {
      if (!["ENOTEMPTY", "ENOENT", "EEXIST"].includes(e.code)) throw e;
    });
}

async function stage(live: string, staged: string): Promise<Map<string, string>> {
  await mkdir(staged, { recursive: true });
  const hashes = new Map<string, string>();
  for (const f of await mdFiles(live)) {
    hashes.set(f, sha(await readFile(join(live, f))));
    await mkdir(dirname(join(staged, f)), { recursive: true });
    await copyFile(join(live, f), join(staged, f));
  }
  return hashes;
}

// shortcut: if apply fails or the supervisor dies mid-publish, a chunk can be half-published until the next run redoes
// it. Each page stays whole, since every write is a rename. Upgrade to a publish journal if this is ever seen.
// returns, per pair, the page paths written or deleted
export async function preflightAndApply(pairs: WikiPair[]): Promise<string[][] | "conflict"> {
  const plans: { live: string; writes: [string, string][]; deletes: string[] }[] = [];
  for (const { staged, live, hashes } of pairs) {
    const names = await mdFiles(staged);
    const writes: [string, string][] = [];
    const deletes: string[] = [];
    for (const f of names) {
      const next = await readFile(join(staged, f), "utf8");
      const cur = await readOr(join(live, f));
      if (cur === next) continue;
      if ((cur === null ? undefined : sha(cur)) !== hashes.get(f)) return "conflict";
      writes.push([f, next]);
    }
    for (const [f, h] of hashes) {
      if (names.includes(f)) continue;
      const cur = await readOr(join(live, f));
      if (cur === null) continue;
      if (sha(cur) !== h) return "conflict";
      deletes.push(f);
    }
    plans.push({ live, writes, deletes });
  }
  for (const { live, writes, deletes } of plans) {
    for (const [f, text] of writes) {
      const target = join(live, f);
      await mkdir(dirname(target), { recursive: true });
      const tmp = join(dirname(target), `.${basename(f)}.${randomBytes(4).toString("hex")}.tmp`);
      await writeFile(tmp, text);
      await rename(tmp, target);
    }
    for (const f of deletes) await unlink(join(live, f));
    await rmEmptyDirs(live, deletes);
  }
  return plans.map((p) => [...p.writes.map(([f]) => f), ...p.deletes]);
}

function buildPrompt(o: {
  cite: string; global: string; project: string | null; areas: string[];
  globalIndex: string; projectIndex: string; bd: string; chunk: string;
}): string {
  const project = o.project
    ? `Project wiki (staging copy): ${o.project}/
  Default to saving nothing in the project wiki. Save or update a note only if it would change what a future agent does in this repo and has all three:
  - Trigger: name the project area and when the note matters.
  - Action: say what to do or check differently.
  - Evidence: cite a source or test when available, or concrete session evidence, and retain the session citation required below.
  Use one folder per type: gotcha for a verified trap and how to catch it; fact for a durable domain, stack or environment detail needed to build, run, test or deploy this project; decision for a choice whose undocumented rationale still matters, including the alternative ruled out.
  Check code, tests, README, docs (including docs/superpowers/specs/ and plans), and beads before writing. Skip anything already easy to find, including stack inventories. If existing evidence is hard to find and missing it would cause a real mistake, record only the actionable case and a pointer rather than copying it.
  Skip routine status, spec and audit summaries, generic techniques, and unverified tips. Give each project index entry a searchable trigger, not just a topic.
  Areas: ${o.areas.join(", ")} (db = schema and migrations, cross = spans apps).`
    : "There is no project wiki for this session (not a git repo). Write only global pages, and skip lessons that only matter to one project.";
  return `You maintain a memory wiki of notes from Pi coding sessions with Chandra. Below is one chunk of a past session transcript. Update the wiki staging copies so future sessions benefit, using only the read, write and edit tools. Write only inside the staging dirs below (one type folder level deep), never anywhere else.

Global wiki (staging copy): ${o.global}/
  Chandra's preferences and corrections; machine/environment facts; lessons that apply across projects.
  A lesson about one project's domain, data, stack or tests belongs in the project wiki, not here. Put it in global only if it would change work in unrelated repos too.
  One folder per type: ${GLOBAL_TYPES.map((t) => `${t}/<slug>.md`).join(", ")} (preference = how Chandra wants things done, environment = this machine and its tools, lesson = techniques and gotchas that apply across projects).
${project}

Rules:
- The default is to write nothing. Keep only what a future session would want, and that isn't already in APPEND_SYSTEM.md, AGENTS.md, CLAUDE.md, bd, or the repo's own docs (README.md, docs/, a hand-written wiki/). You may read those but never write there; link to them instead of copying.
- Don't restate a spec or plan; if the repo's docs cover it, write nothing.
- Don't record session history: no worktree paths, branch names, commit hashes, test counts, merge/push/deploy status or review/approval narration, or what a plan, spec or review said or required.
- Rewrite pages; don't just append. Merge duplicates. When a newer session contradicts a fact, replace it and keep the newer citation. To delete a page, overwrite it with empty content.
- Every fact line ends with this session's citation: ${o.cite}
- Caps: about ${MAX_PAGE_LINES} lines per page, index entries one line each.
- Never write secrets: keys, tokens, passwords, auth URLs, private user data.
- Name every page <type>/<slug>.md (slug: lowercase a-z, 0-9, -) using that wiki's types (${PROJECT_TYPES.join(", ")} for the project wiki); project pages are <type>/<area>-<slug>.md. Each project page name MUST start with one of these areas: ${o.areas.join(", ")}. Good: gotcha/backend-formula-injection.md. Rejected: gotcha/formula-injection.md: no area. A page without a listed area is rejected and the whole update is thrown away. Exactly one folder level. Put a fact on the page of the type it belongs to. No other files; index.md sits only at the wiki root.
- Keep each wiki's index.md in sync with its pages: one line per page under a "### <type>" heading per non-empty folder. Each line is "- [type/name](type/name.md): <the concrete topics on the page>", with links relative to the wiki root, e.g. "commit messages, reply length, review habits", not "preferences". Exception: a preference line is injected into every session, so it states the rule itself as a short instruction an agent can follow without opening the page, e.g. "show money in full with dot thousands separators (Rp 1.250.000), never m/bn", not "money formatting". Setup facts (which model or setting is configured where) are environment pages, not preferences.
- Keep each index.md under ${INDEX_CAP} bytes (INDEX_CAP; current size: global ${Buffer.byteLength(o.globalIndex)} bytes, project ${Buffer.byteLength(o.projectIndex)} bytes). If an update would exceed the cap, merge related pages or shorten lines.

Current global index.md:
${o.globalIndex.trim() || "(empty)"}

Current project index.md:
${o.projectIndex.trim() || "(empty)"}

bd memories (atomic project facts; mention or link, never copy):
${o.bd.trim() || "(none)"}

<transcript>
${o.chunk}
</transcript>`;
}

async function runChunk(deps: Deps, sd: string, reg: Reg, cite: string, c: Chunk): Promise<void> {
  const run = join(sd, "runs", randomBytes(6).toString("hex"));
  try {
    const gLive = globalWiki(deps.home);
    // every git project gets a project wiki; the live dir is only created once a page is written
    const pLive = reg.projectRoot ? projectWiki(reg.projectRoot) : null;
    const pairs: WikiPair[] = [{ staged: join(run, "global"), live: gLive, hashes: await stage(gLive, join(run, "global")) }];
    if (pLive) pairs.push({ staged: join(run, "project"), live: pLive, hashes: await stage(pLive, join(run, "project")) });
    const A = reg.projectRoot ? areas(reg.projectRoot) : [];
    const prompt = buildPrompt({
      cite,
      global: pairs[0].staged,
      project: pLive && pairs[1].staged,
      areas: A,
      globalIndex: (await readOr(join(gLive, "index.md"))) ?? "",
      projectIndex: (pLive && (await readOr(join(pLive, "index.md")))) ?? "",
      bd: pLive && reg.projectRoot ? await deps.bdMemories(reg.projectRoot) : "",
      chunk: c.text,
    });
    const code = await deps.runChild(prompt, pairs.map((p) => p.staged), CHILD_TIMEOUT);
    if (code !== 0) throw new Error(`child exited ${code}`);
    // the child has no delete tool; an emptied page means "remove it"
    for (const p of pairs)
      for (const f of await mdFiles(p.staged))
        if (!(await readFile(join(p.staged, f), "utf8")).trim()) {
          await unlink(join(p.staged, f));
          await rmEmptyDirs(p.staged, [f]);
        }
    for (const [i, p] of pairs.entries()) {
      const err = validateWiki(p.staged, i === 0 ? "global" : "project", A);
      if (err) throw new Error(`validation: ${err}`);
    }
    const changed = await preflightAndApply(pairs);
    if (changed === "conflict") throw new Error("conflict: live wiki edited during run");
    const files = changed[0];
    if (files.length) {
      // pathspec add/commit: never sweep in stray files or the user's own staged edits
      // shortcut: a page published before a git failure stays uncommitted until a later run changes it, upgrade with the publish journal
      await exec("git", ["add", "-A", "--", ...files], { cwd: gLive });
      await exec("git", ["-c", "user.name=big-brain", "-c", "user.email=big-brain@localhost", "commit", "-q", "-m", `big brain: ${cite}`, "--", ...files], { cwd: gLive });
    }
  } finally {
    await rm(run, { recursive: true, force: true });
  }
}

async function digest(deps: Deps, sd: string, reg: Reg, final: boolean, save: (s: SessState) => Promise<void>, s: SessState) {
  const entries = parseEntries((await readOr(reg.sessionFile)) ?? "");
  if (!entries.length) return;
  const end = entries[entries.length - 1].id;
  const head = entries.find((e) => e.type === "session");
  const cite = citation(reg.sessionFile, head?.id ?? end, head?.timestamp ?? deps.now().toISOString());
  const slice = sliceAfter(entries, s.marker, end);
  // failures > 0 means a slice that passed the gate was cut short; its remainder must still be digested
  if (userCount(slice) < 2 && s.failures === 0) {
    if (final) await save({ ...s, marker: end, status: "done" });
    return;
  }
  for (const c of chunk(condense(slice), end)) {
    try {
      await runChunk(deps, sd, reg, cite, c);
      s = { ...s, marker: c.lastId };
      await save(s);
    } catch (e) {
      const failures = s.failures + 1;
      await appendFile(join(sd, "log"), `${deps.now().toISOString()} ${reg.sessionFile} ${(e as Error).message}\n`);
      await save({ ...s, failures, status: failures >= MAX_FAILURES ? "skipped" : s.status });
      return;
    }
  }
  await save({ ...s, marker: end, failures: 0, status: final ? "done" : s.status });
}

// the transaction body; the CLI entry below runs it only while holding the flock on <stateDir>/lock
export async function main(argv: string[], deps: Deps): Promise<void> {
  const { values: a } = parseArgs({
    args: argv,
    options: { mode: { type: "string" }, session: { type: "string" }, final: { type: "boolean" }, project: { type: "string" } },
  });
  const sd = stateDir(deps.home);
  await mkdir(sd, { recursive: true });
  const gw = globalWiki(deps.home);
  if (!existsSync(join(gw, ".git"))) {
    await mkdir(gw, { recursive: true });
    await exec("git", ["init", "-q"], { cwd: gw });
  }
  const regs: Reg[] = [];
  for (const f of await readdir(join(sd, "sessions")).catch(() => [] as string[])) {
    try {
      regs.push(JSON.parse((await readFile(join(sd, "sessions", f), "utf8"))));
    } catch {
      // skip unreadable record
    }
  }
  const statePath = join(sd, "state.json");
  const loadState = async (): Promise<State> => JSON.parse((await readOr(statePath)) || "{}");
  const state = await loadState().catch(() => ({}) as State);
  const get = (f: string): SessState => state[f] ?? { marker: null, failures: 0, status: "active" };
  const picked =
    a.mode === "session"
      ? regs.filter((r) => r.sessionFile === a.session && get(r.sessionFile).status !== "skipped")
      : regs.filter((r) =>
          r.projectRoot === (a.project ?? null) && !deps.pidAlive(r.pid) && !["done", "skipped"].includes(get(r.sessionFile).status))
          .sort((x, y) => basename(x.sessionFile).localeCompare(basename(y.sessionFile))); // ISO-timestamp names: oldest first
  for (const reg of picked) {
    const save = async (s: SessState) => {
      const cur = await loadState().catch(() => ({}) as State);
      cur[reg.sessionFile] = s;
      await writeAtomic(statePath, JSON.stringify(cur, null, 2));
    };
    await digest(deps, sd, reg, a.mode === "session" && !!a.final, save, get(reg.sessionFile));
  }
}

async function model(home: string): Promise<string> {
  try {
    return JSON.parse(await readFile(join(home, ".pi", "agent", "settings.json"), "utf8")).bigBrain?.model || "fedora/memory-generate";
  } catch {
    return "fedora/memory-generate";
  }
}

export function pidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false; // pid 0 would signal our own process group
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

export const realDeps: Deps = {
  home: homedir(),
  async runChild(prompt, roots, timeoutMs) {
    const guard = fileURLToPath(new URL("./big-brain-guard.ts", import.meta.url));
    const args = ["-p", "--no-session", "--no-extensions", "-e", guard, "--model", await model(homedir()), "--tools", "read,write,edit", prompt];
    const child = spawn("pi", args, { env: { ...process.env, PI_BIG_BRAIN: "off", BIG_BRAIN_ROOTS: roots.join(":") }, stdio: "ignore" });
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    return new Promise((resolve) => {
      child.on("error", () => resolve(127));
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve(code ?? 1);
      });
    });
  },
  async bdMemories(root) {
    if (!existsSync(join(root, ".beads"))) return "";
    return exec("bd", ["memories"], { cwd: root }).then((r) => r.stdout, () => "");
  },
  now: () => new Date(),
  pidAlive,
};

const log = (msg: string) => appendFile(join(stateDir(), "log"), `${new Date().toISOString()} supervisor ${msg}\n`).catch(() => {});

if (import.meta.main) {
  const argv = process.argv.slice(2);
  if (process.env.BIG_BRAIN_LOCKED === "1") {
    delete process.env.BIG_BRAIN_LOCKED;
    main(argv, realDeps).catch((e) => log((e as Error).message));
  } else {
    // kernel lock: freed when the holder dies, so nothing stale is ever broken; the lock file is never unlinked
    // (a waiter would lock a deleted inode). Exit 75 = held by another run, a quiet no-op.
    await mkdir(stateDir(), { recursive: true });
    const child = spawn("flock", ["-n", "-E", "75", join(stateDir(), "lock"), process.execPath, fileURLToPath(import.meta.url), ...argv],
      { env: { ...process.env, BIG_BRAIN_LOCKED: "1" }, stdio: "inherit" });
    child.on("error", (e) => log(`flock unavailable, not running: ${e.message}`)); // fail closed
    child.on("close", (code) => { process.exitCode = code ?? 1; });
  }
}
