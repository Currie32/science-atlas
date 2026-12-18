# Handoff: scheduled coordinator, 18 December 2026, third run (review 4, abdomen, face surface, hands and feet)

Follows `handoffs/HANDOFF-scheduled-coordinator-2026-12-18b.md` (its loose ends still stand unless this file says otherwise). For the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read this whole file before starting.

## Goal
Keep making `#body` look like a real adult man before the chest organs (standing plan `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`). The skin stays see-through (owner, 15 Dec: "Keep the skin see through").

## What this run did (lock taken 18 Dec 16:02 UTC)
1. **Review 4** of the whole body from `main` (body `d241f914c1`): all 105 views of `frontend/scripts/shoot-body.mjs` see-through and 37 solid views. Logged at the top of the realism loop's Review log. Ranked: (1) no V from behind (owner question `body-build`); (2) the abdomen → 6s22; (3) the face in the solid view → 6s23; (5) the back of the hand and the toes faceted → 6s24.
2. **6s22 the front of the abdomen** (plan `plans/whole-body/6s22-abdomen.md`): merge `d92cb34`, body `b79b3743da`. The rectus was a narrow column of small pads with two hard lines down to the groin (the panel's edge and 6s20's outer strip stacked). Now one broad panel each side with one soft edge, wedge intersections, a smooth lower belly; the iliac crest's front no longer a knob. Two new tests. Live (Action run for `0352735` green).
3. **6s23 the face's surface** (plan `plans/whole-body/6s23-face-surface.md`): merge `a541a86`, body `0b47726547`. Sent back once (nostrils ragged, the lower lip and chin a horizontal bar). Causes: the skin simplifier, polyline-distance reliefs (creases), the relief gate cutting the chin, an unmirrored cupid's bow. Now spline bump reliefs, mirrored, and the face simplified in two tiers (`FACE_TIERS` in `levels/body/skin.js`). New tests. Live (Action run for `e4542b3` green).
4. **6s24 the hands and feet meshed smooth** (plan `plans/whole-body/6s24-hands-feet-mesh.md`): merge `968b6d2`, body `7436c04153`. Sent back once (round 1 made the back of the hand a raised pad with a rim and a wrist ridge). Now `LIMB_TIERS` simplify the back of the hands and the toes with the field's normals as an attribute (`simplifyWithAttributes`), and the hand's plate is a superellipse starting in the forearm. **The skin triangle cap was raised from 34,000 to 40,000** (`levels/body/body.test.js` 74; the package stays under 400 KB). Live (Action run for `a855138` green).
5. Each step's remaining faults are in the realism loop's "Known faults" (new entries: Front of the abdomen, Face surface, Hands and toes meshed).

## Where things are
- `main` (repo root) is the integration branch and deploys. No worktrees left. Branches `cd-6s22`, `cd-6s23`, `cd-6s24` kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed), under `.claude/worktrees/checks/shots/`: `r5/` (review 4: `r-<view>.png` see-through, `s-<view>.png` solid, `m/` region montages), `6s22/compare/`, `6s23/cmp2-*`, `6s24/cmp-*`, `cmp2-*`, `cmp3-*`.
- Full check logs: `.claude/worktrees/checks/logs/check-6s22.log`, `check-6s23.log`, `check-6s24.log`.
- New shoot views: `nostril`, `nostrilside`, `mouthclose`, `jaw3q` (6s23), `handbackc`, `toetopc` (6s24).
- Skin meshing tiers: `frontend/src/lib/explorer/levels/body/skin.js` (`FACE_TIERS`, `LIMB_TIERS`, `skinMesh`'s `tiers` option; a tier may take `mirror` and `normals`).

## Current state
- Body package `body.7436c04153`: data 330 KB plus manifest 11.4 KB (about 342 KB; cap 400 KB); skin 38,876 triangles (cap 40,000).
- Full `check:explorer` on the 6s24 merge (18 Dec): all 6 steps pass; vitest 57 files, 990 tests; eslint 0; build passed (BodyExplorer chunk gzip 572.90 kB).
- 6s22, 6s23 and 6s24 are live: the Action runs for `0352735`, `e4542b3` and `a855138` are green (checked this run).
- Tracker: `p6-s22`, `p6-s23`, `p6-s24` live. One open question: `body-build` (unanswered).

## Running right now
Nothing: no subagent, dev server or Chrome (the main dev server on 5231 is stopped at the end of the run). The lock file is set to `free` in the last push.

## Rules
As in CLAUDE.md and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5). Most important here:
- Never push unchecked work to `main`: a push deploys. (A tracker.json commit also deploys, so do not push it between a merge and its full check.)
- One body step at a time (one skin mesh).
- Review the shots yourself and send a step back while it looks wrong (twice at most).
- Owner decisions go into `tracker.json` `questions`; never guess them. Do not plan a leaner build until `body-build` is answered.
- A queue item's `parent` must be a top-level item (`p6`), not `p6-real` (the tracker check fails on two levels).

