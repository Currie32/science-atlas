# Science Atlas: working rules for Claude sessions

Read this first. It points to the detailed docs; it does not copy them.

## What this is
The Science Atlas is the Body Explorer: a zoomable, very realistic 3D human body (body down to synapse, DNA and beyond), all our own geometry, with sourced facts. Live site: https://science-atlas-32.web.app. The explorer code and its docs are in `frontend/src/lib/explorer/`: `docs/` (how we work), `plans/` (big plans and per-step plans), `SPEC.md` (the spec), `ROADMAP.md` (what is live and next), `tracker.json` (the roadmap data).

## Read first
In `frontend/src/lib/explorer/`, at the start of a run read only these, whole:
- `docs/RUN.md` (a run in order: start, lock, steps, merge, check, push, handoff)
- the newest `handoffs/HANDOFF-*.md` (committed; the newest date in the name wins; the folder is at the repo root)
- `docs/LOOSE-ENDS.md` (every known small fault and open end, in one list; handoffs change it, they do not repeat it)
- `tracker.json`

Read the rest only when a task needs it, by section: `docs/README.md`, "What to read, by kind of step", says which (`docs/WORKFLOW.md`, `docs/CHECKS.md`, `docs/ADDING-A-LEVEL.md`, `docs/CLOUD.md`, `docs/REALISM.md`; `docs/DECISIONS.md` by entry; `SPEC.md` by section, never whole).

