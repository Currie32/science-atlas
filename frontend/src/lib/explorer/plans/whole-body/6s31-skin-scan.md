# Step 6s31: one check for the whole skin

Agreed with the owner in the chat, 20 December 2026, after a review of the hosted runs. Steps 6s10 to 6s24 mostly repaired faults made by the way the skin is built: seams, ledges, creases, facets and specks (a flat cap standing out of the trunk, stacked reliefs, gates that cut, polyline distances that crease at every bend, the simplifier keeping position but not shading). Each was found by eye in a review, often several runs after it was made, and each fix added a test for one region only. This step adds one scan of the **whole** skin, run on every body step, so a new seam anywhere fails at once instead of waiting for a review. It does not change the skin: it may run while a body step is building.

## What to build
**Part 1 (about 45 minutes): the scan.** `frontend/scripts/scan-skin.mjs` (or a function in `levels/body/skin.js` that the script and a test both call): builds the skin as the tests do (`skinMesh(bodyFrame())`, `bodySd` for the field; `levels/body/skin.test.js` lines 1 to 11 show how) and scores it everywhere:
1. **Facets** (the 6s24 measure, `skin.test.js` lines 13 to 51, made general): for every triangle, the worst angle between the corners' normals blended across it and the field's normal, at its middle and its three edge middles. Over 10 degrees is a facet.
2. **Creases and ledges in the shape**: at every vertex, how fast the field's normal turns, in degrees per cm, toward each mesh neighbour (the measure the region tests already use, e.g. `kit/body.test.js` 6s21 knee, line 855). Keep the worst per vertex.
3. **Sharp mesh edges**: the angle between the two triangles on each edge.
4. **Flipped triangles**: a triangle whose own normal points against the field's normal at its middle (the 6s8 specks).
5. **Two layers close together**: from each vertex, step inward along the normal 0.05 to 0.6 cm; if the field turns outside again within that, the skin has two near-coincident surfaces there (the 6s24 wrist ridge was one, 0.4 cm apart).

Each score is kept per vertex (and per triangle where it belongs to one), with its **region**. There is no region helper yet: define the regions in the scan from the body's frame and figures (head and face, neck, shoulder, chest, belly, back, upper arm, elbow, forearm, hand, hips and buttocks, thigh, knee, calf, ankle and foot; left and right), the same names the realism loop uses.

**Real sharp places** are not faults: the lip line, the nostrils, the eye openings' cut edges (6s26), the ear, the nails, the clefts between fingers and toes, the navel, the gluteal cleft. They go in an allow-list in `levels/body/skin-scan.allow.json`: a box or ellipsoid in body cm, a name, and one line of why. Keep it short: each entry must name a real feature.

Output, into the git-ignored checks folder (`.claude/worktrees/checks/scan/<name>/`): `scan.json` (every hot spot: position, region, which measure, how bad, the nearest `shoot-body.mjs` view) and `scan.md` (per region: the count over each limit, the worst five spots, and the triangles in that region). The triangle counts per region are for 6s32 (below).

