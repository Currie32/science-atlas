# Handoff: hosted coordinator (13 December 2026)

For the next coordinating session on the **Science Atlas** (the Body Explorer: a zoomable 3D body, all our own geometry, public repo, live site https://science-atlas-32.web.app). This is meant to be the **first Opus coordinator running in a cloud session** (claude.ai/code). The previous handoff was `.claude/worktrees/checks/HANDOFF-science-atlas-2026-12-12.md` on the owner's Mac (git-ignored, not in a clone); its rules still hold and are in `CLAUDE.md`. Read this whole file before starting, then `CLAUDE.md`, `frontend/src/lib/explorer/plans/PLAN-hosted.md` and `frontend/src/lib/explorer/docs/CLOUD.md`.

## Goal
- The owner decided (13 Dec, option B): **all development runs in hosted sessions**. An Opus coordinator on claude.ai/code plans, starts Sonnet `explorer-step` workers as subagents in its own machine, reviews, merges into `main` and pushes `main`; a GitHub Action deploys; the tracker is a page on the site; handoffs are committed in `handoffs/`.
- A **cloud scheduled task will start a coordinator every 5 hours** (owner, 13 Dec), set up after h4 and after one or two coordinator runs started by hand have gone well. Run rules are in `plans/hosted/h4-hosted-docs.md` item 7 (one coordinator at a time, never guess an owner decision, at most three small steps per run, end clean with a handoff).
- Product work continues with p6, the whole body as the top level (`plans/PLAN-whole-body.md`): next 6-0b (smooth lobe borders), then 6c (split into 6c1 and 6c2, notes below).

## Where things are
- Repo: `github.com/Currie32/science-atlas` (public, `main`). In a cloud session the clone starts on a `claude/...` branch at `main`'s commit: check out `main` first.
- Explorer code and docs: `frontend/src/lib/explorer/` (`docs/`, `plans/`, `SPEC.md`, `ROADMAP.md`, `tracker.json`).
- Step worktrees: `scripts/new-step.sh <step> <port>` makes `.claude/worktrees/cd-<step>` (odd ports 5233-5249). Worker agent: `.claude/agents/explorer-step.md` (model sonnet); brief = step plan path, worktree, port.
- Deploys: `.github/workflows/deploy.yml` runs on every push to `main` (except `**/*.md`, `reports/**`, `handoffs/**`, `.claude/**`): npm ci, build (bakes packages, writes the tracker page into `dist/tracker/`), Firebase deploy to the live channel, then `check-places-load.mjs` on the live site. Secret `FIREBASE_SERVICE_ACCOUNT_SCIENCE_ATLAS_32` (service account `github-deploy` in project science-atlas-32, roles Firebase Hosting Admin and API Keys Viewer; created 13 Dec). Check runs with `gh api repos/Currie32/science-atlas/actions/runs?per_page=3` (GraphQL `gh` commands are refused by the cloud proxy; `gh run list` may or may not work there).
- Tracker: page https://science-atlas-32.web.app/tracker/ built from `frontend/src/lib/explorer/tracker.json` by every build. Move items with `npm run tracker:step -- <id> <status> ["line"]` from `frontend/`. The old claude.ai tracker artifact is stale and must not be used (cloud sessions cannot reach Artifacts). The owner's order is the queue order in `tracker.json`; their notes and answers come in the session chat.
- Handoffs: `handoffs/` (this file). The repo's `handoff` skill (`.claude/skills/handoff/SKILL.md`) writes there, commits and pushes. A reminder hook (`scripts/hooks/handoff-reminder.py`, only when `CLAUDE_CODE_REMOTE=true`) says when the context passes 250 k tokens.
- Cloud start: `scripts/cloud-session-start.sh` (SessionStart hook) runs npm ci if needed, bakes, makes `.claude/worktrees/checks/`, links `gtimeout` to `timeout`, and warns if `CHROME` is unset. The owner set the **Default** environment (13 Dec): network Limited + package managers + `api.crossref.org`, `www.ebi.ac.uk`, `science-atlas-32.web.app`; env `CHROME=/usr/bin/google-chrome`, `BASH_MAX_TIMEOUT_MS=1800000`. Not yet verified from inside a session.
- Hosted trial report with timings: `reports/m5-trial.md`.

## Current state (checked 13 Dec, about 21:10 UTC)
- `main` = `origin/main` = `5f709c2` plus this handoff commit. Only worktree: the main checkout. Old merged branches kept (`cd-brain-kit`, `cd-hosted-rules`, `cd-tracker-site`, `cd-deploy-action`, ...).
- **Live** (first GitHub Action deploy, run 49162909890, 13 Dec 20:57 UTC, 3 min 33 s, green): built from `879ee47`; `all 16 places loaded`; `/tracker/` returns 200.
- **Done this session:** 6b merged (`d6c1dd5`: `kit/brain.js` `brainGeometry({detail})`, high = subdivision 68, low = 24 with 0.06 mm sag; snapshot `places/__snapshots__/brain.json` byte-equal; no visible change). M5 trial merged (`1b8ae0d`: label checker `--only=a,b` takes a list, unknown id exits 1). h1 (`cf7af8a`), h3 (`31b48f6`, `68a146a`), h2 (`5aceaf5`) merged and marked done.
- **Checks:** after the 6b merge, `check:explorer` (no browser) passed: bake 0/7, vitest 54 files / 820 tests, eslint 0, tracker ok, knowledge ok, build ok (BodyExplorer chunk gzip 557.73 kB). The live check passed in the Action.
- **Planned, not started:** h4 (`plans/hosted/h4-hosted-docs.md`, in the queue under `hosted`), 6-0b (`plans/whole-body/6-0b-lobe-borders.md`, queue item `p6-0b`, port 5241 in its plan).

## Running right now
None. No agents, no servers, no headless Chrome. The Action run is finished.

## Rules (from the owner; non-negotiable)
- "Sonnet should do most of the coding, haiku can do easy stuff, and opus is just for orchestrating." Workers via `subagent_type: explorer-step`; 2 to 3 in parallel where files do not overlap.
- "only test what's necessary and nothing extra." Full `npm run check:explorer` once after a merge (under `gtimeout`), label checker one place per call under `gtimeout 2400`; say which checks were dropped.
- Standing OK to deploy finished, checked explorer work: now that means pushing checked work to `main`; check the Action run and tell the owner in one line what went live.
- No npm install (the start hook's `npm ci` is the only install). Never `git add -A`/`.`; never a bare `git stash`. Commit with `git -c core.hooksPath=/dev/null commit`; end messages with the `Co-Authored-By` line the harness gives. No home paths, names or emails in committed files (public repo).
- Heavy jobs one at a time via `npm run heavy -- <cmd>`; one background wait, never sleep loops; nothing in /tmp. Remove worktrees after merging, keep branches.
- Content: very realistic, own geometry, true size, zooms consistent (child shows the same object, from the same generator), complete detail, every fact sourced in `src/knowledge/sources.json` (checked against Crossref; never invent a source), levels change only by a button, plain words. Disease layers and medicines paused.
- Steps the owner must do: one numbered checklist, exact labels checked against docs or the owner's screen, copy-paste blocks, how to tell it worked; no status news mixed in (owner, 13 Dec: earlier instructions were "not nearly clear enough to easily follow").

## Next steps
1. **h4** (docs for the hosted coordinator): `npm run tracker:step -- h4 building`, `scripts/new-step.sh hosted-docs 5245`, launch an `explorer-step` worker with `frontend/src/lib/explorer/plans/hosted/h4-hosted-docs.md`. Review (the plan's cold-read test is in the report), merge, push, mark done. Docs-only, so the Action skips the deploy (paths-ignore `**/*.md`) unless other files change.
2. **6-0b** (smooth lobe borders, visible): can run in parallel with h4 (no shared files). `scripts/new-step.sh lobe-borders 5241`, worker on `frontend/src/lib/explorer/plans/whole-body/6-0b-lobe-borders.md`. Review the before/after shots yourself, merge, `check:explorer` once (with the browser label step for `brain` only), push (deploys), confirm the Action run, tell the owner.
3. **Write the 6c1 and 6c2 plans** (6c split in two; update the table in `PLAN-whole-body.md` and add queue items with `parent: p6`). Notes for 6c1 ("the body level package, detached"):
   - Move the figures table `src/knowledge/parts/body.json` (kind `figures`) to `src/knowledge/figures/body.json` (update `kit/body.test.js` and `src/knowledge/check.js`), because the package's graph join needs `parts/body.json` for its parts (skin, brain, spinal-cord).
   - `kit/body.js`: replace the placeholder brain box (16.5 × 13.5 × 12.1 cm, noSource) with the brain level's built extent: bounding box of `brainGeometry({detail:'low'})` cortex + cerebellum, mirrored in z, × `HEMI_CM_PER_UNIT` (1.25; about 15.6 × 11.3 × 14.0 cm: measure). Export `brainAnchor(frame)` (the brain level's origin in body cm, so the box centre lands on `headFrame`'s centre). The skull-fit tests (min gap 0.5 cm) must still pass; head breadth is 15.43 cm.
   - `levels/body/bake.js` + `runtime.js` (format of SPEC "Level packages", like `levels/hippocampus/`): skin from `bodySd` via `kit/sdf.js` `sdfGeometry` at about 0.5 cm (split into y slabs: it throws above 6 M cells), then meshoptimizer's simplifier (dev dependency, Node only) to about 0.5 mm error; brain = `brainGeometry({detail:'low'})` all parts, lobe meshes welded before encoding (they are non-indexed), right hemisphere drawn by the runtime as a mirror (scale z = -1), not baked twice; the brainstem tube sits 0.5-0.7 cm off the midline, so mirrored it is two overlapping tubes: look and say; spinal cord from the brainstem's end to the conus at L1/L2 following the spine's curves, about 1 cm thick, close to the back, with length, end level and widths from Crossref-verified sources (none in `sources.json` yet); skin translucent (0.25-0.35, rim light, no depth write); brain with the brain level's colours and materials.
   - Place descriptor: id `body`, `detached: true` (6c2 makes it the root), `VIEWS.body` in `places/layout.js` with unit 0.01 (1 unit = 1 cm), camera from the body's left and a little in front (the brain level looks from +z, the body's left); package ≤ 400 KB; tests: same bytes twice, height 175.62 ± 1 cm, brain inside the skin with ≥ 0.5 cm, cord meets the brainstem; **coincidence test**: the brain level's smooth surface moved by `brainAnchor` and 1.25 lies on the body's brain within 1 mm. Shots of `#body` looked at; label checker on `body` only. Port 5243. Not `places/brain.js` (6-0b and 6c2 own it).
   - 6c2: `places/brain.js` gets `parent: 'body'` and `anchor: anchorFor('body', 'brain', brainAnchor(...))`; body loses `detached`; `places.test.js` root = body; `docs/PLACES.md`, `docs/SCALES.md`; zoom frames body → brain looked at; default start stays `brain` until 6g.
4. **After h4 and one or two good runs:** set up the 5-hour scheduled coordinator (the `schedule` skill / cloud scheduled tasks) with the prompt h4 writes. Needs the owner's OK on the final prompt.

## Loose ends and open questions
- check:explorer's label step "hung 4.5 h" on hippocampus on 12 Dec, but `check-explorer.mjs` already kills each place's label run after 2400 s (`perPlaceSeconds`, commit 9426297). So the hang was not a missing timeout: either the kill failed or it hung outside that step. Look if it happens again.
- `shoot-zoom.mjs` stalls on brain → hippocampus under software rendering; no continuous zoom frames for that pair exist.
- The brain is still 9-13 % short front-to-back and 4-15 % low against Lancaster 2007; lobe colours look diagram-like (realism). Not raised with the owner yet.
- Baseline shot store does not exist in a fresh machine (`scripts/baseline.mjs update`, ~14 min); h4 documents how steps get "before" shots hosted.
- `firebase.json` rewrites exclude `tracker`; `/tracker` (no slash) redirect untested on the live host.
- The page tracker's "Updated" date now comes from `now[].updated` or the newest `done[].when`.
- `~/.local/bin` fallback for the gtimeout link may not be on PATH if `/usr/local/bin` is not writable; untested in a real session.
- 7 older committed docs contain home paths (old plans); new work must not.

## Measurements / reference numbers
- vitest full: 54 files / 820 tests (13 Dec, 162 s). Build ~5 s locally. Action deploy 3 min 33 s.
- Hosted trial: npm ci ~10 s, cold bake ~55 s, dev server < 2 s, label checker 1.5-3 min per place at one size.
- Brain: built 15.6 × 11.3 cm, 7.0 cm from the midline (5.61 units); cortex high 98,538 vertices in the first lobe mesh; low subdivision 24 sag 0.0048 units (0.06 mm).
- 6a body: stature 175.62 cm (gordon-2014), biacromial 41.57, chest depth 25.38, head length 19.95, head breadth 15.43 cm.

## Starter prompt
```text
You are the Science Atlas coordinator in a cloud session. Check out main (git checkout main && git pull). Read handoffs/HANDOFF-hosted-coordinator-2026-12-13.md completely first, then CLAUDE.md, frontend/src/lib/explorer/plans/PLAN-hosted.md and frontend/src/lib/explorer/docs/CLOUD.md.
First: check the environment (echo $CHROME; curl -sI https://api.crossref.org/works?rows=0 | head -1). Then run steps h4 (hosted docs) and 6-0b (smooth lobe borders) in parallel, each by an explorer-step (Sonnet) worker in its own worktree, as Next steps 1 and 2 say; review, merge, push main (the GitHub Action deploys), confirm the run, update the tracker. Then write the 6c1 and 6c2 plans from the notes in the handoff and tell me what you plan.
Guard rails: you only orchestrate, Sonnet writes code; test only what a change can break; never guess a decision that is mine; commit and push after every working part; no npm install; never git add -A; write a handoff in handoffs/ when done.
If anything in the handoff no longer matches the repo, trust the repo and tell me what differs.
```
