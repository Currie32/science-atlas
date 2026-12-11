# M2b-2: the docs describe the Science Atlas repo

Part of [PLAN-science-atlas-repo.md](../PLAN-science-atlas-repo.md), step M2, after [M2a](m2a-standalone-shell.md). Runs in parallel with [M2b-1](m2b-scripts.md) (scripts and hooks). Edit only the files listed here: no scripts, no source code.

## Decided (owner, 10 December 2026)

The same as M2b-1's "Decided" section; read it there. In short: the main checkout on `main` is the integration checkout (merges, `node_modules`, the baked packages that steps link); step worktrees `.claude/worktrees/cd-<step>` from `main` via `scripts/new-step.sh <step> <port>`; checks folder `<main checkout>/.claude/worktrees/checks`; the explorer is at `/` (deep links `/#<place>`; `/explore` and `/science/explore` still work); ports 5231 (main checkout server) and odd 5233 to 5249 (steps); 5173, 5198, 5203 are daves-world's. No deploy target until M3 (a new Firebase project, created only with the owner's go-ahead). The Living Body Atlas (`/science`), the old body model and the Rust engine stay in daves-world.

## Where you work

Worktree `/Users/davidcurie/Projects/science-atlas/.claude/worktrees/cd-m2b-docs`, branch `cd-m2b-docs` (made for you from `m2a-shell`, which `main` will fast-forward to, with `node_modules` linked). No dev server needed.

## Files and changes

All under `frontend/src/lib/explorer/` unless noted. Change what is out of date; keep everything else word for word. Plain, short sentences, like the existing docs.

1. **`docs/WORKFLOW.md`** (the main one):
   - "Where things live": the main checkout on `main` is the integration checkout (holds `node_modules`, the only place an install may run and only with the owner's OK; the baked packages that steps link; the server on 5231). Step worktrees and the checks folder as decided. Drop the daves-world list of other worktrees and the "other sessions' uncommitted files" warning.
   - "Creating a worktree": `scripts/new-step.sh` makes `cd-<step>` from `main` and links the main checkout's `node_modules` and level package folders; the by-hand version to match; no `.env.local`.
   - "Ports": the new table.
   - "Merging into science-integration" becomes "Merging into main", run in the main checkout; the conflict table stays.
   - "Deploying": say there is no deploy target until M3 (link the repo plan), and that deploys need the owner's go-ahead until then; drop the `hosting:daves-world-32` commands and the `running` branch step; keep the post-deploy checks as what M3 will use; the baseline refresh runs against the main checkout's server on 5231.
   - "Tracker": the publish folder is `<main checkout>/.claude/worktrees/checks/tracker`.
   - Headless runs: unchanged.
2. **`docs/CHECKS.md`:** the example servers and the "integ server" become the main checkout's server on 5231; "where the branch left `science-integration`" becomes `main`.
3. **`docs/README.md`:** the explorer is at `/` of the Science Atlas site (this repo); the WORKFLOW row says merging into `main`.
4. **`SPEC.md`:** the opening paragraph: the explorer is the Science Atlas site's main page (`/`); the Living Body Atlas stays in daves-world. Deep links `/#synapse`.
5. **`ROADMAP.md`:** the opening line (`/` of the Science Atlas site); the workflow lines near the end: merged into `main`, deployed once M3 exists (not `hosting:daves-world-32`).
6. **`docs/ADDING-A-LEVEL.md`, `docs/DECISIONS.md`:** `science-integration` becomes `main`. In DECISIONS.md also add a dated entry (10 December 2026) in its existing format: the explorer moved to its own public repo (Science Atlas) with history; the main checkout is the integration checkout; the explorer is at `/`; no deploy target until M3.
7. **`tracker/index.html`:** the eyebrow reads `Science Atlas · Body Explorer` (drop the `/science/explore` span or show `/`).
8. **`tracker.json`:** add to `done` (newest first, in the existing shape) "M1: extracted to its own public repo with history" and "M2a: standalone app shell (header, build, tests, lint)", both dated 2026-12-10; put M2b in `now` (step `building`, activity one sentence). If `PLAN-science-atlas-repo.md` has no `docs` entry, add one. Then `node scripts/tracker-sync.mjs --check` must pass.
9. **`README.md`** (repo root): add one short "Working on it" line pointing at `docs/WORKFLOW.md` (step worktrees from `main`, port 5231 for the main dev server). Keep it short; no personal names or emails.

Leave old plans (`plans/*.md`, `plans/v1/*`) and handoffs alone: they are records of their time.

## Acceptance

1. `grep -rnE "science/explore|science-integration|worktrees/integ|hosting:daves|5203" frontend/src/lib/explorer --include=*.md --include=*.html` outside `plans/` finds only lines that are about daves-world on purpose (the old link still working, ports not to use). List each remaining hit with why.
2. `node scripts/tracker-sync.mjs --check` passes (from `frontend/`).
3. Every relative link in the files you changed resolves (a small check is fine; don't commit it).
4. `npx eslint src scripts`: no errors (you should not have changed any code).

## Rules

- No `npm install`; no heavy jobs needed. Never touch `/Users/davidcurie/Projects/daves-world`, ports 5173/5198/5203/5231. Nothing in `/tmp`.
- Never `git add -A` or `git add .`; stage named paths. Commit with `git -c core.hooksPath=/dev/null commit`, ending the message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and the `Claude-Session:` line from your brief. Don't merge, push or deploy.

## Report

Commits (hash, subject); each file changed with one line on what changed; the acceptance outputs; anything you weren't sure how to word.
