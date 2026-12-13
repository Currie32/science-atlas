# Science Atlas: working rules for Claude sessions

Read this first. It points to the detailed docs; it does not copy them.

## What this is
The Science Atlas is the Body Explorer: a zoomable, very realistic 3D human body (body down to synapse, DNA and beyond), all our own geometry, with sourced facts. Live site: https://science-atlas-32.web.app. The explorer code and its docs are in `frontend/src/lib/explorer/`: `docs/` (how we work), `plans/` (big plans and per-step plans), `SPEC.md` (the spec), `ROADMAP.md` (what is live and next), `tracker.json` (the roadmap data).

## Read first
In `frontend/src/lib/explorer/`:
- `docs/WORKFLOW.md` (worktrees, ports, commits, merges, deploys, headless runs)
- `docs/CHECKS.md` (every check and its command)
- `docs/ADDING-A-LEVEL.md` (how a step is built and the report format)
- `docs/CLOUD.md` (running a step in a hosted session, and taking it back)
- `SPEC.md`: Principles, "Consistent across levels", "Level packages", "How to migrate a level", Labels
- `docs/DECISIONS.md` (what the owner has decided)
- the newest `HANDOFF-*.md` in `.claude/worktrees/checks/`, if there is one (git-ignored scratch folder in the main checkout)

## Who does what
- The main session plans, briefs, reviews (it looks at the screenshots itself), merges and deploys. Opus orchestrates; it does not write most code.
- Sonnet subagents (`.claude/agents/explorer-step.md`, `subagent_type: explorer-step`) write the code, one per worktree. Small, easy jobs can go to Haiku.
- Run independent steps in parallel (2 to 3 agents); the heavy-job lock queues the heavy jobs.
- Small steps: one step plan per agent, `plans/<topic>/<step>.md` with goal, files it may touch, acceptance, "Numbers checked" and rules (about an hour, a few hundred lines). The brief is just the plan path, worktree and port. See WORKFLOW.md "Small steps".
- Steps the owner must do themselves (web settings, accounts, consoles): one numbered checklist with the exact URL, the exact button and field labels (checked against official docs first, never guessed; say if a step is unchecked), copy-paste blocks for anything typed, and how to tell it worked. Check first what is already set up. No status news mixed in.

## Layout and ports
- The main checkout, on `main`, is the integration checkout; its dev server is port 5231. Merges and deploys happen here.
- Step worktrees: `scripts/new-step.sh <step> <port>` makes `.claude/worktrees/cd-<step>` (branch `cd-<step>`) with odd ports 5233 to 5249.
- Never use or stop ports 5173, 5198 or 5203 (another project's). Stop only servers and Chrome processes you started.
- Never touch the daves-world checkout (the owner's other project, a sibling folder of this repo).

## Hard rules
- No `npm install` without the owner's OK, and only in the main checkout's `frontend/` (worktrees symlink its `node_modules`).
- Stage named paths only: never `git add -A` or `git add .`; never a bare `git stash` (shared by all worktrees; use a WIP commit).
- Commit with `git -c core.hooksPath=/dev/null commit`; end the message with your `Co-Authored-By` line (and the `Claude-Session:` line if given). No personal names, emails or home paths in commits, docs or code: the repo is public.
- Revert the timestamp-only diff in `frontend/src/knowledge/models/hodgkin-huxley.results.json`.
- Heavy jobs (bake, build, full vitest, headless Chrome) run one at a time: `npm run heavy -- <command>`. `check:explorer` and the `shoot-*`/checker scripts take the lock themselves.
- To wait for a job, start ONE background command that exits when the job ends; never repeated `sleep`s or wait loops.
- Nothing in `/tmp` (use the harness scratchpad or `.claude/worktrees/checks/`).
- Headless scripts need Node 22 (`npx -y node@22 scripts/...`) wrapped in `gtimeout`.
- After merging, remove the worktree; keep the branch (save uncommitted bits first). Commit after every working part.
- `.claude/settings.json` hooks (`scripts/hooks/`) back several of these up.

## Checks
Test only what a change can break, with the cheapest check for each risk (`npx vitest related`, the step's own tests, a place's shots). Run the full `npm run check:explorer` once after a merge, never repeatedly on unchanged code. Say in the report which checks were dropped and why. Details: `docs/CHECKS.md`.

## Content rules
- Very realistic: like EM/tomography and real tissue; every plan and review has a realism pass.
- Own geometry only; true size (`docs/SCALES.md`).
- Zooming feels continuous: a child level shows the same object as its parent (shared generators and palette), never a new look.
- Complete detail wherever the camera can go; no one detailed spot with proxies round it.
- Levels change only by a button (chip or Up), never automatically.
- Every fact is sourced in `frontend/src/knowledge/sources.json`. Never invent a source or an id.
- Plain words.
- Disease layers and medicines are paused until the owner asks again.

## Deploys
Standing OK from the owner to deploy finished, checked explorer work to `science-atlas-32` (hosting only). The command and the live check are in `docs/WORKFLOW.md` "Deploying". Checker-only or doc-only changes need no deploy. Tell the owner in one line what went live. Never deploy anything but the explorer without asking. M4 (daves-world redirect) is skipped until the owner asks.

## Tracker
`frontend/src/lib/explorer/tracker.json`, moved with `npm run tracker:step -- <id> <status> ["line"]` (from `frontend/`). The owner's order, notes and answers live in the published tracker's store: read them before choosing work. See WORKFLOW.md "Tracker".

## Handoffs
Write a handoff (the owner's `handoff` skill, if you have it) at a break point or late in a long session, and only when nothing is running in the background (closing a session kills it). Don't start long agents late in a session.
