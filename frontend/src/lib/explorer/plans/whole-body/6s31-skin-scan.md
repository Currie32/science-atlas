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

## Results (20 December 2026, built by the explorer-step agent)

**Built:** `frontend/scripts/scan-skin.mjs` (the scan, `scanSkin`, the regions, the views, the rules, the command line), `scan-skin.test.js` (the scan on made-up skins), `levels/body/skin-scan.allow.json` (10 real sharp places), `levels/body/skin-scan.baseline.json` (the scan of `main` at `8b00f24`, after 6s34 and 6s30b narrowed the head; the first one, on `5fd058e`, was replaced: 19,472 vertices, 38,940 triangles), the "6s31" test in `levels/body/skin.test.js` (13 s on the mesh the file already builds), `HEAT` in `shoot-body.mjs`, docs (`CHECKS.md` 8c, `realism-loop.md`, `explorer-step.md`). `skin.js`, `kit/body.js` and `bake.js` are unchanged: the package bytes cannot have changed (`git diff 5fd058e` on them is empty; `bake:levels` twice: `0 baked, 8 up to date`).
**Regenerate the baseline** after any merge that changes the skin (done once, for the head of 6s34 and 6s30b, after the rebase on `8b00f24`; the body package then baked to `body.8484d3591b`, the hash `levels.json` already holds, so the bake is deterministic): `cd frontend && npm run heavy -- node scripts/scan-skin.mjs --name=main --write-baseline` (about 35 s), then commit `levels/body/skin-scan.baseline.json`.

**What the scan does differently from the plan's first sketch (all from measuring part 2):**
- `crease`: the field's normal is sampled every 0.1 cm along each mesh edge, not only at the two ends. At the ends alone the chin's crease read 273 degrees per cm before 6s23 (the plan's 894 came from a finer grid); sampled along the edges it reads 1040, and the elbow's scratch 1344. Rates use a step of at least 0.02 cm.
- `flipped` is the triangle's area in mm2 times how far it points against the field (the plain count of 17 on `main` says nothing: 8 of them are under 1 mm2).
- `edge` ignores triangles under 2 mm2.
- A *spot* is the places over the low limit inside one 2 cm cell (connected places merged the whole old face into one spot).
- Regions: the fingers (from half the hand's length beyond the wrist) and the toes (the front of the foot) are regions of their own, so the rounded tips and clefts, which are allowed as sharp places, do not hide a fault in the back of the hand or the sole (6s24's faults were in both).

**Limits** (`LIMITS`; low / high): facet 14 / 25 degrees, crease 250 / 400 degrees per cm, edge 80 / 95 degrees, flipped 1.5 / 3 mm2, layer 0.15 / 0.3 cm. Chosen so that the old faults are over the high limit and what the fixes left (and `main`'s real shape) is under it: crease after 6s10 302, elbow after 6s18 under 250, chin after 6s23 under 250; facets after the fixes 16 to 40 against 49 to 120 before.

**Noise** (two bakes of nearly the same skin: the marching cubes grid moved by 0.005 cm, 38,752 and 38,810 triangles against 39,126): crease, facet and layer hold still (no new high spot, region counts within a few: foot, ankle, calf, knee facets 0 to 15; calf_L 11 to 20 the most). The mesh's slivers do not: new `edge` spots of 160 to 178 degrees (2 to 9 each time) and new `flipped` triangles of 3 to 99 mm2 (3 to 9 each time) appear at other places in every bake, even with the 2 mm2 filter (filter at 0.5, 2 and 5 mm2: 12 to 25 new high edge spots in each of the two bakes, all at places not in the baseline). So the test (`RULES`) fails one by one only on new high `crease`, `facet` (four triangles or more) and `layer` spots outside the allow-list and not within 2.5 cm of a known one; every measure also fails on a region whose count over its low limit grows by more than a margin (facet: 50 %, at least 12; crease and layer: 30 %, at least 4 and 3; edge: 60 %, at least 10; flipped: 100 %, at least 4). Both noisy bakes pass with no problem at all; a seam of 0.5 cm across the chest and the arms (a temporary change to the field, not committed) fails with 792 spots, the first named `upperArm_R: a new crease spot of 1477 deg/cm (high limit 400) at (4.07, 117.96, -24.17) cm ... view elbowback`.

**Part 2 (the scan on the skin before and after each fix; the box is where the fault was; rank is among the region's spots outside the allow-list, by value over the high limit, at most 3 high limits counted per spot; for 6s23 the eye opening is not allowed, 6s26 had not cut it yet):**

| fix | fault | before the fix | after the fix |
|---|---|---|---|
| 6s10 `33ee067` | seam at the shoulder line (the back of the shoulder, y 140, x 4.3) | crease 617 deg/cm (high), rank 18 of 111; facet 49 (high), rank 5 | crease 302 (low), rank 50 of 73; facet 40, rank 5 (a remnant: halved, still there, in Known faults) |
| 6s15 `d6df996` | band across the hips (the leg's flat top, y 93.02) | edge 100.6 deg (high), rank 1 of 7 in the box | edge: none over the low limit |
| 6s18 `6191cb0` | scratch on the back of the elbow | crease 1344 (high), rank 2 of 40; facet 68, rank 3 | crease: none over the low limit; facet 16 (low), rank 21 of 28 |
| 6s23 `a541a86` | crease across the chin | crease 1040 (high), rank 3 of 93 | crease: none over the low limit |
| 6s23 `a541a86` | torn eyes | facet 64 (high), rank 4; crease 506 (high) | facet 31 (high), rank 5 (the opening's edge); crease 373 (low) |
| 6s24 `968b6d2` | facets on the back of the hand | facets over 14 degrees: 24 (right), 32 (left); worst spot 22.5, rank 2 of 27 | 12 and 18; worst spot 24 (the peak did not fall: the count did) |
| 6s24 `968b6d2` | facets on the tops of the toes | facets over 14 degrees: 312 and 316 (toes, right and left); worst 120 | 151 and 143; the worst is still 120 (the big toe's nail edge) |

Would the test have caught them? Taking the scan after the fix as the baseline and the scan before it as the new skin: 6s10 19 problems, 6s18 8, 6s23 18, 6s24 3 (both toes and the left hand's back), **6s15 none**. The hips band is a ledge of 0.4 to 0.8 cm out over 3 cm: the normal turns 10 to 20 degrees per cm across it (the body's own curves turn 20 to 40), so only the mesh's own fold along the ledge shows (one dihedral line of 100 degrees at y 93.02, rank 1 in its box), and an `edge` spot cannot be told from a sliver by the test (see Noise). It stays in the report as found by the scan, not gated. A measure for such ledges (the surface's height step against a smooth fit of its surroundings) would be a step of its own.

**Real features on the allow-list (10):** eye opening, nostril, lip line (crease, edge, layer only), ear, finger and thumb tips and clefts and toe tips and clefts (crease, edge, layer only: facets and inverted triangles stay counted there), gluteal cleft, roof of the gap between the thighs, navel, suprasternal notch.