## Who does what
- All work is hosted. The coordinator is an Opus session at high effort on claude.ai/code (`.claude/settings.json` `model`/`effortLevel`; a scheduled task's own model and effort selector should say the same) (environment **Default**, branch `main`; a scheduled run is the same role). It plans, briefs, reviews (it looks at the screenshots itself), merges and pushes `main`. It does not write most code. The owner talks to it in the session chat.
- Sonnet 5.6 subagents at high effort (owner, 22 Dec 2026: Sonnet 5.6, not 5.5; `.claude/agents/explorer-step.md` frontmatter `model: claude-sonnet-5-6`, `effort: high`, and `.claude/settings.json` `env` `ANTHROPIC_DEFAULT_SONNET_MODEL` so the `sonnet` alias means 5.6 too; needs Claude Code v2.1.354 or later; `subagent_type: explorer-step`) write the code, one per worktree, inside the coordinator's own machine. Simple jobs go to Haiku (`subagent_type: explorer-step` with the Agent tool's `model: "haiku"`; owner, 1 Jan 2027): table rows from named sources behind a row check, batches through a finished generator, first drafts of cards and labels, simple tests, docs. Each step plan names its model; what fits which is in `plans/PLAN-v1.md`, section 5, point 8.
- The whole-body review is done by an `explorer-review` subagent (Opus; `.claude/agents/explorer-review.md`; owner, 24 Dec 2026: less context): it looks at every picture and hands back the ranked faults and three or four pictures. The coordinator opens those, decides and writes the step plans. It still looks itself at the before/after pictures of every step before merging, and at the merged body.
- Keep the coordinator for planning, reviewing and merging. Run slow mechanical jobs (a check run, a shot run, waiting for a deploy) as ONE background command that exits when the job ends, not as a subagent: a subagent starts cold and re-reads the rules, which costs far more. Use subagents for work that needs judgment (owner, 20 Dec 2026: cheaper runs).
- Effort by kind of step (owner, 20 Dec 2026): `explorer-step` at its default high effort for geometry, kit, level and runtime code; at **medium** effort (the Agent tool's `effort: "medium"`) for steps that only touch scripts, tooling, tests' limits or docs (`h6`, the tracker or docs steps). Haiku for small mechanical jobs that need an agent.
- Run at most **two** workers at once (owner, 31 Dec 2026; a third step starts when one ends): they share one heavy-job lock, and three spent about three quarters of their time waiting.
- Each further round on a step goes to a **fresh** `explorer-step` in the same worktree and branch, briefed with the plan and its "Next round" note, once the last one is past about 200k tokens of context (`scripts/hooks/handoff-reminder.py` tells the worker). Do not send a full worker more work.
- Fewer tokens, the same bar (owner, 1 Jan 2027; `plans/PLAN-v1.md`, section 5): many parts from one generator and a table of sourced numbers, left and right mirrored; numbers checked before pictures; two rounds on a part as the norm, a third only for a fault a visitor sees, the rest on the part's fault list (not done until it is empty); every new cell from `kit/cell/`. The handoff gives the tokens of each worker (`python3 scripts/worker-tokens.py`).
- Small steps: one step plan per agent, `plans/<topic>/<step>.md` with goal, files it may touch, acceptance, "Numbers checked" and rules (about an hour, a few hundred lines). The brief is just the plan path, worktree and port. See WORKFLOW.md "Small steps".
- Steps the owner must do themselves (web settings, accounts, consoles): one numbered checklist with the exact URL, the exact button and field labels (checked against official docs first, never guessed; say if a step is unchecked), copy-paste blocks for anything typed, and how to tell it worked. Check first what is already set up. No status news mixed in.
- Owner decisions are never guessed: ask in the chat (or, in a scheduled run, add a question to `tracker.json` `questions`) and work on something else. But realism is not an owner decision (owner, 19 Dec 2026): when sources disagree or a choice is about looking real, decide from real data yourself (the direct measurement of what is seen wins; reconcile the rest within their sources), record why in the plan, and go on. Ask the owner only about scope, priorities, accounts and things that are not about realism (`docs/DECISIONS.md`, 2026-12-19).
- The next session finds everything itself: the owner never pastes a prompt. Handoffs carry no starter prompt; anything the next session needs is in the newest `handoffs/` file or the docs it points to.

## Layout and ports
- The coordinator's clone, on `main`, is the integration checkout; its dev server is port 5231. Merges and pushes happen here. A cloud clone starts on a `claude/...` branch: `git checkout main && git pull` first.
- Step worktrees: `scripts/new-step.sh <step> <port>` makes `.claude/worktrees/cd-<step>` (branch `cd-<step>`) with odd ports 5233 to 5249.
- Never use or stop ports 5173, 5198 or 5203 (another project's). Stop only servers and Chrome processes you started.
- Never touch the daves-world checkout (the owner's other project, a sibling folder of this repo).

## Hard rules
- No `npm install` without the owner's OK (the start hook's `npm ci` is the only install), and only in the integration checkout's `frontend/` (worktrees symlink its `node_modules`).
- Stage named paths only: never `git add -A` or `git add .`; never a bare `git stash` (shared by all worktrees; use a WIP commit).
- Commit with `git -c core.hooksPath=/dev/null commit`; end the message with your `Co-Authored-By` line (and the `Claude-Session:` line if given). No personal names, emails or home paths in commits, docs or code: the repo is public.
- Revert the timestamp-only diff in `frontend/src/knowledge/models/hodgkin-huxley.results.json`.
- Commit before a long check, and after every working part.
- Heavy jobs (bake, build, full vitest, headless Chrome) run one at a time: `npm run heavy -- <command>`. `check:explorer` and the `shoot-*`/checker scripts take the lock themselves.
- To wait for a job, start ONE background command that exits when the job ends; never repeated `sleep`s or wait loops.
- Nothing in `/tmp` (use the harness scratchpad or `.claude/worktrees/checks/`).
- Headless scripts need Node 22 (`npx -y node@22 scripts/...`) wrapped in `gtimeout` (the start hook links it to `timeout`; set `CHROME=/usr/bin/google-chrome` if the environment did not).
- After merging, remove the worktree; keep the branch (save uncommitted bits first). Commit after every working part.
- `.claude/settings.json` hooks (`scripts/hooks/`) back several of these up.

## Checks
Test only what a change can break, with the cheapest check for each risk (the step's own tests while building; `npm run -s test:quiet -- related <files>` once before the report, and once midway when the step changes shared code; a place's shots). Run the full `npm run check:explorer` once per run, after the run's last merge (owner, 20 Dec 2026: one full check, one push, one deploy per run; `docs/RUN.md` run rule 4), never repeatedly on unchanged code. Say in the report which checks were dropped and why. Details: `docs/CHECKS.md`.

## Content rules
- Very realistic: like EM/tomography and real tissue; every plan and review has a realism pass. A new part is realistic from its first build, never a mannequin, diagram or primitives "made realistic later" (`docs/REALISM.md`, "Realistic from the first build").
- Own geometry only; true size (`docs/SCALES.md`).
- Zooming feels continuous: a child level shows the same object as its parent (shared generators and palette), never a new look.
- Complete detail wherever the camera can go; no one detailed spot with proxies round it.
- Levels change only by a button (chip or Up), never automatically.
- Every fact is sourced in `frontend/src/knowledge/sources.json`. Never invent a source or an id.
- Plain words.
- Disease layers and medicines are paused until the owner asks again, and off the site (owner, 1 Jan 2027): `SHOW_DISEASES` in `diseases.js` hides them; their data and code stay. New healthy texts name no disease.

## Deploys
Deploying is pushing checked work to `main`. The GitHub Action (`.github/workflows/deploy.yml`) builds, deploys to `science-atlas-32` (hosting only) and runs the live check of every place. Never push unchecked work to `main`. **One push that deploys per run** (owner, 20 Dec 2026; 70 tracker-only pushes in a week each ran a 3-minute deploy): merges and tracker moves are committed locally and pushed together after the run's one full check. Never push a `tracker.json` change on its own: every push that touches it deploys. The lock and handoff pushes (`handoffs/**`) do not deploy and go any time. Check the run with the REST API (`gh api repos/Currie32/science-atlas/actions/runs?per_page=3`; GraphQL `gh` commands are refused by the cloud proxy) and tell the owner in one line what went live. Markdown-only, `reports/`, `handoffs/` and `.claude/` changes do not deploy. Never deploy anything but the explorer without asking. M4 (daves-world redirect) is skipped until the owner asks. Details: `docs/WORKFLOW.md` "Deploying".

## Tracker
The page is https://science-atlas-32.web.app/tracker/, built from `frontend/src/lib/explorer/tracker.json` with every deploy. Move items with `npm run tracker:step -- <id> <status> ["line"]` (from `frontend/`); `live` moves an item to the finished list, `tracker-done.json`, which is history: do not read it (owner, 24 Dec 2026: finished work must not fill the context). The owner's order, notes and answers come in the chat: write the order into `tracker.json` (queue order) and the answers into the plan or `docs/DECISIONS.md`, in the same commit. Tracker moves ride in the work's own commits and go out with the run's one push (see Deploys). See WORKFLOW.md "Tracker".

## Handoffs
The `handoff` skill (`.claude/skills/handoff/`) writes `handoffs/HANDOFF-<topic>-<date>.md`; commit and push it. Read the newest at start. Write one at a break point or late in a long session, only when nothing is running (a closed or reclaimed session loses background jobs and subagents). Don't start long agents late in a session.

## Cloud facts
- The machine pauses when idle and a reclaimed one loses background jobs and subagents: commit every working part and push each step's `cd-<step>` branch. `main` is pushed once per run, after the full check; a reclaimed machine loses only the unpushed merges, which the next run redoes from the pushed branches (the handoff names them).
- The start hook (`scripts/cloud-session-start.sh`) installs, bakes and links `gtimeout`; its `[cloud-start]` lines show what it did. Scheduled runs and the first-minute self-check: `docs/RUN.md`; the environment: `docs/CLOUD.md`.
