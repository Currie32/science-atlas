# Handoff: hosted coordinator, run 3 (13 to 14 December 2026)

For the next coordinating session on the **Science Atlas** (the Body Explorer: a zoomable 3D body, all our own geometry, public repo, live site https://science-atlas-32.web.app). Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-13b.md`. This run was the scheduled coordinator (started by hand from the schedule, 13 Dec 21:55 UTC). Read this whole file before starting, then `CLAUDE.md`, `frontend/src/lib/explorer/docs/CLOUD.md` ("The scheduled coordinator") and `frontend/src/lib/explorer/plans/whole-body/6c1-body-package.md`.

## Goal
- All development runs hosted: an Opus coordinator plans and reviews; Sonnet `explorer-step` workers write the code in worktrees; merges are pushed to `main`; a GitHub Action deploys.
- Product: p6, the whole body as the top level (`frontend/src/lib/explorer/plans/PLAN-whole-body.md`). The owner's brain-realism items before it (p6-0c, p6-0d) are now done, so next is **6c1** (the body package, detached), then **6c2** (the body becomes the root).

## Where things are
- Repo `github.com/Currie32/science-atlas`, integration branch `main` (the clone's main checkout). Worktrees via `scripts/new-step.sh <step> <port>`.
- Deploy: `.github/workflows/deploy.yml` on push to `main`; check with `gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'` (REST only).
- Plans written this run: `frontend/src/lib/explorer/plans/whole-body/6-0c-brain-proportions.md`, `.../whole-body/6-0d-parieto-occipital-groove.md`, `.../free-exploration/touch-orbit-wall.md`.
- Shots and helper scripts (git-ignored, lost with the machine): `.claude/worktrees/checks/shots/{brain-proportions,touch-orbit,po-groove}/`; phone-drag scripts `.claude/worktrees/checks/touch/drag2.cjs`, `drag3.cjs` (env `URL`, `PX`, `OUT`, `BACK`; Playwright `devices['iPhone 13']`, one-finger drag by CDP `Input.dispatchTouchEvent`, logs `window.__explorer.cameraPose()`).

## Current state (checked 14 Dec, 00:05 UTC)
- `main` = `origin/main` = `b96ee5d` plus this handoff and the lock release. Only worktree: the main checkout. Branches kept (all merged): `cd-brain-proportions`, `cd-touch-orbit` (also on origin), `cd-po-groove`.
- **Done and live this run** (every Action run green: `3db2f4f`, `4ffa3ce`, `f418ec9`, `b96ee5d`):
  - **6-0c** (merge `3eaffe5`): the brain is 17.66 cm long and 12.30 cm high (cortex only, Lancaster 2007 Table I "cerebral dimensions" 17.2-18.0 and 11.8-13.2); width unchanged 7.03 cm. Built in the old frame and stretched (`SX` 1.21, `SY` 1.27 in `kit/brain.js`); folds sampled in the old frame. Cerebellum moved 1.5 cm forward so the occipital lobe overhangs it. Hippocampus anchor `[1.573, -2.413, 2.13]`. `VIEWS.brain` now `view([0, -0.1, 21], [0, -1.3, 0], ...)` so the whole brain incl. brainstem is in frame; `fitWidth` 17. Low-detail border test tolerance went 1e-4 → 0.08 units (a cut point near the lateral-sulcus tip, 0.6 mm off; high detail still 1e-4).
  - **touch-orbit** (merge `a170090`), from the owner's chat report "When I'm using my phone, using one finger to rotate doesn't work well. Fix this": on a phone the brain's default camera sat at the camera box's wall, so an orbit was sprung back by translation while the view kept turning: the brain left the screen (reproduced: a 120 px swipe → empty screen). Fix: `nav.js` `fitOrbit` slides an out-of-box orbit pose toward the pivot (same view direction); `engine/freecam.js` keeps an unconstrained "ideal" pose per gesture, so the slide is reversible (200 px right then back = start pose to 0.03 %); brain `nav.bounds` now `min [-22, -17, 0]`, `max [22, 17, 38]` (half-diagonal 33.7, inside the `bounds.test.js` rule radius ≤ default sphere radius 34; ±34 was tried and broke that rule). Phone: 60 px swipe = 33° clean turn; 200 px (≈110°) reaches the z = 0 wall behind the cut medial face and comes in close, still showing brain. Not tried on a real device.
  - **6-0d** (merge `ba0a0ff`): a parieto-occipital notch, `0.35 * exp(-((zn/0.6)^2))` along `OCCIP_0`, width 0.14; deepest at the top margin, gone by zn ≈ 1, no dark tube. Default view visually unchanged (0.02 % pixels differ); the notch shows in close views over the top margin (`shots/po-groove/close-after.png`). Subtle, by design (real lateral notch is small).
- **Checks** (coordinator, main checkout, server 5231): after 6-0c `check:explorer --only=brain,hippocampus`: all 8 pass (vitest 827/827, eslint 0, build gzip 558.28 kB, labels brain 2 views and hippocampus 20 views 0 problems). After touch-orbit `--only=brain`: 7/7 pass (vitest 832). After 6-0d `--only=brain`: 7/7 pass (vitest 834, build 558.54 kB, labels 0 problems).

## Running right now
None. No agents, no servers, no Chrome. The coordinator lock is set `free` in the same push as this handoff.

## Rules (from the owner; non-negotiable)
- "Sonnet should do most of the coding, haiku can do easy stuff, and opus is just for orchestrating."
- "only test what's necessary and nothing extra." Full `check:explorer` once after a merge; say which checks were dropped.
- Never guess an owner decision (scheduled runs: add to `tracker.json` `questions`); no npm install; never `git add -A`; `git -c core.hooksPath=/dev/null commit` with the harness's attribution lines; no home paths, names or emails in committed files; commit and push after every working part; never push unchecked work to `main` (a push deploys).
- Content: very realistic, own geometry, true size, zooms consistent, every fact sourced, plain words. Disease layers and medicines paused.

## Next steps
1. **6c1**: `npm run tracker:step -- p6-c1 building` (from `frontend/`), `scripts/new-step.sh body-package 5243`, an `explorer-step` worker on `frontend/src/lib/explorer/plans/whole-body/6c1-body-package.md`. **Re-check its Numbers checked first**: the brain is now 17.7 × 12.3 (cortex) and about 17.7 × 14.4 cm with cerebellum and brainstem; `kit/body.js` still has unsourced `brainLength: 16.5`, `brainHeight: 12.1` that 6c1 should measure from `kit/brain.js`. Review the `#body` shots yourself, check new sources against Crossref, merge, `check:explorer --browser ... --only=body`, push, confirm the run.
2. **6c2** after 6c1: `plans/whole-body/6c2-body-root.md`, port 5243.
3. Tell the owner in chat (if they have not seen it in the notification): the phone rotate fix is live and wants trying on a real phone.

## Loose ends and open questions
- **The tracker's 6-0c figures were wrong:** it said 9-13 % short and 4-15 % low; measured against the cerebrum (as the source's table is), the gap was 15-19 % and 18-27 %. The fix follows the source. The source's full text could not be re-read from the cloud (PubMed Central refused by the network policy); the table's figures are as recorded in `sources.json` on 11 Dec.
- **Pre-existing failure** (on `main` before this run, unchanged by it): `check-explorer-bounds.mjs --only=brain` fails "wheel out ... OUTSIDE after release" (the camera is far outside after a long wheel-out and the spring does not bring it back in the test's time). Not fixed; worth a small step (soft bounds / wheel-out limit).
- Touch: a long phone swipe past the cut medial face slides in close to the brain (by design of the box, min z 0). If the owner wants more room on the phone, either relax the `bounds.test.js` radius rule for the brain or bring the phone default view nearer (the phone default sits at max z 38 because `fitWidth` 17 backs off in a narrow view).
- 6-0d notch is subtle; if the owner wants it visible at default zoom, raise its depth (0.35) or add a short dark tube.
- `shoot-anchor-zoom` follows the neuron chain, not brain → hippocampus; use `shoot-zoom brain 0 hippocampus` (slow under software rendering: 14 frames in 25 min, landed on the hippocampus).
- Running `npm run bake:levels` outside the lock in the main checkout baked all 7 packages (40 s); `check:explorer` afterwards said 0 baked. Use `npm run heavy -- npm run bake:levels`.
- From earlier handoffs, still open: environment name in docs; `ContextMap.jsx` covers neuron levels only; WORKFLOW.md's old `seed-input-hashes` paragraph; `/tracker` (no slash) redirect untested; 7 old docs with home paths.

## Measurements / reference numbers
- Brain cortex (high detail) after 6-0c: x −7.13 to 7.00, y −5.41 to 4.43, z 0 to 5.62 units (1 unit = 1.25 cm). Cerebellum x 1.31 to 6.80; brainstem y −7.05 to −2.07. Triangles high 98,750 (after 6-0d), low 13,768.
- Default poses: phone (iPhone 13, 390x664) pos `[0, 1.12, 38]` target `[0, -0.73, 5.44]`; desktop 1440x900 pos `[0, -0.08, 21.31]` target `[0, -0.99, 5.39]`.
- vitest full 834 tests, ~117 s; labels:brain 87 s; labels:hippocampus ~17 min under software rendering; Action deploy ~3 min.

## Starter prompt
```text
You are the Science Atlas coordinator in a cloud session. Check out main (git checkout main && git pull). Read handoffs/HANDOFF-hosted-coordinator-2026-12-14.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md and frontend/src/lib/explorer/plans/whole-body/6c1-body-package.md.
Take the coordinator lock as CLOUD.md says. Re-check 6c1's "Numbers checked" against the new brain size (6-0c), then run step 6c1 (the body package, detached) by an explorer-step (Sonnet) worker in its own worktree; review the #body shots yourself, check new sources against Crossref, merge, run check:explorer once, push main, confirm the Action run, update the tracker, and tell me in one line what went live.
Guard rails: you only orchestrate; test only what a change can break; never guess a decision that is mine; commit and push after every working part; no npm install; never git add -A; release the lock and write a handoff when done.
If anything in the handoff no longer matches the repo, trust the repo and tell me what differs.
```
