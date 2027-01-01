# Steps mv-3a and mv-3b: the beat

Written by the coordinator, 31 December 2026, for after mv-2 ([mv-2](mv-2-opened-heart.md), [mv-2b](mv-2b-real-surfaces.md)). Read [PLAN-mitral-valve.md](PLAN-mitral-valve.md) first (frame, sources, realism). Two steps, one agent each, in this order; the level stays detached.

## Goal
The opened heart beats. The leaflets open and close, the cords stay taut, the muscles shorten and come closer together, the wall thickens and draws in, and the ring comes down toward the tip and goes back, all at the times and by the amounts measured in healthy people. Slowed down on screen, and the text says by how much.

## Numbers checked (31 December 2026; healthy adults, men where given)

| What | Value | Source |
|---|---|---|
| One beat at rest | 952 ms (63 ± 10 beats a minute, all ages) | Alhakak 2023, 10.1007/s00392-023-02269-2 (Crossref: 114:430-442), table 1, read as PMC11946970 |
| Valve shut to aortic valve open / ejection / aortic valve shut to mitral open, men | 38 ± 10 / 286 ± 23 / 100 ± 19 ms | the same, table 2 |
| So filling, the mitral valve open | about 528 ms: what is left of the beat | worked out |
| Fall of the first filling wave (deceleration time) | 189 ± 41 ms; first wave 1.4 times the second (1.1 to 1.8) | the same, table 1 |
| Papillary muscle length, filled / emptied, front / back muscle, men | 21.7 to 34.7 / 15.9 to 26.5 and 23.8 to 32.0 / 17.8 to 24.4 mm (ranges of 130 men) | Zhang 2026, 10.3390/jcm15093496 (Crossref: J Clin Med 15:3496), table 4, read as PMC13163397 |
| The muscles' shortening, men | 14.1 to 38.7 % and 21.0 to 27.6 % (middle about 26 and 24 %) | the same |
| Distance between the two muscles, filled / emptied, men | 18.5 to 25.1 / 6.5 to 14.7 mm | the same |
| Muscle tip to ring, early / late in the contraction, men | 16.6 to 29.6 / 15.4 to 30.2 and 17.5 to 30.9 / 16.4 to 31.0 mm: **it hardly changes** | the same |
| Ring's travel toward the tip | 14.5 ± 1.6 mm (16 controls); 15 to 18 mm in mv-2's source | Leng 2018, 10.1038/s41598-017-18354-2 (Crossref: Sci Rep 8:81), table 2, read as PMC5758818 |
| Ring, front to back, filled / emptied | 25.0 ± 2.5 / 32.1 ± 2.5 mm; side to side 34.6 / 35.5 mm; surface 8.7 / 10.8 cm² | the same, table 3 |
| Ring while the ventricle contracts | nearly constant: front to back 32.3 mm at 10 % of it, 33.7 at its end; area 9.69 to 9.93 cm² | Henry 2022 (748 people) |
| Cords while the ventricle contracts | up to 1.16 and 1.23 times as long as at its start | 10.4330/wjc.v16.i5.274, 11 people aged 67 to 85, read as PMC11135327: old hearts, long threads measured on CT. Not used for the size of the stretch; it only says that they do not go slack |

**How the two sources of the ring fit:** Henry's first frame is the one after the valve has shut, Leng's is the filled heart just before it. The ring is smallest as the valve shuts and has most of its size back at once. So: Henry's size in the contraction (our ring as built), and Leng's ratio (area 0.81, front to back 0.78) at the end of filling.

**Not found yet:** the first filling wave's rise time, the pause in the middle of filling, when the second wave starts, and how far the leaflets drift together between the waves. Search once (Doppler and M-mode papers); what is not found is called our estimate in the text. Left ventricle's inner width and wall when emptied: Kawel-Boehm 2020 (PMC7734766), already in `sources.json`; read them there.

## mv-3a: the heart moves

### What to build
1. **One clock**, `kit/heart/beat.js`, pure: time in the beat -> `open` of the leaflets, the ring's travel and size, the muscles' shortening and distance, the wall's drawing in. Smooth and periodic, no jump at the seam. The numbers above are its knots.
2. **The wall, the meshwork, the feet, the muscles, the atrium's floor and the curtain** move by ONE smooth warp of space computed in the vertex shader from the position alone: the tip nearly still, the ring coming down, the chamber narrowing, the wall thickening as its volume stays the same. Normals follow the warp. No data for each vertex.
3. **The leaflets and cords**: the mesh stays the one baked at `open` 0.35 and is moved. Each vertex carries its place on the leaflet (`u`, `v`) or its place along its cord (and which end it belongs to) in a few bytes; the displacement comes from a small baked table over (`u`, `v`, pose) made with `leafletPoint(u, v, open)`, about eight poses. A cord's lower end follows its muscle's head through the same warp, so its length changes by less than 5 %.
4. **When shut, the leaflets meet**: the rough zones lie against each other over several millimetres, the meeting line about 10 mm under the ring, no hole and no crossing.
5. **The camera's distance** (`keepOff.js`) holds for every moment: it is worked out over the whole beat, not for one pose. The way in through the cut must stay open.
6. "Pause motion" stops it. With reduced motion set in the browser it stands at 0.35, as now. Before a visitor has done anything it beats, about six times slower than life.

### Build this first and look
The leaflets and cords alone at eight moments, from the side of the cut and from above, before the wall moves. If moving the baked mesh tears or creases the cords' ends at the leaflet, stop, say so in this plan, and do the wall and the ring first.

