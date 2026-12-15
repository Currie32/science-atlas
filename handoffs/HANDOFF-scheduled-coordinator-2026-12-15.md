# Handoff: scheduled coordinator run (14 to 15 December 2026)

Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-14e.md`. For the next coordinator session (scheduled or with the owner) of the Science Atlas Body Explorer. Read this whole file before starting, then `CLAUDE.md`, `frontend/src/lib/explorer/docs/CLOUD.md` ("The scheduled coordinator") and `frontend/src/lib/explorer/docs/DECISIONS.md` (the 2026-12-14 entries, the last one "a real face").

## Goal
A very realistic whole body at `#body`, built step by step (`tracker.json` queue). The owner's words (14 Dec): "The body still isn't very realistic. Look at the torso and fingers. **You should verify work more before calling it done.**" and, in this run's chat, with a phone screenshot of the body from the side: "The face also looks weird. Fix that too." Review rule: the coordinator looks at the shots itself from many directions and sends the worker back while it still looks wrong.

## Where things are
- Integration checkout: the repo root on `main` (deploys on push via `.github/workflows/deploy.yml`).
- No step worktrees. Step branches kept on origin: `cd-camera-feel`, `cd-torso`, `cd-hands-feet` (all merged).
- Body review shots: `frontend/scripts/shoot-body.mjs` (new in the repo this run). From `frontend/`: `TMPDIR=../.claude/worktrees/checks/chrome-tmp gtimeout 1200 npx -y node@22 scripts/shoot-body.mjs <baseUrl> <outDir> <prefix>`; `VIEWS=a,b` picks views (torso, hand, foot, face, `ownerside` views in its table). Needs a dev server for the checkout (port 5231 for the main checkout).
- Camera drag measurement: `frontend/scripts/measure-camera-drag.mjs` (from camera-feel; `--zoom=place:f`).
- Plans: `frontend/src/lib/explorer/plans/whole-body/6s5b-feet.md`, `6s6-head.md`, `6s7-face.md`.

## Current state (checked in this run)
Live (each Action run checked green with the REST API):
- **camera-feel** (merge `8238626`, tracker live `ff9a9bb`): one turn rule, half a turn per canvas height for mouse and finger, at most 0.2 rad per pointer event; the view turns about the place's centre while that centre is in the middle of the view and about as deep as the target. Worker's tables: at default views the centre stayed in place (0 px) for every press, before up to 491 px (body) and 1451 px (brain). I looked at the frame strips (body and brain stay centred).
- **brain.test.js**: 20 s timeout on two per-vertex tests (they take about 5 s here, at vitest's 5 s limit) (`8238626`).
- **6s4 torso** (merge `d854b02`, live `5e6903d`): pectoral sheets with a lower border, rectus pads, waist taper, shoulder blades, erectors, lats, flat sacrum; `skin.js` removes doubled zero-volume faces after the simplifier (`stats.doubledFaces`), `SHIFT` `[0.0659, 0.0211, 0.0759]`. Sent back once (knife-edge midline, line across the chest top, iliac shelves, bar abs, high cleft, slit spine); all softened. Still: mild V taper, soft relief under the see-through skin, a faint line at the neck base, small step at one hip.
- **6s5 hands and feet, first pass** (merge `68818b0`, Action run on `48dba83` green, tracker `p6-s5` live): fingers with taper, pads, nails, creases, relaxed curl; thumb beside the index on the thenar pad; five separate toes with nails; rounder heel with Achilles ridge; smooth shin taper; skin `ERROR` 0.04 cm. Body package `body.7068016c6b` (data 286 KB, about 27,400 triangles; test limit 30,000). Sent back once. **Not done**: the foot is still a wedge with a squared heel from the side, peg toes; a thin ring round each lower leg (pre-existing, cause unknown: not the leg field, slab seams or simplifier per the worker). → step 6s5b.
- Full `npm run check:explorer` after the last merge (00:20 UTC 15 Dec): 6/6 pass, vitest 57 files, 936 tests.
- Tracker: added `p6-s7` (face) after `p6-s6`, and `p6-s5b` (feet second pass) before `p6-s6`. No open questions.

## Running right now
- Nothing. No subagents, dev servers or Chrome. Lock file `handoffs/coordinator-lock` set to `free` in the same push as this handoff.

## Rules (from the owner; non-negotiable)
- Verify from many directions before merging a visible step; send it back while it looks wrong; say what is still wrong when merging an improvement.
- Realistic from the first build; own geometry; true size; every fact sourced (`sources.json`, Crossref-checked); never invent a source or id.
- Never push unchecked work to `main` (it deploys); full `check:explorer` once after a merge.
- Stage named paths; `git -c core.hooksPath=/dev/null commit`; Co-Authored-By line; no personal names or home paths in the repo.
- Disease layers and medicines paused.

## Next steps
1. Check the last Action run (`gh api "repos/Currie32/science-atlas/actions/runs?per_page=3"`): this handoff's push only changes `tracker.json` and `handoffs/`, and should be green.
2. **6s5b** feet and ankles (`plans/whole-body/6s5b-feet.md`): first find the ankle ring's cause. Then 6s6 head, then 6s7 face (the owner's latest note). These touch the same skin mesh, so run them one at a time. If the owner wants the face sooner, reorder `tracker.json` (6s7 needs 6s6's cranium).
3. Use `scripts/new-step.sh <step> 5243` and brief an `explorer-step` worker with the plan path, worktree and port.

## Loose ends and open questions
- Camera: at mid-zoom (brain at 0.6 of its distance) a 300 px drag moves the centre 218 px (in view, outside the middle half). A fast flick lags because of the 0.2 rad cap, which drops the excess. Carrying it over instead is a design choice for the owner.
- `check-explorer-bounds.mjs`: "wheel out ... OUTSIDE after release" fails for **body and brain** on main both before and after camera-feel (not new); the script also fails "never reached the place" when two places run in one call (same navigate-then-reload bug the drag script had; fixed there, not in the bounds script).
- `figures/body.json`: `waistBreadth` 32.64 > `chestBreadth` 28.94; the survey's definitions are not in the repo (unverified reading: waist at the navel/iliac level).
- Hands: no palm creases; the thumb's nail is hard to see; finger creases read as dark scratches; fingertips slightly faceted at the 0.25 cm grid.
- Torso: soft under the see-through skin (opacity 0.42); the spinal cord shows as a dark line through the chest.
- Everything in the earlier handoffs' loose ends still stands (brain card disease sections, body text overlap).

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read /home/user/science-atlas/handoffs/HANDOFF-scheduled-coordinator-2026-12-15.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and docs/DECISIONS.md (2026-12-14 entries). First: check the last deploy run is green. Then start step 6s5b (plans/whole-body/6s5b-feet.md) with an explorer-step worker in its own worktree (scripts/new-step.sh 6s5b 5243). Review its shots yourself from many directions and send it back while it looks wrong. Never push unchecked work to main; take and release the coordinator lock. If anything in the handoff no longer matches the repo, trust the repo and tell me what differs.
```
