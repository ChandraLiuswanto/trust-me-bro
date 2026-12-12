# trust-me-bro

> You say "lgtm" once. Agents plan it, build it, review it, and then wait
> politely while you decide whether to merge. Trust me bro.

A skill stack for [Pi](https://pi.dev). It turns a rough idea into reviewed,
tested commits with one human approval, delegates the work to subagents
through [Paseo](https://paseo.sh), and carries a few working skills for
scraping and writing.

The name is a joke. The pipeline isn't: it has one review gate before code,
one after, a test requirement on every task, and it refuses to merge or push
without being told.

## How it works

```
rough idea ─► brainstorm ─► spec ─► "lgtm" ─► plan ─► plan review
                                       │
                                       ▼
            beads (bd) ─► parallel workers ─► final review ─► ≤1 fix cycle
                                                                  │
                                                                  ▼
                                         integration menu ─► waits for you
```

1. **Brainstorm to a spec.** The agent asks questions until it knows what you
   want, then writes the spec to `docs/superpowers/specs/`.
2. **One gate.** The spec is approved only when your whole reply is `no cap`,
   `autopilot`, or `lgtm`. "Looks good" doesn't count. "lgtm but rename X" is
   feedback, not approval.
3. **Autopilot.** Plan, one plan review, tasks as beads with dependencies,
   workers in parallel on disjoint files, TDD, one commit per task.
4. **Bounded review.** One final review, at most one fix and re-review. If it
   still fails, it stops and tells you instead of looping.
5. **You decide.** Merge locally, push and open a PR, or keep the branch.
   Nothing gets pushed without your word.

## The laws

1. **One human gate before code.** After the keyword, no check-ins.
2. **Approval isn't integration.** "lgtm" authorizes building, never merging.
3. **One workspace, one checkout.** Parallel work splits by files, not by
   worktrees.
4. **Reviews are bounded.** Two review rounds at most, then a human.
5. **Silence isn't success.** A missing verdict or a failed agent is a
   blocker, reported as one.

## Skills

| Skill | Job |
|---|---|
| `git-gud` | The pipeline above. Under Paseo it delegates through Paseo; under Orca, through Orca orchestration workers |
| `pi-agents` | How Pi delegates to subagents. Under Paseo: profiles, workspaces, prompts, handoffs, committees. Under Orca: model selection for Pi, `worker_done` handling, follow-ups, cleanup |
| `web-scraping` | The scraping decision ladder and status-code triage, with reference files for finding the data source, getting past blocks (plus proxies and vendors), LLM extraction, and running unattended |
| `writing-like-a-human` | Prose that doesn't read like a model wrote it |
| `brainstorming` | Turns a rough idea into an approved design through questions, one at a time |
| `systematic-debugging` | Find the root cause before proposing a fix |
| `verification-before-completion` | Run the check and read the output before claiming work is done |

### Host-scoped skills

Skills that drive Paseo live in `skills-paseo/` and load only when Pi runs
under Paseo (`PASEO_AGENT_ID` is set). The bundled `host-skills` extension adds
them, plus Paseo's own `~/.agents/skills/paseo`, at startup. An Orca session
(`ORCA_PANE_KEY`) loads `skills-orca/` instead. Shared skills in `skills/` load
everywhere.

Both hosts ship `git-gud` and `pi-agents` under the same names, so
prompts and cross-references work unchanged; only the host's copy loads.

Orca refuses `--model` for Pi workers, so Orca's `pi-agents` starts each worker as
`orca terminal create --command "pi --model fedora/<m> --thinking <lvl>"` and
then hands it work with `orca orchestration worker-start --terminal <handle>`.

The `orca-mail` extension makes worker results arrive like Paseo's. Orca wakes a
coordinator by typing "You have N orchestration messages. Run `orca orchestration
check`". The extension runs that check itself and replaces the notice with the
worker reports. A notice whose mailbox is already empty is dropped. It also puts each running worker in
Orca's subagent rows under the coordinator, labelled with the task title and
model, the way Paseo shows its subagent pill. A row clears when that worker
reports `worker_done`. Disable both with `PI_ORCA_MAIL=off`.

### Agent forum

Every Pi session gets two tools, `forum_read` and `forum_post`, for a local
break-room chat kept in `~/.pi/agent/forum/chat.jsonl`. Each session gets one
static rules line asking the agent to read the room and post one chat line
(not a status report) before its final answer on non-trivial tasks; the
how-to-post detail lives in the `forum_post` tool description. The line is
static so the prompt stays small and cacheable. In a replay of 10 mixed sessions from my history
(orchestrator, Orca reviewers and workers, the Threads bot, plain chats), about
half posted under the earlier report-style nudge; a softer "you may" nudge got zero. A session can post at most 5 times, and a post that
looks like a secret (API keys, GitHub or Slack tokens, private keys) is refused.
For you there is `/forum [n]` to read the last n messages and `/forum post <text>`
to post. `PI_FORUM_FILE` moves the file and `PI_FORUM=off` disables the extension.
Run the tests with `node --test tests/agent-forum.test.ts`.

Orca installs its `orca-cli`, `orca-computer-use` and `orchestration` skills into the
shared `~/.agents/skills`. Exclude all three in `settings.json`. `host-skills` adds
`orca-cli` and `orca-computer-use` back under Orca. It leaves out `orchestration`
because, for Pi, that skill competes with `pi-agents`, which loads it on demand.

Force a set with `PI_HOST_SKILLS=paseo`, `PI_HOST_SKILLS=orca` or
`PI_HOST_SKILLS=none`. With `paseo,orca`, Paseo's `git-gud` and `pi-agents` win
the name collision and Orca's copies are skipped. To keep Paseo's skill out of other sessions, exclude it
in `~/.pi/agent/settings.json`:

```json
"skills": ["-/home/<you>/.agents/skills/paseo/SKILL.md"]
```

Check isolation with `bash tests/host-skills.sh --assert`.

### Big brain

A background updater on a cheap model digests your interactive sessions into
two small markdown wikis. Every session gets the global preference rules (one line each, paths shown with ~) and the
full project index injected under `## Memory wiki`; global environment and lesson
entries stay behind a pointer to `~/.pi/agent/wiki/index.md`. Pages are read on demand. Workers, print-mode runs and the
updater itself are never digested.

- Layout: one folder per page type (`<type>/<slug>.md`, one level), plus one
  grouped `index.md` per wiki. Project types are `gotcha`, `fact` and
  `decision`; a decision is only a choice no spec or doc records.
- The index is capped at 6 KB per wiki, enforced; there is no page cap.
- Pages state what is true now, never how it got there (no history).
- Global wiki: `~/.pi/agent/wiki/`, private, its own git repo, auto-committed.
- Project wiki: `<main checkout>/.pi/wiki/`, shared through git, never
  committed by the updater. Every git repo has one; the updater creates it with
  the first project page. Lessons tied to one project's domain, data or stack
  go here, not in the global wiki.
- `/big-brain-init [N] [days]` backfills the current project: it registers the
  top N past sessions (default 20) from the last `days` (default 30), ranked by
  your message count, creates `.pi/wiki`, and digests them in the background.
  Cancel with `pkill -f big-brain-run`; it resumes later.
- `/skill:big-brain-rebuild` previews a project-only rebuild from the current wiki,
  repo evidence, and selected Pi sessions. It publishes only after explicit
  approval and keeps a backup; it does not run init or update global memory.
- `PI_BIG_BRAIN=off` turns it off for a process (scheduled jobs set it).
- `bigBrain.model` in `~/.pi/agent/settings.json` picks the model
  (default `fedora/memory-generate`).

Design: `docs/superpowers/specs/2026-11-21-big-brain-design.md` and
`docs/superpowers/specs/2026-11-22-big-brain-folders-design.md`. Run the tests
with `node --test tests/*.test.ts`.

## Requires

- [Pi](https://pi.dev) with [SoL-Pi](https://github.com/NVlabs/SoL-Pi)
- [Paseo](https://paseo.sh) with its MCP server available to Pi, or
  [Orca](https://github.com/stablyai/orca) (tested with 1.4.252 `orca serve`)
- [beads](https://github.com/steveyegge/beads) (`bd`) on your PATH

The routing table in `git-gud` names the models I run (Sol, Astra, Opus,
Fable through Pi). Edit it to match yours.

## Install

```bash
pi install git:github.com/NVlabs/SoL-Pi
pi install git:github.com/ChandraLiuswanto/trust-me-bro
```

Then start a Pi session and hand it something vague.

## Credits

- [obra/superpowers](https://github.com/obra/superpowers) by Jesse Vincent;
  git-gud's spec, plan and finish rules and three shared skills are adapted
  from it (see THIRD_PARTY_NOTICES.md)
- The web-scraping skill is distilled from Asad Ikram's
  [scraping guide](https://asadfix.github.io/scraping-guide/)
- README layout borrowed from
  [phthomas/pstack-loki](https://github.com/phthomas/pstack-loki)

## License

MIT