### In two parts, a fresh agent for each (coordinator, 1 January 2027)
- **Part 1 (first agent, then report):** the clock (1) with all its knots; the warp of space (2) as a pure, tested function, used so far only to move the cords' lower ends and the ring's edge of the leaflets; the leaflets and cords in motion (3, 4); "Pause motion" and reduced motion (6). Shoot the leaflets and cords alone at eight moments, from the side of the cut and from above, and close at the shut valve and the widest opening. The rest of the heart may stand still in this part: it is not merged on its own.
- **Part 2 (second agent, same worktree, after the coordinator has looked):** the warp in the shaders of the wall, meshwork, muscles, atrium floor and curtain (2), the camera's distance (5), the whole acceptance.

### Room
Now 314,866 triangles, 15 draw calls. Triangles and calls do not rise. The package may grow by 0.25 MB. The phone limits stay (`scripts/level-limits.json`).

### Tests
Each number above at its moment; the whole beat periodic and smooth; at 24 moments: no leaflet through the other, through a cord, a muscle or the wall; cord lengths within 5 %; the shut valve has no hole seen from above; muscle tip to ring constant within 2 mm; the wall's volume constant within 5 %. The still pose at 0.35 gives today's picture. All tests of mv-1 and mv-2.

### Acceptance
Sixteen frames of one beat in a grid from three sides (default, above, into the chamber), and close ones at the shut valve and at the widest opening. The level's phone limits, labels at 1100x820, related tests, eslint, a second bake "up to date".

## mv-3b: the tour, labels and cards
Four steps: filling (first wave, pause, second wave), shutting, the contraction with the cords holding, opening again. In each the motion runs through its part of the beat only. Labels: leaflets, cords, muscles, ring, meshwork, curtain. A card for each part. Pressures are named in words unless a source for the numbers is read.

## Files they may touch
`kit/heart/`, `levels/mitralValve/`, `levels/levels.json`, `scripts/level-limits.json` and `levels/packages.test.js` (its lines), `src/knowledge/` for this level and `sources.json`, `public/data/`, `pins/`, `places/layout.js` (its line), one paragraph of `SPEC.md`, the plans here.

## Rules
The brief rules. If the motion does not look like a real valve it stays on its branch.

## Next round (mv-3a part 1; first worker stopped at its context limit, 1 January 2027)

### Decided by the coordinator (1 January 2027)
- **Cords and muscles:** the cords keep their length (5 %), for real ones hardly stretch. The heads move toward the ring and toward each other as measured below; the muscle bases travel 0.38 to 0.40 of the ring's travel, so the muscles shorten by about 22 %. That is inside Zhang's range for both muscles (14.1 to 38.7 and 21.0 to 27.6 %); the middle values 26 and 24 are not a target. Set `SHORTENING` in `beat.js` to what the warp gives, and say so there.
- **First frame:** no jump. Over the first 1.5 s of the screen's clock, blend from `STILL` to the beat (smoothstep).
- **Order for the second worker:** warp as a pure function with its tests; then leaflets and cords in the browser; then the eight moments in pictures, and look; then pause and reduced motion. The literature search comes last, and only if there is room. Read only this plan, `kit/heart/beat.js`, `kit/heart/mitralValve*`/`mitralCord*` and `levels/mitralValve/{bake,runtime}.js` by section; the probes named below answer the rest. Commit after each of the four.

### Done
- The clock (1): `kit/heart/beat.js`, tested in `levels/mitralValve/beat.test.js` (7 tests pass, eslint clean). `beat(ms)` gives `open`, `travel` (mm), `ap` and `side` (ring scale against the built ring), `squeeze` (0 filled .. 1 emptied), `shortening`, `gap`; `STILL` is the baked pose; `beatTime(clock)` is six times slower and starts at 760 ms (mid-filling pause). ms 0 = the valve shuts; it opens at 424.

### Not done
Everything else of part 1: the warp (2), the leaflets and cords in motion (3, 4), pause and reduced motion (6), shots, level text. The level, its package and its picture are unchanged. The search for the first wave's rise, the pause, the second wave and the drift between the waves was **not** made; `beat.js` calls them our estimate. Make it once and add what is read to `sources.json`.