## Next steps
1. Take the lock; check the last Action run is green.
2. If the owner has answered `body-build`, record it in `docs/DECISIONS.md` and the realism loop, remove the question, and plan the V taper step.
3. Otherwise plan the worst remaining fault as 6s25. Candidates (from review 4 and the steps' "Still" lines):
   - the lower lip and chin pad a little lozenge-like, the inner eye corners pit-like, the jaw's lower edge a faint line (`face`, `faceclose`, `face3q`, solid);
   - the slot under the crotch still a slit over its top 8 cm, the thighs near-parallel below (`crotchup`, `thighfront`);
   - the abdomen's pads faint and a little knobby in `side3q`; a faint shading at the hip front;
   - the knuckles of the hand a soft arc, the palm side and fingers not tiered (`handpalm`, `handtips`); the fifth toe's outline angular (`toeouter`);
   - the olecranon a soft knob, a pale line along the triceps seam (`elbowback`);
   - the cheeks beyond the face tiers and the forehead gently faceted (solid). The triangle cap has about 1,100 spare: a further tier needs a reason and a package-size check.
4. Re-take `chest3q`: it came out blank in review 4 (a shot flake; 6s23's worker saw one blank `facebelow` too).

## Loose ends
- **No baseline store** on the cloud machine: workers use route (a) of `docs/CHECKS.md` section 8. CHECKS.md still assumes a store.
- **Blank shots**: about one in 100 `shoot-body.mjs` shots comes out blank (9 KB). Check sizes after a run and retake.
- **Thin test margins**: 6s24's hand-back test (23.5 against 25 degrees per cm; 10.3 against 12); 6s22's profile notch 0.109 against 0.12; the chest breadth 0.84 cm from its limit.
- **The main dev server's background job** was stopped by the harness's 30-minute default limit once this run; start it with a longer `timeout` when a worker needs it.
- Older loose ends from the 17 and 18 Dec handoffs (the 47-hour gap in scheduled runs, the fifth toe's curl capped by the five-runs test) still stand.

## Starter prompt
```text
Work in the repo root (/home/user/science-atlas) on main. Read handoffs/HANDOFF-scheduled-coordinator-2026-12-18c.md completely first, then CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md ("The scheduled coordinator") and frontend/src/lib/explorer/plans/whole-body/realism-loop.md. Take the coordinator lock and check the last deploy run is green. If the owner answered the body-build question, record it and plan that step; otherwise plan the worst remaining body fault from the handoff's list as 6s25 (the form of plans/whole-body/6s22-abdomen.md, limits measured on the old code with the test's own definition) and run it with an explorer-step worker in its own worktree. Review its compare images yourself and send it back while it looks wrong. Never push unchecked work to main; release the lock at the end. If anything in the handoff no longer matches the repo, trust the repo and say what differs.
```
