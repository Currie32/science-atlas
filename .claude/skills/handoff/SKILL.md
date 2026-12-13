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
<Things noticed but not done, questions to ask the user, known flaky checks and their workarounds, pitfalls hit in this session and how
they were solved (so the next session does not rediscover them).>

## Measurements / reference numbers
<Baselines and before/after figures the next session will need to compare against, with how they were measured. Omit if none.>
```

## 4. Style

- Plain, short sentences. Concrete: absolute paths, branch names, commit hashes, commands that can be pasted, port numbers, file names.
- Facts only: say "not verified" or "unknown" rather than guess. Separate what you checked from what a subagent reported.
- Link to existing files (plans, logs, screenshots) instead of pasting them; paste only what the reader cannot find.
- Write people's pronouns as they/them unless stated.
- No secrets, tokens or credentials; no private personal details beyond what the project files already hold.

## 5. The starter prompt for the new session

Write a short message the user can copy and paste as the first message of the fresh session, so it starts work the way they want.
Put it at the end of the handoff file under `## Starter prompt` and give it again in your final reply, in a fenced code block (```text),
nothing else inside the block. It must work for a session that has none of this conversation:
- The working directory to start from (if it matters) and the full absolute path of the handoff file, with "Read it completely first, then
  read <the 1-3 files it says to read first>".
- The first task, concretely (from Next steps step 1): what to do and how to check it, and what to report back.
- The guard rails that matter most for that first task, in a few words each: what needs the user's approval first (e.g. deploys), where
  not to work, the workflow the user wants (e.g. plan first, then a subagent writes the code; commit after every fix).
- "If anything in the handoff no longer matches the repo, trust the repo and tell me what differs."
- Plain, imperative, under about 150 words. No secrets. Do not ask the new session to repeat work that is already done.

## 6. Finish

- Re-read the file as a cold reader: could you start the first next step from it alone? Fix anything missing.
- Reply to the user with: the full absolute path, a two-line summary of what it covers, anything still running that the next session must
  check, and the starter prompt in its own code block, introduced with one line such as "Paste this into the new session:".
