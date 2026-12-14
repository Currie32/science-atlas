# Handoff: hosted coordinator, scheduled run 4 (14 December 2026)

For the next coordinating session on the **Science Atlas** (Body Explorer; public repo; live site https://science-atlas-32.web.app). Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-14.md`. This was a scheduled run (fired 00:51 UTC, lock taken 00:52, ended about 02:25). Read this file, then `CLAUDE.md` and `frontend/src/lib/explorer/docs/CLOUD.md` ("The scheduled coordinator").

## Goal
- All development hosted: an Opus coordinator plans and reviews, Sonnet `explorer-step` workers write the code in worktrees, merges pushed to `main` deploy by GitHub Action.
- Product: p6, the whole body as the top level (`frontend/src/lib/explorer/plans/PLAN-whole-body.md`). Done now: 6-0 to 6d. Next: **6e** (chest organs), then 6f, 6g; the page switches to open on the body after 6g (owner's answer 2).

## Current state (checked 14 Dec, about 02:20 UTC)
- `main` = `origin/main` = `ac73565` plus this handoff and the lock release. Only worktree: the main checkout. Branches kept (merged, also on origin): `cd-body-package`, `cd-body-root`, `cd-brain-arrival`.
- **Done and live this run** (Action runs green: `4473b0a`, `d644b84`; `ac73565` see below):
  - **6c1** (merge on `main`, branch `cd-body-package`): `#body` package. Skin (bodySd meshed 0.5 cm, simplified to 13,024 triangles, opacity 0.3, rim light), both brain hemispheres from `brainGeometry({detail:'low'})` (right = runtime mirror), spinal cord 42.3 cm to L1/L2 (Boonpirak 1994, Saifuddin 1998, Frostell 2016, Ko 2004; all four DOIs re-checked against Crossref by the coordinator). Package 185 KB. Brain box measured 17.64 × 12.29 × 14.05 cm; `brainAnchor` (0.531, 169.086, 0) cm. The figures table moved to `src/knowledge/figures/body.json`. **Cranium changed** in `kit/body.js` (a boxier ellipsoid; same length, breadth, top) because the true brain came within 0.25 cm of the plain ellipsoid skin; least gap now 0.63 cm. Head looks a little loaf-shaped from the side.
  - **6c2** (branch `cd-body-root`): `brain` has `parent: 'body'`, `body` is the root, nothing detached. Up from brain and Home go to body; the page still opens on `brain`. `docs/PLACES.md` regenerated, `docs/SCALES.md` body row.
  - **6d** (branch `cd-brain-arrival`): no engine change needed. `scripts/shoot-zoom.mjs` rewritten from Chrome virtual time (stalled at the first capture after arrival) to a stepped page clock; `toPlace '..'` zooms out by Up. Frames both ways (folder `.claude/worktrees/checks/zoom-body-brain/`, `zoom-brain-body/`, git-ignored): the skin and right hemisphere dissolve smoothly in the existing cross-fade.
- **Checks**: after 6c1 `check:explorer --browser :5231 --only=body`: 7/7 pass (vitest 857, build gzip 558.46 kB, labels body 0 problems). After 6c2 `--only=body,brain`: 8/8 pass (vitest 857, build 559.84 kB, labels body and brain 0 problems). After 6d: only eslint on the script (script-only change; full check dropped because no app or test file changed).

## Running right now
Nothing. No agents, servers or Chrome. Lock set `free` in the same push as this handoff.

## Rules (owner; non-negotiable)
- "Sonnet should do most of the coding, haiku can do easy stuff, and opus is just for orchestrating."
- "only test what's necessary and nothing extra." Full `check:explorer` once after a merge; say which checks were dropped.
- Never guess an owner decision (scheduled runs: `tracker.json` `questions`); no npm install; never `git add -A`; `git -c core.hooksPath=/dev/null commit` with attribution lines; nothing personal in committed files; never push unchecked work to `main`.
- Content: very realistic, own geometry, true size, zooms consistent, every fact sourced, plain words. Disease layers and medicines paused.

## Next steps
1. **Arrival size step (small, engine):** at the end of every zoom-in the child appears about 6 % smaller and shifted for one frame (frames 11→12 of `zoom-body-brain`). Likely cause (unproven): `engine/transitions.js` `startIn` draws the child with its raw default camera (`childPose = cDef`) but arrival uses `defaultPose(place, aspect, c.fitAspect())`; `childFit` (line ~68) is computed but unused. Write a step plan: draw the fade from the fitted pose; acceptance = last transition frame equals the arrival frame for `body → brain` and `brain → hippocampus` (`shoot-zoom.mjs`).
2. **6e** chest organs: write `plans/whole-body/6e-chest-organs.md` (sources for lung, heart, diaphragm sizes and positions, Crossref-checked), port 5243. Add `p6-e` to the tracker queue (6d was added by hand under `p6`).
3. Possible small steps: the brainstem doubled by the mirror at the body level (suggested fix: stem at z 0 in `kit/brain.js`, drawn once, changes the brain level's picture slightly); the pre-existing `check-explorer-bounds.mjs --only=brain` wheel-out failure.

## Loose ends and open questions
- **Realism (for the owner's look at the 6c shots, which PLAN-whole-body asks for before organs go in):** the skin reads as a mannequin: tube shoulders with a ridge, no neck shape, egg hands without fingers, flat oval feet, a big flat ear, a crease at the buttocks (y ≈ 84), boxy head. Low contrast against the beige ground. Lobe colours look like a diagram at body scale. Consider asking the owner (tracker question) whether to improve the skin before 6e.
- 6c1 coincidence: low-detail folded crowns differ from the high mesh by up to 2.8 mm (median 0.32 mm); tests compare against the smooth surface.
- `docs/SCALES.md` brain span says 13.4 cm; `VIEWS.brain` gives 16.6 cm (stale figure, not changed).
- The cord's depth under the skin, the place of each width and the vertebra spacing (3.7 cm) are drawn without a source (said in the part card). The cord numbers came from abstracts (Europe PMC), not full texts.
- Adding to `sources.json` re-bakes every level (identical output); docs say "bake only what you touch".
- On arrival in brain the labels and panel switch only at the end of the fade (panel says "Body" until then).
- From earlier handoffs, still open: environment name in docs; `ContextMap.jsx` neuron levels only; WORKFLOW.md `seed-input-hashes` paragraph; `/tracker` redirect untested; 7 old docs with home paths; phone rotate fix untried on a real phone.

## Measurements
- Body package 185 KB (manifest 10.7, data 174); bake 4.8 s. Skin 13,024 tris; brain about 26 k (low); cord about 4 k.
- `VIEWS.body` = view([-93.4, 97.3, 311.2], [0, 88, 0], 0.01). Brain anchor radius 8.29 cm.
- vitest full 857 tests ~125 s; labels body 85 s, brain 89 s; Action deploy ~3 min; transition 550 ms at speed 2.
