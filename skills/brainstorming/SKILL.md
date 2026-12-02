---
name: brainstorming
description: Use when the user wants to shape creative work with you (a feature, component or behaviour change) and agree a design before anything gets built.
---

# Brainstorming

## Start with what you know

Separate what the user has decided from what is still open. Before asking anything, read the material they pointed to and follow it into the relevant code or related work. Find out how it works today and what the change would touch. Don't ask what the project already answers or reopen a decision without new evidence.

If the request is already clear and there's one sensible way to do it, show the short design and ask for approval in the same message. For a request with real choices still open, say what you understand, mention any constraint that changes the answer, and ask the one question that would change the design most.

## Ask one question at a time

Use the user's terms. If the purpose is unclear, ask an open question about what they want to happen and why. Once you know the purpose, ask only about choices that change what gets built. Make minor decisions yourself and state any default the user might want to change.

## Compare approaches and play back the design

When there are real alternatives, show two or three, explain what each would cost or rule out, and recommend one. Don't invent an alternative to fill a list. Once the user picks an approach, play the design back in their terms: what it does, who it serves and what it leaves out. Invite corrections before writing the spec for review.

## Size the work

For a small, contained change, use a few lines or a short list. Use a fuller design when the change spans several parts of the project, introduces trade-offs, or has consequences that are hard to undo. Keep both versions focused on decisions and what counts as success.

## The written design

Cover these points so someone can plan from the spec without guessing:

- What the user wants and why.
- Goals and non-goals, including outcomes to avoid.
- Constraints.
- The chosen approach and why it fits.
- How it will work where decisions have already been made.
- Decisions left to the builder.
- Success criteria and edge cases.

Read it back for placeholders, contradictions, ambiguity and scope creep. Fix what you can in the document before asking the user to review it.

When git-gud is running, follow git-gud's spec gate instead (Orca writes the spec uncommitted before `lgtm`; Paseo writes no file until after `lgtm`).

Outside git-gud, write the spec at the review step in `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`. Put a `**Status:**` line directly under the title and add a `## Status History` section. Record the initial review status and later status changes in both places; get timestamps from `date '+%Y-%m-%d %H:%M %Z'`. Share the path and ask the user to review it in chat. Update it for their corrections, then record the approval and commit the spec only after they approve it. Don't build on an unapproved design.

## Red flags

- You're asking a question the repo can answer. Read the relevant files first.
- You're naming options before you know the goal. Ask what the user wants to happen.
- You're treating agreement on an idea as approval of all the details. Show the actual design.
- You're settling a decision that changes what users get and leaving it out of the spec. State the decision or ask about it.

## Plan rules

After design approval, offer git-gud for autonomous delivery or write the plan inline. Save it to `docs/superpowers/plans/YYYY-MM-DD-<topic>.md` and put the goal and spec link in the header. List the files to create or change and what each does before listing tasks.

Keep tasks small. Give exact paths, real test and implementation code, and commands with expected results. For each behavior change, write a failing test, run it and see it fail for the expected reason, make the smallest fix, then run it and see it pass. Use no placeholders. Read the plan against the spec for missing requirements, mismatched names and paths, and untested edge cases; fix them inline.
