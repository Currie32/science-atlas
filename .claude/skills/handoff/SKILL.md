---
name: handoff
description: Write a handoff file (Markdown) that lets a fresh agent session continue the current work without this conversation. Use when the user says "handoff", asks to hand over, wrap up for another session/agent, or before a session ends with work in flight. Also use it proactively, without being asked, (a) when a "[handoff reminder]" says the context has passed the token threshold, at the next natural stopping point, and (b) at a natural break point in a long session (a phase finished, a deploy done, waiting on the user or a long job) when much has happened since the last handoff. Captures goal, state, where everything is, running jobs, rules, next steps and loose ends, verified against the real repo state.
---

# Handoff

Write one Markdown file that a new agent, starting cold, can read and then carry on exactly where this session stops. The reader has
none of this conversation: everything it needs must be in the file or in files the file points to.

## 1. Gather the facts first (do not write from memory)

Check the real state before writing; quote what you find.

- **Git**, for every checkout and worktree involved: `git worktree list`; per worktree `git status --short`, current branch,
  `git log --oneline -8`, and how branches relate (`git log --oneline A..B` both ways for the integration branch, the main branch,
  and any feature branches). Note uncommitted work and whose it is (yours vs other sessions'). Never stage, stash or commit someone
  else's files to make the picture tidy.
- **Running things**: background jobs, dev servers (`lsof -iTCP -sTCP:LISTEN -P` for the ports in use), headless browsers, subagents still
  working (say what each was asked to do and where its output will land). Say plainly which are still running and which must be checked
  on.
- **Deploy state**: what is live, what is merged but not deployed, what is waiting for the user's approval. Never claim something is
  deployed or verified unless you checked it in this session.
- **Checks**: the latest results of tests, lint, build and any slow checkers, with numbers and the date/time they ran; checks that were not
  run or did not finish.
- **Plans and notes already on disk**: plan files, earlier handoffs, logs, screenshots; link them instead of copying them.
- **The user's rules and preferences** that apply (from CLAUDE.md, memory files and this conversation), especially anything that is easy to
  get wrong: approvals needed before deploys, commit conventions, hooks to bypass, where not to put files, design principles the user
  insisted on. Quote the user's own words for the important ones.

## 2. Where to write it

- In the repo's `handoffs/` folder at the repo root (git-tracked), never the session scratchpad or /tmp.
- Name: `HANDOFF-<topic>-<YYYY-MM-DD>.md` (topic in a few lowercase words). If an earlier handoff for the same topic exists, write a new
  file and link the old one at the top rather than overwriting it.
- **Commit it and push it** (stage the file by name): a hosted machine can be reclaimed, and only pushed work survives. Say in the reply
  whether the push worked.
- The repo is public: no home paths, personal names, emails, tokens or private links in the file. Use paths relative to the repo root.
- Write a handoff only when nothing is running. Subagents and background jobs (dev servers, bakes, headless Chrome, wait loops) are lost
  when a session ends or a cloud machine is reclaimed, so let them finish or stop them first, and list in "Running right now" anything
  that could not be stopped.

## 3. Structure (keep this order; omit a section only if it is truly empty)

```markdown
# Handoff: <topic> (<date>)

<One paragraph: who this is for, what the project is, what to read first. "Read this whole file before starting.">

## Goal
<What the user wants, in their terms; the current phase; what "done" means for the next piece of work.>

## Where things are
<Repos, worktrees and branches (with absolute paths), which branch is integration, which is deployed from, how branches flow
(e.g. "after each commit on X, fast-forward Y"); key files and folders and what each holds; specs and docs to read; test hooks;
dev servers and ports; helper scripts and how to run them.>

## Current state
<What is done (with commit hashes), what is live, what is merged but not deployed, what is in progress and where (worktree, branch,
agent), what is waiting for the user. Latest check results with numbers.>

## Running right now
<Background jobs, servers, subagents: what, where the output goes, what to do when each finishes. "None" if none.>

## Rules (from the user; non-negotiable)
<Bullet list. Approvals (e.g. ask before deploying), commit format and attribution lines, hook bypasses, file-location rules,
design principles, sourcing rules, verification required before calling work done. Quote the user where it matters.>

## Next steps
<Numbered, in order, each concrete enough to start on: what to do, where, how to check it. Mark which need the user's go-ahead.>

## Loose ends and open questions
<Only what changed in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md` in this same commit: the loose ends added (one line each) and the ones closed (with the commit). Never write "the older loose ends still stand" and never send the reader to older handoffs for them: the list is the one place, and a reader finds everything open there. Questions for the user go here (or in `tracker.json` `questions` in a scheduled run).>

## Measurements / reference numbers
<Baselines and before/after figures the next session will need to compare against, with how they were measured. Omit if none.>
```

## 4. Style

- Plain, short sentences. Concrete: absolute paths, branch names, commit hashes, commands that can be pasted, port numbers, file names.
- Facts only: say "not verified" or "unknown" rather than guess. Separate what you checked from what a subagent reported.
- Link to existing files (plans, logs, screenshots) instead of pasting them; paste only what the reader cannot find.
- Write people's pronouns as they/them unless stated.
- No secrets, tokens or credentials; no private personal details beyond what the project files already hold.

## 5. How the next session finds it (no starter prompt)

The owner does not copy or paste anything into a new session (owner, 19 Dec 2026: "I won't copy and paste anything into the next
session. You need to update docs or artifacts so that the next session can read and find them"). Every coordinator, scheduled or started
by hand, already reads `CLAUDE.md`, `docs/CLOUD.md` and the newest file in `handoffs/` by itself. So:
- Do not write a "Starter prompt" section and do not give one in the reply.
- Put everything the next session needs in the handoff (its "Next steps" must be startable from the file alone) or in the docs it points
  to (plans, `tracker.json` queue order, `docs/DECISIONS.md`, the realism loop). A rule that should outlive this handoff goes into
  `CLAUDE.md`, `docs/CLOUD.md` or `docs/DECISIONS.md`, not only into the handoff.
- Make sure the new file is the newest one in `handoffs/` (by its name: topic and date, a letter suffix for a second one on the same day).

## 6. Finish

- Update `frontend/src/lib/explorer/docs/LOOSE-ENDS.md` (add the new loose ends, remove the closed ones) and commit it in the same commit as the handoff.
- Re-read the file as a cold reader: could you start the first next step from it alone? Fix anything missing.
- Reply to the user with: the path, a two-line summary of what it covers, and anything still running that the next session must check.
  No starter prompt.