**Part 2 (about 20 minutes): does it find what reviews found?** Run the scan on the skin as it was before five fixes and check that it puts each known fault in its top spots for that region:
- before 6s10 (`33ee067^`): the seam at the shoulder line;
- before 6s15 (`d6df996^`): the band across the hips at 93 to 96 cm (the leg's flat top);
- before 6s18 (`6191cb0^`): the scratch on the back of the elbow (a terrace 0.84 cm deep, a 64-degree wall);
- before 6s23 (`a541a86^`): the torn eyes and the crease across the chin (up to 894 degrees per cm);
- before 6s24 (`968b6d2^`): the facets on the back of the hand and the toes.
Use a throwaway worktree at each commit (`git worktree add` under `.claude/worktrees/`, removed after) and the scan script from your branch. Set the limits of part 3 from what you measure here, with the same definitions the test will use (two plans set limits that could not fail the old code: measure them, never guess). If a known fault does not show, change the measure until it does, and say how.

**Part 3 (about 20 minutes): the test.** In `levels/body/skin.test.js` (it already builds the mesh once; do not build a second one), a test that runs the scan and compares it with `levels/body/skin-scan.baseline.json` (committed: per region, the count over each limit and the worst value). It fails when a region gets a new spot over the high limit outside the allow-list, or a region's count over the low limit grows by more than a small margin you set from the noise between two bakes of nearly the same skin. The failure message names the region, the spot's position and the nearest view. A body step that makes a region better updates the baseline in the same commit; one that makes it worse must say why in its plan. Say how long the test takes.

**Part 4 (about 20 minutes): see it.** `HEAT=<path to scan.json>` in `frontend/scripts/shoot-body.mjs`: with `SOLID=1`, paints the skin by score (grey where nothing is wrong, hot where the scan found a spot), through the dev hook `window.__body` the solid look already uses. The baked package must have the same vertices as the scan's mesh (the bake is deterministic, `skin.test.js` checks the same bytes): check the counts match and fail loudly if not. Take `front`, `back`, `side`, `side3q`, `back3q`, `face`, `handback`, `foottop` on `main` and look at them. h6 and 6s33 also change `shoot-body.mjs`: keep your edits small and in their own places, and rebase on `main` before reporting.

## Files it may touch
New: `frontend/scripts/scan-skin.mjs`, `levels/body/skin-scan.allow.json`, `levels/body/skin-scan.baseline.json`. Changed: `levels/body/skin.js` (only to export a scan function or a helper the scan needs; no change to the mesh it makes: the package bytes must not change), `levels/body/skin.test.js` (the new test, reusing the mesh), `frontend/scripts/shoot-body.mjs` (`HEAT` only), `docs/CHECKS.md` (the scan, its usage and output; the rule that body steps run it and update the baseline), `plans/whole-body/realism-loop.md` ("Rules for every realism step": run the scan before and after; a review starts from the heat shots), `.claude/agents/explorer-step.md` (owner, 20 Dec: fewer send-backs; only this: a body step runs the scan before it reports, fixes any new hot spot it made or says why it is real, updates the baseline where a region got better, and puts the scan's before/after counts for its regions in the report). Not `kit/body.js` or the field.

## Acceptance
- Part 2: each of the five old faults is among the scan's top spots of its region on its old commit, and gone or much lower on the commit that fixed it. A table in the report: commit, fault, the scan's value and rank before and after.
- On `main`: the scan's report and the eight heat shots, looked at; one line each of what the hot spots are (real fault, real feature to allow, or noise). The real faults found that no review has logged go into `realism-loop.md` "Known faults".
- The new test passes on `main` and fails on a skin with a seam put in on purpose (a temporary change in a scratch branch, not committed), with a message that names the region and the view.
- Bake body twice: the package is byte for byte what it was (`body.c14e497c1a`, or whatever `main` has when you start); skin triangles unchanged.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean.
- Dropped: build, other places, the full check (the coordinator runs it once after the merge).

## Numbers checked (20 December 2026, on `main` at `2cb84ab`)
- `levels/body/skin.js`: `CELL` 0.25 cm, `ERROR` 0.043 cm, `FACE_TIERS` line 27, `LIMB_TIERS` 38, `skinMesh(frame, {...})` line 103.
- `levels/body/skin.test.js`: builds `skinMesh(bodyFrame())` once (line 11); the 6s24 shading measure at lines 13 to 51 (regions `handBack`, `chin`, toes only).
- `levels/body/body.test.js` line 75: skin under 40,000 triangles (39,126 now).
- Merges of the fixes used in part 2: 6s10 `33ee067`, 6s15 `d6df996`, 6s18 `6191cb0`, 6s23 `a541a86`, 6s24 `968b6d2`.

## Next, after this step (not part of it)
**6s32, the skin's budget:** with the scan's triangles per region, where the 39,126 triangles and 364 KB go, what simplifying the whole skin with the field's normals (as 6s24 did for the hands and feet) would save at the same shading truth, and the frame time on a phone; it ends with the limits the next body steps should work to. The coordinator plans it after this step.

## Rules
The brief rules (the explorer-step agent type has them). Effort: **high**, the default (it measures the skin's geometry and adds a level test). Port 5249. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-6s31`). Remove the throwaway worktrees of part 2. Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report.
