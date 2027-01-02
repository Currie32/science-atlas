# Workflow: worktrees, ports, commits, merges, deploys

How work on the Body Explorer is organised. Rules marked "owner" are standing instructions from the owner. The command for each check is in [CHECKS.md](CHECKS.md).

## Roles

- **The coordinator plans and reviews.** It is an Opus session on claude.ai/code (see [CLOUD.md](CLOUD.md)); everything below runs inside its cloud machine. It writes the plan (in `plans/`, see [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md)), launches subagents, looks at the screenshots itself, merges, pushes `main` and runs the checks.
- **Sonnet subagents build.** One subagent per git worktree and branch. Run at most two at once, and only when their pieces do not touch the same files.
- Every piece is reviewed by looking at its screenshots, then merged into `main`. Subagents report; they do not merge or deploy.
- The coordinator never trusts a report alone: it runs the checks and opens the PNGs.
- A single step can also run as its own hosted session that pushes `cd-<step>` with `reports/<step>.md`: see [CLOUD.md](CLOUD.md).

## Where things live

All paths are relative to the repository root (the integration checkout: the coordinator's clone).

- **Main checkout** (the repository root, branch `main`; in a cloud session check out `main` first, the clone starts on a `claude/...` branch). It is the integration checkout: steps merge here and `main` is pushed from here (the GitHub Action deploys it). `node_modules` lives here (`frontend/node_modules`): it is the only place dependencies are installed (the start hook's `npm ci`; `npm install` only with the owner's OK). The baked level packages here (`frontend/public/explorer/levels/`) are the ones step worktrees link. Its dev server runs on port 5231.
- **The website** is https://science-atlas-32.web.app (Firebase project and hosting site `science-atlas-32`; `firebase.json` and `.firebaserc` are in the repository root).
- **Step worktrees** `.claude/worktrees/cd-<step>`, one branch (`cd-<step>`) each, made from `main`.
- **`.claude/worktrees/checks`** (in the main checkout, git-ignored) holds screenshots (`checks/shots/<level>/`), research records (`checks/research/`), Chrome's temp folder (`checks/chrome-tmp`), the heavy-job lock and the tracker preview folder. Handoffs are not here: they are committed in `handoffs/`. It is a scratch area for the explorer work, not a place for code.

## Creating a worktree

Use the script (`scripts/new-step.sh`, repo root), from anywhere in the repo (it checks the port, makes the worktree and branch `cd-<step>` from `main`, links the main checkout's `node_modules`, and links its baked level packages; it does not bake):

```bash
scripts/new-step.sh <step> <port>
cd .claude/worktrees/cd-<step>/frontend && npm run heavy -- npm run bake:levels   # only needed when your step changes a level's inputs; it bakes just those
```

The script makes one symlink per package folder of the main checkout's `frontend/public/explorer/levels/` (and copies its `.input-hashes.json`), so a new worktree has every package without baking. Symlinks, not copies: a package folder is content-hashed (`<id>.<hash>`) and never changes in place, vite serves through the links, and copying would put about 15 MB into each worktree. They are links per folder, not one link to `levels/`: a bake in the worktree writes its new folders into the worktree and, when it replaces a level's old folder, removes only the link, never the main checkout's folder. `bake:levels` skips a level whose input hash (in the git-ignored `.input-hashes.json`) is unchanged, so it bakes only the levels your change touches. The exception: `src/knowledge/sources.json` is an input of every level, so a change to it re-bakes them all (the output is identical). A missing cache is a re-check, not a failure: everything is baked once. One-time migration (the commit that removed `inputHash` from `levels.json`): in the worktree that holds the packages, before merging that commit, run `node scripts/seed-input-hashes.mjs` (reads the old `levels.json` at HEAD and writes the cache); after it, the first `bake:levels` skips every unchanged level. After the merge the old format is gone: `node scripts/seed-input-hashes.mjs <rev-before-merge>` still works.

By hand, from the main checkout, it is:

```bash
git worktree add -b cd-<step> .claude/worktrees/cd-<step> main
cd .claude/worktrees/cd-<step>/frontend
ln -s ../../../../frontend/node_modules node_modules      # shared dependencies
npm run heavy -- npm run bake:levels                      # level packages are not committed (the script links the main checkout's instead of baking)
```

The explorer reads no environment file, so there is no `.env.local` to link.

- **Never run `npm install` outside the main checkout's `frontend/`, and only with the owner's OK.** The symlink is the only dependency folder.
- The baked packages (`frontend/public/explorer/levels/`) are generated and git-ignored. `new-step.sh` links the main checkout's; a worktree made by hand must bake (or link them the same way). The input hashes are in `frontend/public/explorer/levels/.input-hashes.json` (git-ignored), not in `levels.json`, so a changed input that gives the same package leaves the committed `levels.json` untouched.
- Name the branch and the folder after the piece of work (`nucleus-level` in `nucleus`, `dna-kit` in `dna`).
- Tell the subagent its worktree path, its branch, its port and what it may not touch.

## Ports

| Port | Use |
|---|---|
| 5231 | the main checkout's dev server (integration, and for the owner to look at) |
| 5233 to 5249 (odd only) | step worktrees (`scripts/new-step.sh <step> <port>`), one per running step |
| 5173, 5198, 5203 | another project's (local machine only); never use or stop them |

**Rule: pick a free port and add it to this table.** Check first (`lsof -i :<port>`). Give each worktree its own port, start it with:

```bash
cd frontend && npx vite --port <port> --strictPort --host 127.0.0.1
```

Run it as a background process and stop it when you are done (a hosted machine that idles kills it: restart it before each shot run). Stop only servers you started. Headless Chrome runs are separate: `check-explorer-labels.mjs` and the shoot scripts pick their own debugging ports (9900 to 9989) and kill the browsers they start.

## Committing

- Use `git -c core.hooksPath=/dev/null commit` (some machines have hooks that block non-interactive commits).
- **Stage specific paths only.** Never `git add -A` or `git add .`. Never a bare `git stash`: the stash is shared by every worktree. To set work aside, make a temporary WIP commit.
- Commit after every part that passes its checks, so no work is lost.
- Do not commit generated noise: revert the timestamp-only diff in `frontend/src/knowledge/models/hodgkin-huxley.results.json`. Do commit generated files that really changed (`frontend/src/lib/explorer/levels/levels.json`, `parts-index.json`, `frontend/public/data/*`).
- End the message with the attribution line for the model that wrote it, and with any session line your harness gives you, in this shape (the values are examples):

  ```
  Co-Authored-By: <model name> <noreply@anthropic.com>
  Claude-Session: <session link, if your harness provides one>
  ```

  Subagents use their own model name. Do not put a person's name or email in a commit message or a doc.

## Merging into main

From the integration checkout (repo root, on `main`; `npm run` commands from `frontend/`). Merge when the branch is committed and its checks have passed.

```bash
git merge <branch>
```

Expect conflicts in generated and shared files. Resolve them like this:

| File | How |
|---|---|
| `frontend/src/lib/explorer/levels/levels.json` | Do not hand-merge. Take either side, then run `npm run bake:levels`. (It holds only dir, hash, bytes and place; no input hashes, so it changes only when a package changes.) |
| `frontend/public/data/*` and `frontend/src/knowledge/parts-index.json` | Do not hand-merge. Run `npm run knowledge` (after `bake:levels`). |
| `frontend/src/knowledge/sources.json` | Merge as the **union of keys**. A small script that loads both versions and keeps every key worked last time. If the same key differs, keep the one with the later `verified` date and look at it. |
| `frontend/src/lib/explorer/places/layout.js` (`VIEWS`) | Keep both sides' entries. |
| `frontend/src/lib/explorer/SPEC.md` | Keep both sides' paragraphs. |
| `frontend/src/lib/explorer/places.test.js` and other tests | Hand-merge: keep both sides' places and expectations (the list of ids and the child lists change when a level is added). |

After the merge, in the main checkout:

1. `npm run bake:levels` twice, then `npm run knowledge`; revert the `hodgkin-huxley.results.json` timestamp diff.
2. Run only what the merge itself can break (`npm run -s heavy -- npm run -s test:quiet -- related <files>` on the files both sides changed, the step's own tests).
3. Commit the merge, the regenerated files and the tracker move (`npm run tracker:step -- <id> merged`). Do not push yet.
4. Look at the merged result in a browser, not only at the branch's screenshots.

After the run's **last** merge: one `npm run check:explorer` (with `--browser` and `--only` for every place the run touched), then one push (owner, 20 Dec 2026: one full check, one push, one deploy per run; [CLOUD.md](CLOUD.md) run rule 4). If the full check fails, find the merge that broke it (the failing tests at each merge commit), fix or revert that merge and check again.

## Deploying

Deploying is **pushing checked work to `main`**. The site is https://science-atlas-32.web.app (hosting only; `firebase.json` in the repository root). The owner's standing rule (29 November 2026, confirmed 10 December 2026, [DECISIONS.md](DECISIONS.md)): deploy explorer work once it is complete and every check passes; never push half-done work to `main`, and never deploy anything but the explorer without asking.

1. Everything the run finished is merged in the integration checkout and the run's one `npm run check:explorer` passes (under `gtimeout`), including the browser label checker for every place touched, with the zoom frames looked at. Commit the work and the tracker (`npm run tracker:sync` from `frontend/`), with each merged item moved to `live`. This is the run's only push that deploys: never push a `tracker.json` change on its own (every push of it deploys; 70 tracker-only deploys in the week to 19 Dec 2026).
2. `git push origin main`. The GitHub Action `.github/workflows/deploy.yml` runs: `npm ci`, `npm run build` (bakes the packages, writes the tracker page into `dist/tracker/`), Firebase Hosting live deploy, then `scripts/check-places-load.mjs` on the live site (every place loads; a package whose `hash` does not match is refused with a clear error). A failing live check turns the run red: the site is already deployed, so the red run is the alarm. It takes about 3.5 minutes. Pushes that change only `**/*.md`, `reports/**`, `handoffs/**` or `.claude/**` do not deploy.
3. Check the run with the REST API (GraphQL `gh` commands are refused by the cloud proxy): `gh api "repos/Currie32/science-atlas/actions/runs?per_page=3"` (look at `status`, `conclusion`, `head_sha`); the jobs of a run are at `.../actions/runs/<id>/jobs`. By hand, a run can be started with `workflow_dispatch` (`gh workflow run deploy.yml --ref main`).
4. Update ROADMAP.md (what is live) and, if needed, `docs/PLACES.md` (`npm run docs:places`); these are Markdown, so they do not trigger a deploy.
5. Tell the owner in one line what went live.
6. The baseline shots ([CHECKS.md](CHECKS.md), section 8) do not exist on a fresh machine: see there for when to refresh them.

## Tracker

The roadmap page is https://science-atlas-32.web.app/tracker/. Every build writes it into `dist/tracker/` from `src/lib/explorer/tracker.json` (page source `src/lib/explorer/tracker/index.html`), so every push to `main` updates it. Nothing is published by hand. Update `tracker.json` **in the same commit as the work**: starting a piece puts it in `now` (the page's "In progress"), with `step` (an id from `pipeline`), optional `substeps`, `activity` (one plain sentence), `updated`, and `blocked` when stuck; move `step` along as it passes each stage; going live moves it out of `now` to the top of the finished list, which is its own file, `tracker-done.json` (the page shows both; **nobody needs to read that file to work**: it is history, and keeping it apart keeps `tracker.json` short; owner, 24 Dec 2026); a new top-level plan file gets an entry in `docs` (title and one-line blurb); a queue item may have `parent` (the id of another queue item, one level only) to show as a step under it. Live places are derived from the place registry, so they need no edit. The page's order (owner, 24 Dec 2026): questions, in progress, up next (the first 8, the rest behind a button), then finished, levels and plans, folded.

Open decisions for the owner go in `questions` (the page's "Questions for you", at the very top; hidden when the list is empty): `id`, `asked` (a date), `question` (one or two plain sentences), and optionally `context`, `plan` (a plan path), `item` (a queue id) and `options` (short choices). The page shows them as text with their options; the owner answers in the session chat (a scheduled run has no chat: the answer is written in by the next coordinator that is told it). The queue order in `tracker.json` is the owner's order; their notes and answers come in the chat and the coordinator writes them into `tracker.json`, the plans or `docs/DECISIONS.md` in the same commit. A question that has an answer is settled: record the decision in the right plan or `docs/DECISIONS.md` and remove the question from `tracker.json` in the next tracker commit.

Before each push to `main`, from `frontend/`: `npm run tracker:sync` (it writes a local preview into the checks folder, `tracker/`, and fails when the tracker is behind a merge, a plan link is broken, a `parent` is missing or has a parent itself, a question has a repeated id, a missing plan or an `item` that is not a queue id, or a top-level plan has no `docs` entry). The build only writes the page and never fails on a tracker that is behind. `npm run check:explorer` runs the same checks (step `tracker`).

To move an item, use the command instead of hand-editing: `npm run tracker:step -- <id> <status> ["line"]`. A pipeline id (`building`, `own-checks`, `screenshots`, `labels`, `review`, `merged`, `full`, `planned`, `brief`) puts a queue item into `now` (title, plan and summary come from its queue entry, which is removed) or moves the step of an item already there; the optional line replaces its activity sentence. `live` (or `done`) finishes it: it moves from `now` to the top of `tracker-done.json` with the line (`live`: its activity sentence if none is given) and today's date; an item left in `now` as live fails the check. It writes `tracker.json` with 2-space indent, runs the checks above, and prints the explorer files (docs, plans, tracker) changed since the last commit that touched `tracker.json`. `--file=<copy>` does a dry run on a copy (no checks).

## Headless runs, in one place

- The shoot and label scripts need Node 22: run them as `npx -y node@22 scripts/...`.
- Wrap them in `gtimeout` (`gtimeout 1500 ...`, label checker `gtimeout 2400 ...`): runs have hung for hours. Hosted, `gtimeout` is a link to Linux `timeout` made by the start hook (`[cloud-start] gtimeout -> timeout`); set `CHROME=/usr/bin/google-chrome` if the environment did not.
- Software rendering only. Kill stale headless Chrome by its profile path, and only runs you started.
- A dev server started with `npx vite ... &` is stopped by vite's own PID, not the `npx` wrapper's (stopping the wrapper leaves vite running): find it with `lsof -iTCP:<port> -sTCP:LISTEN`.
- Set `TMPDIR` to `.claude/worktrees/checks/chrome-tmp` for Chrome. Nothing goes in `/tmp`.
- **Heavy jobs run one at a time.** Run them through the lock: `npm run heavy -- <command>` (for example `npm run heavy -- npm run bake:levels`, `npm run heavy -- npx vitest run`). The lock is `.claude/worktrees/checks/heavy.lock`; a job that finds it taken prints one waiting line and waits. The heavy jobs are `bake:levels`, `build`, a full vitest run and every headless Chrome run. `check:explorer` and the Chrome scripts (`shoot-*`, `check-explorer-labels`, `check-explorer-bounds`, `check-impostor`, `explorer-mem`, `explorer-prof`) take the lock themselves, so do not wrap those. `npm run dev` never waits on a lock.
- Tests during a step: while building, only the step's own test files (`npm run -s test:quiet -- <files>`), and the wider set once midway if the step changes shared code ([CHECKS.md](CHECKS.md), "Related tests"); once, on the finished code before the report, `npm run -s heavy -- npm run -s test:quiet -- related <the files you changed>`. Not the full explorer suite: `npm run check:explorer` once per run, after the last merge, is the full run (in the main checkout). `vitest related` follows static imports, so it finds the tests of a kit file, a level's runtime or a place file; see "Related tests" in [CHECKS.md](CHECKS.md) for what it misses and the rule for those.
- To wait for a job (the lock, a bake, a shot run), start ONE background command that exits when the job ends (for example `until <done>; do sleep 5; done`) and wait to be told when it exits. Never start repeated background `sleep`s or wait loops: on 8 December 2026 one agent piled up about 55 of them, which had to be killed.

Details and the other gotchas are in [CHECKS.md](CHECKS.md).

## Rules for subagent briefs

Launch steps with `subagent_type: explorer-step` (`.claude/agents/explorer-step.md`, model Sonnet 5.6, `claude-sonnet-5-6`). Its prompt already holds every rule below, so the brief only needs the step plan path, the worktree and the port. The hooks in `.claude/settings.json` back the rules up: `scripts/hooks/guard-bash.mjs` refuses `git add -A` / `git add .`, a bare `git stash`, `npm install`, writes to `/tmp` (the harness scratchpad under `/tmp/claude-*` is allowed), killing ports 5173, 5198 and 5203, and a background command that is only `sleep`; `scripts/hooks/session-start.mjs` prints worktrees, ports, load, Chrome, the heavy lock and the newest handoff at session start; `scripts/hooks/handoff-reminder.py` (hosted only) says when the coordinator's context passes 250 k tokens, or a worker's 200 k. For another agent type, copy these rules into the brief:

- Read first: the step plan, then what [README.md](README.md), "What to read, by kind of step", names for this step, by section (never `SPEC.md` or `sources.json` whole).
- Work only in your worktree; use only your port; do not touch the main checkout, other worktrees or other ports; do not deploy; do not merge.
- Never `npm install`. Nothing in `/tmp`.
- Heavy jobs go through the lock (`npm run heavy -- <command>`); run only your own test files, not the full suite.
- To wait for a job (the lock, a bake, a shot run), start ONE background command that exits when the job ends (for example `until <done>; do sleep 5; done`) and wait to be told when it exits. Never start repeated background `sleep`s or wait loops: on 8 December 2026 one agent piled up about 55 of them, which had to be killed.
- Never invent a source or an id. Own geometry only.
- Commit after each working part, staging your own paths only.
- Run the checks and report in the format of [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md) ("Report format").
- Step shots are the "after" set, ONE control shot and `baseline.mjs compare` against the pinned baseline; never a "before" set ([CHECKS.md](CHECKS.md), section 8).
- Screenshots must show the final code: any change that can alter the picture after the shots were taken (a colour, a shade, a size, a switch distance) means re-shooting the affected views before you report. Say which shots were retaken.

## Small steps

Owner, 7 December 2026: plan steps and subagents should be small, so work is easy to review, progress is visible, and sessions stay short enough to hand over. Each plan is a numbered list of steps. Each step is one subagent on one branch, about an hour of work and a few hundred lines of diff, with its own acceptance check. Review, merge, check and (if visible) deploy each step, and give it its own tracker item. Split a step that grows; don't extend the agent: a further round is a fresh agent in the same worktree, briefed with the plan and its "Next round" note. Late in a long session, don't start long agents: let running ones finish, then hand off with nothing running.

**What a plan for a new part says before an agent starts** (owner, 1 January 2027: fewer tokens, the same bar; `plans/PLAN-v1.md`, section 5):
1. Which generator and which shared surface it uses, or that it builds the generator, and on which two or three hard examples.
2. Which parts are rows of its table, and the sourced numbers of each row.
3. Which numbers a script checks before the first picture.
4. Its order of work, cut so that one worker finishes its part within about 200k tokens; otherwise split it into steps now, not later.
5. Its model, one line: `Model: haiku` or `Model: sonnet, because ...`. Start from Haiku and say what rules it out (`plans/PLAN-v1.md`, section 5, point 8, has the list). A step that is part simple, part hard is two steps. A Haiku step names its sources, the file with a finished example, and the check that says it is right.

Where step plans live: the big plan stays in `plans/PLAN-<topic>.md` (it keeps its entry in `tracker.json` "docs"). Each subagent turn gets its own small step plan in `plans/<topic>/<step>.md` (for example `plans/complete-detail/1a-impostors.md`) with four parts: the goal, the files it may touch, the acceptance check, and the rules (or a link to the brief rules above). It also has a **Numbers checked** line, filled in before an agent starts: the figures the step depends on (triangles, switch distances against the flight limits, package size, timings), measured with `scripts/explorer-detail-audit.mjs` (quote its **drawn** figure, the count after the detail pass, not **built**, which counts both forms of a two-form set) or a short Node run, so a step that cannot change anything, or a test that cannot pass as worded, is caught at planning time. The step's tracker item links it with `plan`, and sets `parent` to the big item so the tracker page shows the steps nested under it. Step plans need no `docs` entry; `npm run tracker:sync` copies them to the page and lists them after their big plan.
