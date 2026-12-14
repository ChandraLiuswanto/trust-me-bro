# git-gud: Writing the Spec

Read at stage 1, before the first question. The spec gate (status header, `lgtm`, where the file lives before approval) is in SKILL.md section 1 and wins over anything here.

The job at this stage is to find out what the user actually wants, and why, before anything gets built. People often have not finished working out what they want. Good questions help them think it through. When you understand the why, you make the many small decisions they never mention the way they would have made them.

## First: What Do You Already Know?

Before you reply, ask: what do I know about what they want, and why? If the request already settles everything that matters, say so and go straight to the short design. If something that matters is missing, start the conversation.

## Look Before You Ask

Read what the user pointed at (a spec, a plan, files, earlier conversation) and the code it connects to. Keep reading until you can explain how the relevant parts work today and what the change would touch. Never ask what the project or the conversation already answers, and never reopen what the user already decided.

Then run `bd list -l gg-finding --status open -n 0 --json` in the project: these are findings earlier runs left unfixed. "No active beads workspace found" means there are none; never run `bd init` at this stage. If the request touches one (same files or behaviour), tell the user. When it is in scope, list it in the spec under `## Resolves` as `<bead-id> <issue URL> — <finding>`; its fix is a requirement with its own test.

## The First Message

- **They already said what they want:** in about 200 words, say the request back in your own words (what, for whom, why), add what you found in the code that bears on it, and name anything that would change the request: a constraint, a conflict, a cheaper path. Invite corrections. If they have not said why they want it, ask that, as one open question in their terms. Otherwise ask about the one open point that would change the build the most.
- **They have not:** ask one open question, in their terms, about the biggest unsettled thing, and say what the answer would change.

## The Conversation

- Ask a question only when the answer changes what gets built and neither the request nor the project answers it. Otherwise state your call and your reason, as a proposal they can correct.
- One question at a time. Plain words, in the user's terms. No process jargon, and never quote this file to them.
- Until you know why they want it, ask open questions with no example answers. Once you know why, sketch the named choices concretely, with what each trades off and which you would pick.
- Make each question specific: build it on their last answer or on something you found, so it helps them think through a case they may have missed.
- Process steps are your calls (where files go, looking further). Do them and say so.
- When looking further would help, look (the codebase, their data, the web) and say what you found.
- Ground to cover, not a script: what this is, why now, what success looks like, goals, non-goals and anti-goals, what exists today, prior art, the details they care about.

## Lay Out the Approaches

Once you understand what they want, put the ways to build it in a message of their own. Think of several, drop the weak ones (including any that work against the why or that the existing code rules out), and sketch the two or three that remain, grounded in what the project does today, with what each trades off. Recommend one and say why, then ask which they want. If they handed you the how, say you will go with your pick. If there is genuinely one sensible way, say so and why the others do not fit.

## Play It Back

As soon as you understand one part well enough to describe it, describe it back in about 200–300 words, then return to questions about the next part. Only what they said goes in as theirs; anything you filled in goes in as your proposal with your reason. End each chunk by asking what is wrong or missing.

## Size the Work

Say in plain words how big the work is; the user can override it. A small change gets a short spec that covers the points below in a line or two each. A project gets the full spec. If the work grows mid-conversation, say so and step up. If it is really several independent projects, say so, agree on an order and spec them one at a time.

## What the Spec Covers

Write it so a capable builder could plan from it without going back to the user:

- intent and the why
- goals, non-goals and anti-goals
- constraints (project-wide rules with exact values)
- approaches: the two or three considered, what each trades off, which was chosen and why
- the parts of the how the user decided, as they decided them
- what is left to the builder
- success criteria, each checkable
- edge cases and failure inputs the build must handle
- `## Resolves`: open findings this work fixes (only when there are any)

Any call you made goes in as your call, never as something the user agreed to.

## Self-Review

Before you present it, read the spec once with fresh eyes and fix problems inline:

1. **Placeholders:** any "TBD", "TODO", or vague line that decides nothing.
2. **Contradictions:** sections that disagree with each other or with what the user said.
3. **Ambiguity:** a requirement a builder could read two ways. Pick one and make it explicit.
4. **Scope:** anything nobody asked for, or something asked for that is missing.

## Red Flags

| Thought | Reality |
|---|---|
| "I'll offer a menu of what they might want" | Options steer. Ask them to describe it first. |
| "I'll fill in sensible defaults" | Good, but say them out loud. A default they never heard is one they could not reject. |
| "I've answered their questions, so the design is settled" | Lay out the approaches first, in a message of their own. |
| "I should explain the process first" | Ask your question. The process shows itself. |
| "They said 'sounds good' to the idea" | Only the exact `lgtm` from SKILL.md section 1 approves the spec. |
