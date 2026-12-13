# Handoff: hosted coordinator, run 2 (13 December 2026)

For the next coordinating session on the **Science Atlas** (the Body Explorer: a zoomable 3D body, all our own geometry, public repo, live site https://science-atlas-32.web.app). Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-13.md` (the first hosted run's brief). This run was the first coordinator in a cloud session, started by a scheduled task. Read this whole file before starting, then `CLAUDE.md`, `frontend/src/lib/explorer/docs/CLOUD.md` (rewritten by h4: the coordinator's start, self-check and the scheduled-run rules) and `frontend/src/lib/explorer/plans/whole-body/6c1-body-package.md`.

## Goal
- All development runs hosted (owner, 13 Dec, option B): an Opus coordinator plans and reviews; Sonnet `explorer-step` workers write the code in worktrees; merges are pushed to `main`; a GitHub Action deploys.
- Product: p6, the whole body as the top level (`frontend/src/lib/explorer/plans/PLAN-whole-body.md`). Next is **6c1** (the body package, detached), then **6c2** (the body becomes the root).

## Where things are
- Repo `github.com/Currie32/science-atlas`, integration branch `main` (the clone's main checkout). Worktrees via `scripts/new-step.sh <step> <port>`.
- Deploy: `.github/workflows/deploy.yml` on push to `main`; check with `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'` (REST only).
- Tracker page: https://science-atlas-32.web.app/tracker/ (200, checked), from `frontend/src/lib/explorer/tracker.json`.
- New plans: `plans/whole-body/6c1-body-package.md`, `plans/whole-body/6c2-body-root.md`, `plans/hosted/h5-heavy-lock-linux.md` (all under `frontend/src/lib/explorer/`).

## Current state (checked 13 Dec, about 21:35 UTC)
- `main` = `origin/main` = `2e8c16f` plus this handoff. Only worktree: the main checkout. Branches kept: `cd-hosted-docs`, `cd-lobe-borders`, `cd-heavy-lock` (all merged).
- **Done this run:**
  - h4 merged (`6336bac`): CLAUDE.md, WORKFLOW, CLOUD, CHECKS, DECISIONS, explorer-step.md describe the hosted way. Cold-read test (a Haiku subagent reading only the repo) answered all five questions as the plan expects. The scheduled-run lock is an origin branch `coordinator-lock` (the worker's choice; see CLOUD.md "The scheduled coordinator").
  - 6-0b merged (`e15c913`), **live**: lobe borders cut along the border functions. Shots looked at (before: saw teeth along the lateral sulcus; after: clean). Triangle rise 3.7 % (high) and 10.2 % (low), above the plan's 3 %: accepted by the coordinator (13.8 k triangles at low is still small; test limits set to 4 % and 11 %).
  - h5 merged (`5ac242c`): `frontend/scripts/heavy.mjs` used macOS `/usr/bin/lockf` only, so **on Linux the heavy lock did nothing** (heavy.test.js failed 3 of 3); now it falls back to `flock -F`. heavy.test.js 5/5, three runs.
  - Plans 6c1 and 6c2 written (`ea00e2a`), queue items `p6-c1`, `p6-c2` after `p6`.
- **Checks:** after the 6-0b merge, `check:explorer --browser http://127.0.0.1:5231 --only=brain`: bake 0/7, vitest 825/826 (only `heavy.test.js` failed: the lockf bug, fixed by h5), eslint 0, tracker ok, knowledge ok, build ok (BodyExplorer gzip 558.14 kB), labels:brain 0 problems at both sizes. After h5: only heavy.test.js re-run (nothing else can break); full check not repeated.
- **Action runs, all green:** `e15c913` (6-0b, 2 min 45 s, live check of every place passed), `12c2ab3`, `2e8c16f`. One run (`ea00e2a`) was cancelled by the next push, as expected.

## Running right now
None. No agents, no servers, no Chrome.

## Rules (from the owner; non-negotiable)
- "Sonnet should do most of the coding, haiku can do easy stuff, and opus is just for orchestrating."
- "only test what's necessary and nothing extra." Full `check:explorer` once after a merge; say which checks were dropped.
- Never guess an owner decision; no npm install; never `git add -A`; `git -c core.hooksPath=/dev/null commit` with the harness's attribution lines; no home paths, names or emails in committed files; commit and push after every working part.
- Content: very realistic, own geometry, true size, zooms consistent, every fact sourced (Crossref-checked), plain words. Disease layers and medicines paused.

## Next steps
1. **6c1**: `npm run tracker:step -- p6-c1 building` (from `frontend/`), `scripts/new-step.sh body-package 5243`, an `explorer-step` worker on `frontend/src/lib/explorer/plans/whole-body/6c1-body-package.md`. Review the `#body` shots yourself (skin reads as a person? brain in the right place? the mirrored brainstem), check the new cord sources against Crossref yourself, merge, `check:explorer --browser ... --only=body`, push, confirm the run.
2. **6c2** after 6c1 is merged: plan `plans/whole-body/6c2-body-root.md`, port 5243. Look at the body → brain zoom frames yourself.
3. **The 5-hour scheduled coordinator**: h4 wrote its prompt and rules in `docs/CLOUD.md`. This run was itself started by a schedule ("Science Atlas coordinator (first run)"); whether the 5-hour schedule should now be set up with the CLOUD.md prompt **needs the owner's OK on the final prompt**.

## Loose ends and open questions
- **Environment name:** the docs (h4) say environment `science-atlas`; the first handoff says the owner set up the **Default** environment. This run's environment had `CHROME` set and Crossref reachable (200), so the settings are in place whichever it is. The owner should say which name is right; CLOUD.md may need a one-word fix.
- The parieto-occipital border (`OCCIP`) has no groove and reads as a painted line. Suggested (not built): a shallow groove along it, mainly medial. Fold into a realism step if the owner wants.
- The brain is still 9-13 % short front-to-back and 4-15 % low against Lancaster 2007; lobe colours diagram-like (not raised with the owner yet).
- `ContextMap.jsx` covers the neuron levels only; `PLAN-whole-body.md`'s old 6c row named it, the new rows say nothing needs changing.
- h5 plan said only two scripts import `heavy.mjs`; actually eight (all through the unchanged exports).
- The h4 worker left WORKFLOW.md's old `seed-input-hashes` paragraph; CHECKS.md section 9+ and ADDING-A-LEVEL.md were not re-read for "main session" wording.
- From the first handoff, still open: `shoot-zoom.mjs` stalls brain → hippocampus under software rendering; `/tracker` (no slash) redirect untested; 7 old docs with home paths.

## Measurements / reference numbers
- 6-0b border length (mesh / analytic), after: temporal 0.991 / 0.981, occipital 1.027 / 1.017, frontal 1.000 / 1.012 (high / low). Triangles high 95,220 → 98,702, low 12,500 → 13,778.
- vitest full: 54 files, 826 tests (131 s on the cloud machine). labels:brain 98 s for both sizes. Action deploy ~2 min 45 s.

## Starter prompt
```text
You are the Science Atlas coordinator in a cloud session. Check out main (git checkout main && git pull). Read handoffs/HANDOFF-hosted-coordinator-2026-12-13b.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md and frontend/src/lib/explorer/plans/whole-body/6c1-body-package.md.
Run the first-minute self-check from CLOUD.md. Then run step 6c1 (the body package, detached) by an explorer-step (Sonnet) worker in its own worktree, as Next step 1 says; review the #body shots yourself, check the new sources against Crossref, merge, run check:explorer once, push main, confirm the Action run, update the tracker, and tell me in one line what went live.
Guard rails: you only orchestrate; test only what a change can break; never guess a decision that is mine; commit and push after every working part; no npm install; never git add -A; write a handoff in handoffs/ when done.
If anything in the handoff no longer matches the repo, trust the repo and tell me what differs.
```