### Measured here, read before building (probes in `.claude/worktrees/checks/mv-3a/probe1..4.mjs`, same machine only)
- **The cords are the hard part.** The mesh is drawn at 0.35 with bow, and for many cords the drawn path (root to insertion) is shorter than the straight line to the shut leaflet. With the head fixed to the ring: closed chord / drawn path up to 1.30 (posterior P1 and P3), about 1.20 on the A2 cords. "Length within 5 %" then fails.
- It is met (worst 1.05, closed) if in systole each head moves, **relative to the ring**, about al `(-1, +3.5, -3)` mm and pm `(0, +3.5, +3)` mm (x, y, z): up toward the ring and toward the other muscle. Muscle tip to ring then changes by 1.9 mm (inside the 2 mm). Moves of about al `(-2, +6, -7)` give 0.96.
- The two asks then pull against each other: with a straight-line wall strain the muscle base (y = -52) travels 6.7 mm of the ring's 14.5, so a head rising 3.5 mm relative to the ring travels 11 and the muscle shortens only about 14 % (Zhang's low end, not the middle 26 / 24). A base that travels less (about 0.38 to 0.40 of the ring's travel at y = -52, the strain more toward the ring) gets about 22 %. Which gives way is for the coordinator; do not stretch cords past 5 %.
- Open poses: the chord is much shorter than the path (basal cords down to 0.5 of it at open 1, commissural 0.8), so the cords must bow: sine bow of height about `sqrt(4 d (L - d)) / pi` (d chord, L path). Check bowed basal cords against the wall and the leaflets.
- `muscleHeads(which, open)` drops the heads 8 mm x open, so the baked heads are 2.8 mm under the "closed" ones; `open` 1 was never checked against muscles that move with the ring.

### Suggested way (not built, not tested)
- Warp: `p' = p + D(p)`, one function, plain arithmetic and smoothsteps so that it ports to GLSL. Longitudinal: travel times a share that is 0 at the tip (y = -97), 1 at and above the ring, and faster inside the chamber above the muscle bases. Radial: the chamber's inward move (0 on the long axis, about 5 mm at r = 12, 9 mm at r = 26.5, then `r'^2 = a'^2 + (r^2 - a^2) / stretch` in the wall, which keeps its volume). Near each muscle's axis, blend to the axis point's own move (so the muscle is carried, not squashed) plus a little thickening.
- Leaflets: a table of `leafletPoint(u, v, open) - leafletPoint(u, v, 0.35)` at about eight `open` values, plus the ring's own move weighted by `(1 - v)^2`, so the meeting line stays when the ring narrows. At ms 0 the ring is 25 mm front to back: test the shut valve for crossing there and at 38 ms onward.
- Cords: per vertex, insertion `(u, v)` and share `s` of the path from root to insertion (trunk: the tree's mean insertion, going over to the branch's own after the fork); move = mix(root's warp, leaflet table, `s`) + bow. `mitralCordMesh.treeMesh` already has each vertex's nearest limb and arc length (`paint`), so carry these out from there.
- Runtime: return `ambient(clock)` from `build()` in `levels/mitralValve/runtime.js` (the engine then shows "Pause motion", `engine/tour.js`). At `clock === 0` (reduced motion, `?still`, the label rig) draw `STILL`, which is the baked arrays untouched; else `beat(beatTime(clock))`. The runtime must not import `kit/heart/` except what the bundle check allows (it imports no generator today): `beat.js` is pure, but check that check before importing it there, or put the needed curves in the package's `extra`.

## Next round 2 (mv-3a part 1; second worker stopped at its context limit, 1 January 2027)

### Decided by the coordinator for the third worker (1 January 2027)
- **Accepted:** the bases' travel of 0.5, the shortening of 28 and 27 %, the leaflets' two small holds. Check that muscle tip to ring is also inside Zhang's absolute ranges (16.6 to 29.6 and 17.5 to 30.9 mm), not only steady.
- **Look first.** Before any repair, shoot the eight moments as they are (leaflets and cords alone, from the cut's side and from above) and look: half an hour of pictures decides what matters. The commissures' overlap counts only where it shows.
- **The cords' shape is solved in the bake, not in the browser.** The bow solver in `motion.js` is what jitters, and it cannot keep clear of the leaflets. Instead `motionData.js` relaxes each strand as a chain (fixed root and end, its own segment lengths, a little stiffness toward its drawn shape, pushed out of the leaflets and the wall) at about 16 to 20 moments of the beat, each moment started from the one before and run twice round the beat so that the seam closes, and stores the strands' points as 16-bit numbers. `motion.js` only interpolates them in time (periodic cubic) and carries the vertices along. Shared trunks are solved once, and their branches start on them. Few samples for each strand (8 to 10). The package may grow by 0.35 MB in all for this.
- **No solver and no branching in the runtime maths**, so that part 2 can move all of it to the vertex shader (the tables as textures, looked up with the `uv` already there). 6 to 20 ms of script a frame is too much for a phone; do not tune the script version, and do not port it in this round.
- **Order:** pictures; repairs 1, 6 and 7 (small); the cords' table with repairs 2, 3 and 5; repair 4's test; the eight moments again. Then stop and report with the pictures. The literature search and part 2 go to the next worker.

### Done (committed on `cd-mv-3a`)
- `kit/heart/warp.js` (`warp(p, state)`, plain arithmetic), `levels/mitralValve/motion.js` (runtime maths: leaflets by a table, cords by strands with bows), `levels/mitralValve/motionData.js` (bake side: table of 8 openings x 72 x 17, strands, nodes, `uv` = leaflet (u, v) and cord (strand, length along)), `bake.js` and `runtime.js` wired: `ambient(clock)` (so "Pause motion" shows), clock 0 = baked arrays, blend from `STILL` over 1.5 s (`stateAt`), `aRest` so the grain moves with the surface, no frustum culling for the three moving meshes. Place text says what moves. The level bakes: data.bin 1,504,861 -> 1,658,255 bytes (+153 KB of the 0.25 MB). `apply()` takes 6 to 20 ms in Node (about 89,000 vertices).
- Changed from the first plan: the muscles' heads stand toward the ring the WHOLE beat (`state.heads = 1`; head move al (-1.5, 5.5, -2.2), pm (-0.5, 5.5, 3)), so tip to ring varies under 2 mm and the cords fit the shut valve. The travel share at the muscle bases is 0.5, not 0.39 (with 0.39 the shortening, measured from the filled heart, was over 30 %); it gives 28 and 27 %. `motionData.leafPoint` holds the posterior base a little down when shut (BASE_HOLD 0.4) and opens the posteromedial side a little less (SIDE_HOLD 0.3), so that every cord stays within 5 % (test passes: 1.000 to 1.03 over 24 moments).

### Still wrong (`levels/mitralValve/motion.test.js`: 8 pass, 6 fail; not yet looked at in a browser at all)
1. **Warp jumps 2.5 mm at y = -97** (test "smooth"): `travelShare` has slope 0 below the tip and `M[0] = 0.008` just above, so `stretch` jumps. Set `M[0] = 0` (still monotone) or ease `stretch` to 1 there.
2. **Cords jitter about 2 mm from one ms to the next** (test "periodic and smooth"; leaflets move only 0.05 mm): strands about 100 to 104 (basal) among others. Cause (reasoned, not proved): `solve()` in `motion.js` assumes a strand's length rises with the bow, but where `dir` runs against the drawn curve the length first falls, so A jumps between 0 and a large value. Fix: make the length monotone in one parameter (for example, new line = chord + k x drawn offset from the chord + A sin along `dir`, A applied only when k = 1; or take `dir` from each strand's own drawn offset).
3. **Cords through leaflets** (centre lines, excluding the last 4 mm): 8 stretches in the still picture, 2 to 5 at most moments, but 45 to 49 at moments 12 to 15 (476 to 595 ms, widest open), 17 at 16 to 21, 47 at 22 (second wave). The bow direction (down and toward the long axis) likely goes into the open leaflet; fix with 2, then look.
4. **Leaflet through leaflet:** 731 edge crossings at worst against 222 in the still picture; the test counts the commissures, where the two meshes already overlap. Leave out vertices with `commissureDistance(u) < 0.06` and compare again.
5. **Leaflet through wall or muscle:** 6 to 10 edges at moments 12, 15, 16, 22 (wide open); at all other moments none.
6. **Shut valve from above:** 3 rays of about 1500 pass through at ms 0 (ring 25 mm front to back). Find where (probably a commissure).
7. **Test's own slip:** "ring travel" compares the ring's mean y (-16) with -14.5; the baked ring's mean y is about -1.5, so compare against it.

### Then (as the coordinator's order says)
Eight moments in pictures (leaflets and cords alone, from the side of the cut and from above, close at shut and widest) and look; check pause and reduced motion in the browser; `npm run -s test:quiet -- related` on the files changed (also `mitralValve.test.js`, `heart.test.js`, `packages.test.js`: not run this round); the literature search last. Shots: `window.__explorer.setClock(t)` sets the screen clock; for beat time `ms` use `t = (((ms - 760) % 952 + 952) % 952) * 6 / 1000 + 5.712` (past the 1.5 s blend). Hide the other meshes by name in the page.
Probes (same machine only): `.claude/worktrees/checks/mv-3a/run.sh <file>` runs `m1.mjs` (ratios), `m2.mjs` (head moves search), `m3.mjs` (24 moments, worst cords), `m4.mjs` (jumps).
For part 2: hover/pick trees and `keepOff.js` still use the baked positions.


## Next round 3 (mv-3a part 1; third worker stopped at its context limit, 1 January 2027)

### Decided by the coordinator for the fourth worker (1 January 2027, after looking at both grids)
- **Shut, it is right:** one curved line, taut cords. Leave it alone.
- **Widest, it opens far too much:** the hole between the free edges is as large as the whole ring (`final-above-504`), a cylinder that hangs over the muscles. In people the ring is 9 to 11 cm2 and the opening between the edges about half of that. **The widest opening is 5 to 5.5 cm2**, measured as the area inside the free edges seen along the flow. Why: the usual textbook range is 4 to 6 cm2 (no paper read, so do not cite it), and it fits what we have: about two thirds of a stroke volume near 95 ml must pass in the first wave's 269 ms at a mean speed near 40 cm/s, which needs about 5.5 cm2. Call it our estimate in `beat.js`.
- So: measure that area against `open` (a minute's script), set the first wave's peak to the `open` that gives it (it looks like 0.6 to 0.7), the second wave's to that divided by 1.4, and keep the pause at 0.35 or a little less. This should also end the cords' crossings (1), the leaflet in the wall (3) and most of the crumpling (4), as the edge then stays above the muscle heads. Table and knots need not go beyond the widest `open` used.
- **Slack cords** hang in one soft bow each, never in kinks or loops: more stiffness against bending, mostly for the thick and the basal ones. If a little slack is left over, a cord may be up to 6 % shorter there; nobody sees that, a kink everybody does. So the length test is: at most 1.05 always, at least 0.94.
- **Order:** the opening; the cords; tests; the grids again (the same views); pause and reduced motion in the browser; `test:quiet -- related`; then stop and report. Do not start part 2.

### Done (committed and pushed on `cd-mv-3a`)
- Warp: no jump at the tip. Tests fixed: ring travel against the baked ring; tip to ring inside Zhang's absolute ranges (al 20.0 to 20.2, pm 19.4 to 19.9 mm; shortening 28 and 27 %).
- Shut valve: no hole from above at any shut moment (`PRESS` 0.18 mm in `motionData.leafPoint`); the ring's change of size now fades out by v = 0.55 (`RING_REACH` in `motion.js`). The leaflet test draws the front leaflet back 0.6 mm and finds no crossing at any moment (commissures left out): they only press into each other where they meet.
- Cords: `levels/mitralValve/cordSolve.js` (bake) relaxes each tree as chains (158 segments, 720 points) at 24 moments (`KNOTS`, closer where fast), twice round. `motion.js` only interpolates in time (`timeWeights`: four moments, four weights) and carries the vertices; no solver or bow left in the browser (the turn of each vertex is still one small formula). Package arrays `leafTable`, `cordRest`, `cordTable` (grid -6); `cordPath` is gone. data.bin 1,504,861 -> 1,692,547 bytes (+188 KB of 0.35 MB); the size limit is now 1,860 KB (`packages.test.js`, `mitralValve.test.js`).

### Still wrong
1. **Cords through the open leaflets** at 476 to 595 ms: 5, 29, 17, 2, 5 stretches (the still picture has 7, the limit is still + 2), 0 to 3 at every other moment. Worst at 516 ms: mid-cord (4 to 10 mm short of the insertion) of the anterior leaflet's cords near its free edge. At full opening the anterior margin (y about -30.5) hangs below the muscle heads (y about -29, x 3), so these cords must pass under the edge (head to edge to insertion is about 23 mm, which is their length, so it is only just possible). Ideas not tried: a push that knows the cord goes round the edge (route those chains under it in the starting shape), or open the anterior leaflet a little less at its widest. Where the crossings show in the pictures: not established.
2. **Cord length** 0.917 at 476 ms (4 strands), 0.87 at 833 ms (4 strands); limit 0.95. Probably the cubic between two differently buckled shapes (more knots near 470 and 835 ms) or the folds limit (`BEND`).
3. **Leaflet through wall or muscle:** 6 to 10 edges at 4 of 24 moments (widest). Not touched (the old item 5).
4. **Looks:** in diastole the slack cords lie crumpled along the outer face of the open leaflets, and the basal cords behind kink; shut, they look taut and right. Judge from `grid-final-*.png`.
5. Not done: pause and reduced motion checked in the browser; `test:quiet -- related`; the literature search; part 2 (shaders, `keepOff.js`, pick trees).

### How to look and measure (same machine only)
`.claude/worktrees/checks/mv-3a/`: `shoot.mjs <outDir> <prefix> all` (port 5233; takes under a minute; uses the DEV hook `window.__mitral`), `grid.sh <prefix>`, `run.sh c8.mjs` (ratios and crossings at 24 moments, 40 s), `run.sh c10.mjs` (which strands cross, and where). Pictures: `checks/shots/mv-3a/` (`r3before-*` = round 2's state, `final-*` = now). Bake: `npm run heavy -- npm run -s bake:levels -- mitralValve`.

## Next round 4 (mv-3a: part 1 is done; the coordinator looks, then part 2)

### Decided by the coordinator (1 January 2027, after looking at `grid-r4d-*`)
**Part 1 is accepted**, with all of round 4's choices (the opening measured as the viewer sees it is the right one). No more work on the cords' shape. Part 2 is two steps, a fresh agent for each:

- **Part 2a: the whole heart moves.**
  1. `warp()` written once more in GLSL and put into the vertex stage of the wall, meshwork, feet, muscles, atrium floor and curtain (`onBeforeCompile` of their materials; also the depth material if they cast shadows). The beat's state goes in as a few uniforms. Normals follow the warp: from the warp of two close points along the surface, or its derivative. Surface patterns keep their place on the tissue (they read the baked position, as `aRest` does for the leaflets).
  2. A test that the GLSL and the JavaScript give the same point within 0.01 mm: a small translator in the test, or both written from one text. Say which.
  3. At the joins nothing opens by more than 0.1 mm at any of 24 moments: leaflets to ring, cords to muscle heads, basal cords to the wall, curtain to the front leaflet, atrium floor to the ring. The cut face stays a closed clean face.
  4. `keepOff.js` and the hover and pick trees hold for the whole beat: take the nearest distance over the beat, or a fixed margin that covers it; the way in through the cut stays open.
  5. At `clock` 0, and with reduced motion, the picture is today's, pixel for pixel.
  6. Look at sixteen moments from three sides (default, above, into the chamber), the whole heart drawn. Does it look like a heart that beats: the wall thickens inward, the base comes down, the tip stands still? If the amounts are right but it looks wrong, say what.
  Watch for the blank picture at 504 ms. Stop and report there.
- **Part 2b: fast enough for a phone, and the acceptance** (the next agent): the leaflets' and cords' maths moved from script to the vertex shader (tables as textures), since 6 to 20 ms of script a frame in Node is several times that on a phone; the phone limits and the time of a frame measured while it beats; labels at 1100x820; the one literature search; the level's words and `SPEC.md`; everything else under "Acceptance". Merged after this.

### Done in round 4 (committed and pushed on `cd-mv-3a`)
- **The widest opening** is `WIDEST` = 0.82 (`beat.js`), the second wave's 0.82 / 1.4, the pause 0.35. Seen along the flow (rays through the meshes, what a viewer sees) the hole is 5.2 cm2 at the first peak; a new test holds it between 5 and 5.5. The same edge measured on the leaflets' middle surface is about 6.4 cm2 (the leaflets' thickness closes the rest). The table of openings ends at `WIDEST`.
- Half open, the posterior leaflet's edge now goes round the two muscles' tips (2 mm up and out, `TIPS`, `ROUND` in `motionData.js`): no leaflet goes into the wall or a muscle at any of 24 moments.
- **Slack cords** (`cordSolve.js`): each moment starts from the drawn shape, a slack strand takes up its slack in one bow (away from its leaflet, a little toward the tip; not basal ones outward), may stand 3.5 % short (`SHORT`), and folds no more sharply than drawn (`BEND` 1). Lengths at 24 moments: 0.946 to 1.015. Cord stretches through a leaflet: at most 6 (the still picture has 7). A new test keeps the mean turning along a strand under 1.4 times the still cords'. The solve takes 3.5 s in the bake; data.bin 1,687,330 bytes.
- Pause motion, resume, and reduced motion checked in the browser: as the plan says.

### Still not as good as it could be (for the coordinator to judge from the pictures)
- Even shut, many strands have 5 to 30 % slack (the heads stand 5.5 mm toward the ring the whole beat). The main cords look taut; a few small bows show near the anterolateral muscle's head. Wide open, many short bows hang under the curtain.
- The mitral level's words were not touched (they say what moves). Not done: the literature search (the first wave's rise, the pause, the second wave, the drift between the waves: `beat.js` calls them our estimate).

### For part 2
Warp in the shaders of wall, meshwork, muscles, atrium floor and curtain; `keepOff.js` and the hover/pick trees still use the baked positions. `motion.js` is plain arithmetic (tables `leafTable`, `cordRest`, `cordTable`). Pictures (same machine only): `checks/shots/mv-3a/grid-r4d-eight.png`, `grid-r4d-close.png`; make more with `checks/mv-3a/shoot.mjs <outDir> <prefix> all` and `grid2.sh <prefix>`; `checks/mv-3a/cache.mjs` once, then `fast.mjs all` gives the cords' figures in seconds, `open.mjs` the opening and the wall crossings.

## Next round 5 (mv-3a part 2a is built; the coordinator looks, then part 2b)

### Decided by the coordinator (1 January 2027, after looking at `grid-w-def` and `grid-w-into`)
**Part 2a is accepted:** it looks like a heart that beats (the base comes down, the tip stands still, the wall thickens inward, the muscles shorten and draw together), and so are its changes to the warp, the joins and the camera rule. Helper scripts and three grids are in `reports/mv-3a/` on this branch. Part 2b, in this order:

1. **The outline while it contracts** (frames 238 to 417: a shoulder under the base on both sides, a step at mid height on the right). Cause, measured with `ledge.mjs` at 324 ms: the chamber's narrowing goes from nothing at y -6 to its full 9 mm at y -20 (`f` in `wallMove`), so the outer skin moves in by 0, 1.0, 3.2, 4.0 mm at y -5, -10, -15, -20, comes back to 2.7 at -35 and goes to 3.0 again at -50. Make the outer skin's move one smooth curve along the height: 0 at the ring, at most about 3 mm round the middle, 0 at the tip, no second bump (the outside of a real ventricle hardly moves in). Let the narrowing begin at the ring and reach its full size by about y -40, and work out the chamber's side from the wall's volume. Test: the outer move has one extreme between ring and tip, and changes by at most 0.15 mm for each mm of height. Look at the squeezed spot near (23, -27, -9) again after that.
2. The leaflets' and cords' maths into the vertex shader (as in "Next round 4", part 2b), the glued vertices with `beatWarp`.
3. Phone limits and the time of a frame while it beats; labels at 1100x820 (their anchors may stay at the baked places if the label still points at its part at every moment: check four moments).
4. In the page while it beats: hover and tap, "Pause motion", flying into the chamber.
5. The one literature search; the level's words; `SPEC.md`; the rest of "Acceptance".

If 1 and 2 fill a worker, 3 to 5 go to another.

### Done (on `cd-mv-3a`)
- `warp()` is written a second time in GLSL (`WARP_GLSL`, `WARP_NORMAL_GLSL` in `kit/heart/warp.js`, constants shared); `runtime.js` puts it into the vertex shaders of wall, meshwork, feet, muscles, cut face, ring, atrium, curtain, aorta. `warp.test.js` runs the GLSL as JavaScript (a few substitutions): same point within 0.01 mm at 24 moments, identity in the still state. Normals from the warp of two points 0.1 mm off. Not read back from a GPU.
- The warp changed: a muscle's move now goes over into the wall's across 4 to 24 mm from its axis (was 6 to 13, which folded the tissue over itself at end of contraction), and not into the outer wall (`BLEND`). Least volume factor on the meshes is now above 0.03 (test); the wall is squeezed to 0.06 of its volume in one spot near (23, -27, -9) and near the apex (as it was without the muscles).
- Joins: the leaflets' hinge and the cords' first 2.5 to 5.5 mm go with the warp (`glue` in `motion.js`): at most 0.02 mm at 24 moments.
- `keepOff.js`: the parts as baked keep their old reach; where the beat takes anything, 4 mm (`BEAT_KEEP`). The old reach over the whole beat closed the chamber. So inside the chamber the camera can be nearer to a contracted wall than to a still one.
- `pick.js`: hover and pick on the warped meshes (the ray is taken back into the baked heart in 4 mm pieces): median 0.14 mm, worst 1.1 mm at end of contraction.
- The still picture equals the one before this step in all pixels (default, above, into the chamber). No blank picture at 504 ms.

### Still wrong or not checked
- Default view, frames 238 to 417: the outer wall on the right has a ledge at mid height (the left side narrows smoothly). Cause not found: limiting the muscles' pull to inside the wall (`BLEND.wall`) made no visible change there.
- Seen from above the atrium's floor and ring come down and narrow little; the beat reads mostly from the side.
- Not tried in the browser during motion: hover and tap, "Pause motion" with the warp, flying inside the chamber. The load time of `keepOffBeating` (about 0.4 s in Node).
- Labels' anchors are still at the baked places (2b).

### For part 2b
- Script per frame now also warps the glued vertices (cords' roots, leaflets' hinges: several thousand `warp()` calls); in the shader they can use `beatWarp` directly. The muscle base moves (`wWall(base)`) could be uniforms.
- Pictures (same machine only): `checks/shots/mv-3a/grid-w-def.png`, `grid-w-above.png`, `grid-w-into.png`; make them with `checks/mv-3a/shoot2.mjs <outDir> <prefix> beat <ms,...>` or `still`. `joins.mjs`, `fold.mjs`, `way.mjs` there (they read `gen.bin`, made by `cache2.mjs`).


## Next round 6 (items 1 and 2 of "part 2b" are done; items 3 to 5 are next)

### Done (committed and pushed on `cd-mv-3a`)
- **The outline (item 1).** `warp.js` now sets the OUTER skin's move: one curve along the height (`OUTER` = wall 8.5, move 3.3 mm, ring 0, top at y -45, tip -97), and the chamber's side follows from the wall's volume (whole by about y -40, some 8 mm; inner width 53 -> about 36 mm). `CHAMBER.narrow` is gone. No shoulder and no step from the default view. A new test in `motion.test.js` holds the outer move (one top, under 0.15 mm a mm). The squeezed spot near (23, -27, -9) is gone: the least volume factor is now 0.11 (meshwork near (23, -42, -5) at 324 ms), was 0.06. One more knot in `cordSolve.js` (471 ms): without it a strand stood 6 % short between 462 and 480.
- **Leaflets and cords in the vertex shader (item 2).** `levels/mitralValve/moveShader.js` is `apply()` of `motion.js` written for the GPU; each frame `motion.frame()` fills one float texture (256 texels wide: leaflet nodes, strands, the cords' points as baked and now). `apply()` stays for the tests, the bake and `keepOff`. The hinges and roots use `beatWarp` in the shader. `aRest` is gone. Script time of a frame in Chrome: 12.7 ms -> 0.2 ms; with the CPU 4 times slower 64 ms -> 0.7 ms.
- **Pictures:** the still picture equals the one before item 2 in all pixels (default, above, into); the sixteen moments from three sides differ by at most 28 pixels, the leaflets-and-cords views by edge pixels only. Grids: `reports/mv-3a/grid-r6b-def.jpg`, `-above.jpg`, `-into.jpg`.
- **Ray tests:** the meshes are never rewritten now. While the heart moves, hover and tap on the leaflets and cords go by the leaflets' middle surface and the cords' centre lines (`ProxyMesh`, `leafletRays`, `cordRays` in `pick.js`; test in `motion.test.js`: median 0.2 to 0.6 mm; 82 to 92 % of rays aimed at their vertices hit, the rest are at the very rim or beside a thin cord). In the still state it is the plain test.

### Decided by the coordinator (1 January 2027, after looking at the three grids)
**Items 1 and 2 are accepted**: the outline is one smooth curve at every moment, and the beat looks like a heart's. Do not change the motion any more. The last worker of this step does items 3 to 5, in this order:
1. In the page while it beats (item 4), at 1440x900 and at the phone size: hover and tap on a leaflet, a cord, a muscle and the wall; "Pause motion" and on again; flying into the chamber and out; leaving the level and coming back; no console error. Fix what is wrong.
2. Labels (item 3) at 1100x820: a label points at its part at four moments (shut, end of contraction, widest, pause). If an anchor leaves its part, move the anchor to a place that stays on it, or let it follow the warp if that is a few lines.
3. Phone limits of `mitralValve` (`scripts/check-level-limits.mjs`) and the page on a phone (`scripts/check-phone.mjs`, this level only if it can).
4. **The literature search is made** (by the coordinator, 1 January 2027: Europe PMC and two web searches): no open paper gives the length of the pause or the rise of the first wave, so both stay "our estimate". One abstract (J Korean Soc Echocardiogr 8(1), not read in full, so do not cite it) has the front leaflet opening 16.8 mm in the first wave and 9.8 mm in the second in people with normal flow, 0.58 of it; ours opens 0.586 against 0.82 in `open`, which fits well enough. Do not search again.
5. The level's words: it beats, about six times slower than life; what was measured and what is our estimate, in plain words; no more "It is shown still, about a third open". The sources of the beat (Alhakak, Zhang, Leng) into `sources.json` and on the level's cards, if they are not there. `SPEC.md`'s paragraph.
6. Related tests, eslint, a second bake "up to date", sixteen moments once more only if something in the picture changed. Remove `reports/mv-3a/` in a last commit of its own.

### For the next worker (items 3 to 5)
- Item 3: the time of a frame while it beats: script is measured (above; `reports/mv-3a/tools/time.mjs`); the GPU side (up to 16 texture reads a vertex, one texture upload of about 100 KB a frame) has not been measured on a phone or a real GPU, only headless. Triangles and draw calls are unchanged. Labels' anchors are still at the baked places.
- Item 4: hover and tap in the page while it beats (only tested in Node), "Pause motion", flying into the chamber. The DEV hook `window.__mitral` now also has `ambient` and `motion`.
- Helper scripts: `shoot.mjs` and `shoot2.mjs` both write `<prefix>-above-<ms>.png`: give them different prefixes.
- The `gen.bin` of `cache2.mjs` lands in `frontend/` (run.sh changes there): remove it after.

## Next round 7 (points 1 to 6 of "Next round 6" are done but one: the phone's open time is over its limit)

### Decided by the coordinator (1 January 2027)
Points 1 to 6 are accepted. The opening time, in this order:
1. Measure `check-level-limits --only=mitralValve` on `main` (server on 5231) and on this branch with plain `keepOff` for the parts as baked (a switch for the test only). That shows what the beat costs at opening and where.
2. **Bake the swept places.** `keepOffBeating`'s work (thin, warp, `motion.apply` at six moments) moves into `bake.js`; the package gets the list of swept voxels (or a bit for each voxel), a few tens of KB at most, and the runtime only marks them. The distance function must give the same values as now (test: a few thousand points, equal). With the room this gives, the bake can take all 24 moments instead of six, if the way into the chamber stays open.
3. If it is still over 4.00 s, look for the next largest piece (profile the opening: `createMotion`, the glued vertices, the first float texture, shader compile: one warm-up as `standIns()` does for "Inside a neuron", perf-17) and take it. Do not raise the limit.
4. The still and the beating picture must not change (a few moments compared). Related tests, eslint, a second bake "up to date", the limits once more. Then remove `reports/mv-3a/` in a commit of its own.

### Done (on `cd-mv-3a`, pushed)
- **In the page while it beats** (1440x900 and 412x915): a hover and a tap name the part drawn there (a grid against a picture with each kind of part in its own colour, at five moments: only single points at a thin cord's edge differ); "Pause motion", "Resume motion" and Space work; the wheel flies into the chamber (11 mm from the nearest part) and out, no part crossing the view through a beat; three times away and back, no growth in geometries or textures (the beat's texture was not freed before: `dispose` in `runtime.js`); no console error. A pick takes 1 to 4 ms.
- **Labels:** the level has none (no `place.labels`, no timeline), so there is no anchor to move; `check-explorer-labels` at 1100x820: 0 problems. Labels come with mv-3b.
- **Phone layout** (`check-phone.mjs`, 412x915 and 360x740): ok.
- **Words:** the place's text, the parts' texts, `alhakak-2023`, `zhang-2026`, `leng-2018` in `sources.json` (checked on Crossref; the numbers read again in the three open papers), `SPEC.md`.
- **Checks:** all levels baked (only mitralValve's package differs), a second bake "up to date"; related tests 842 of 843, the one failure a test that wanted the text to say "still" (changed; that file then 28 of 28); eslint clean; build ok.

### Still to do
1. **`check-level-limits.mjs --only=mitralValve` fails:** open 5.56 s (three runs 5.51 to 5.58; limit 4.00 s, scaled); block 0.00 s, triangles 315k, calls 15 are fine. Do not merge before this. Measured in Node (`reports/mv-3a/tools/loadtime.mjs`, after `cache2.mjs`): `keepOffBeating` 300 to 330 ms against 69 to 73 ms for `keepOff` of the parts as baked, `createMotion` 45 ms. With the processor four times slower that extra is about 1 to 1.3 s, so most of the overage but perhaps not all. Not measured: what `main` opens in on the same machine, and this branch with plain `keepOff` (measure these first). Ways: thin the wall's points before warping them and use fewer moments; or bake the swept points (or the voxel grid) into the package; or build the beat's part of the camera's grid after the first frame in slices under 500 ms.
2. Then remove `reports/mv-3a/` in a commit of its own.

### Seen, not changed
- Deep in the chamber, at a 1 to 2 mm scale bar, there are small pale angular flaps and blocky edges where meshwork meets meshwork. They are there in the still picture too. Not compared with `main` at that view (its server on 5231 had stopped answering); at another close view inside, `main` and this branch differ in 13 pixels.

### Done in round 7 (points 1 to 4 of "Decided by the coordinator")
- **Measured** (`check-level-limits --only=mitralValve`, scaled; this machine calibrates at x0.82 to x0.86 when quiet): `main` 2.56 s in one run on a loaded machine (x1.42), 3.94, 3.98, 4.04 and 4.05 s when quiet; this branch with plain `keepOff` 3.99 s; with the beat's `keepOff` as it was 5.56 s and (quiet, after the bake of the swept places) 4.48 s. The scaled number moves by several tenths with the machine's load.
- **Swept places baked** (`levels/mitralValve/swept.js`; one bit a voxel, 31.7 KB before compression, data.bin +3.3 KB): worked out from the numbers as the page decodes them (new hook `fromPackage` in `levels/bake.js`), the distance equal at 200,000 points to the one worked out in the page before. Then 24 moments and the turns instead of six; the way into the chamber is as open as before (nearest 12.9 mm along it).
- **Next largest pieces:** the shaders are compiled while the data downloads (`standIns(manifest)` in the runtime; `stage.js` and `loader.js` now hand the manifest on; 13 programs linked with and without, so none is compiled twice), about 0.35 s; the camera grid's distance passes are a third faster, same values.
- **Result:** 3.97 s (three runs 4.16, 3.91, 3.97; limit 4.00), `main` 4.04 s in the run straight after it. The margin is thin on this machine for both: a failure here is not by itself a fault of the beat. Further pieces if it is needed: `computeVertexNormals` (about 0.11 s in a profile at 4x), the camera's grid built after the first frame in slices (about 0.25 s).
- Pictures (still and 0, 324, 504 ms, three views, against 93f399bc): equal but for 1 to 8 pixels in the view into the chamber.
