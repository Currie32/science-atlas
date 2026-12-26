# Step mob-5: the nucleosome follows a finger

Item 4 of "Steps proposed after step 1" in [mobile-levels.md](mobile-levels.md). Sibling steps run at the same time: `perf-10` (the synapse as a package) and `perf-11` (the action potential as a package). The files do not overlap.

## Why
"The nucleosome" is the only level that does not follow a dragged finger on the phone setting: 9 frames in 10 under 83 ms (target 33), the longest about 240 ms (`mob-2`). Two causes are left:
1. **The swaying tails** of the neighbours drawn as atoms: `updateTails` (`levels/nucleosome/runtime.js`) works out every tail sphere of every atom copy on the processor, every frame, and sends the whole matrix buffer to the graphics chip.
2. **Linker atoms built in the page**: `getLink` runs `dnaAlong` (`kit/dna.js`, loaded on demand) for every link the first time both its copies are atoms.

## Numbers checked (26 December 2026, on `b6859c97`, Node on the cloud machine; a phone is about 4 times slower)
- Default view: 67 copies as atoms, 55 links drawn as atoms (30,010 spheres), 1.02 M triangles.
- `update` (the sway): 1.9 ms a frame for 67 x 268 = 17,956 tail spheres, and a matrix buffer of up to 120 x 268 x 64 bytes = 2.06 MB sent each frame.
- First `view` with the copies' atoms but the links still tubes: 47 to 68 ms. First `view` once `kit/dna.js` is there: 210 to 254 ms, so about 190 ms goes into the 55 links (3.5 ms each), in one frame.
- Tail spheres have radius 1.9 units; the sway's amplitude per sphere is `tails:f`.
- Script: `.claude/worktrees/checks/research/run-1226c/links.mjs` and `m.mjs` in the main checkout (run from `frontend/` with `node_modules/.bin/vite-node`; copy them and change the path `X` for your tree).

## What to build
1. **The sway in the vertex shader.** `kit/impostor.js` gets an optional sway: per sphere an amplitude and a phase (instanced attribute), and one time uniform for the set. Suggested: the copy's rotation goes into the instance matrix's 3 x 3 part times the radius (the shader takes the radius from the length of a column, so nothing else changes), and the offset in the copy's own axes is the formula of `updateTails`, the same constants (0.9, 0.7, 0.8; 1.7 p + 1; 0.6 p + 2). A set without sway keeps its shader text and its program key; a set with sway has its own key. `aAo` and the other code of the shader stay.
   - The runtime writes a copy's tails once (in `fillSlot`, with `range` for that slot only), and each frame sets the uniform. `updateTails` goes. `clearSlot` names its range.
   - **Picking**: `raycast` must hit a swaying sphere where it is drawn. Suggested: the blocks are made from the resting places with each sphere's reach added (its amplitude), and only the spheres of the blocks a ray meets are worked out at the set's time. The blocks then never go stale from the sway.
   - Who else reads the positions or matrices of `nbtails` (labels, framing, the tests at `nucleosome.test.js:459`)? They get the resting place, at most one amplitude away: say it in the comment, and check that no label hangs on them.
   - The +1 nucleosome's own tails (`tails`, 268 spheres) and the marks that ride on them stay as they are, unless the same way costs nothing extra.
2. **Linker atoms away from the page.** The atoms of a link are worked out in a worker (`levels/genWorker.js` already runs this level's tile generator; it takes messages of one kind, `{ id, level, key, tile, size, seed, params }`: widen it or add a small one beside it), and come back as typed arrays (positions, radii, colours; transferred). `kit/dna.js` is then no longer loaded by the page.
   - The links of the baked copies are asked for as soon as the scene is built (the level is built ahead of time while the visitor is on its neighbour, so they are normally there on arrival); links tiles bring, when `linkOK`.
   - Until a link's atoms are there its tube is drawn, as now. Several links that arrive together are taken into the scene in one rewrite, not one rewrite each; a rewrite changes only what is new if that is cheap to do (`rewriteLinks` writes all of them today: measure it).
   - The atoms are the same as now, bit for bit (same sequence seed `nucleosome-link-<from>-<to>`, same shade). Where there is no Worker (Node, tests) they are made in place, as now; `near.ready` keeps its meaning for the tests ("the links can be drawn").
   - A link that goes (`dropTileLink`, `evictTile`) while its atoms are on the way: the late answer is thrown away. `dispose()` stops the worker or lets go of it.
   - `reselect` decides with `getLink(li).n` (the number of spheres) whether a copy fits the budget: with an answer still on the way, use the estimate that is already there (`LINK_ATOMS_PER_BP`) or leave the link a tube; the choice must not flicker between two states.
3. **What is left of the longest frame**: after 1 and 2, profile a drag. `fillSlot` for 67 copies on arrival is about 50 ms in Node in one frame: if it is still over 100 ms on the phone setting, fill a few slots a frame, nearest first (the coarse form stays until a copy's slot is filled). Anything else you find is another step: name it.

## Files it may touch
`kit/impostor.js` and its test, `kit/rayblocks.js` only if picking needs it, `levels/nucleosome/runtime.js`, `levels/nucleosome/nucleosome.test.js`, `levels/genWorker.js` and `levels/instances.js` with their test, at most one new small file in `levels/nucleosome/` (the link generator the worker runs), `scripts/check-impostor.mjs` and `impostor-compare.html` only if they need the new option, the nucleosome paragraph of `SPEC.md` and the impostor's line there, the nucleosome rows, the "Targets" table and item 4 in `plans/performance/mobile-levels.md`. Not `levels/nucleosome/bake.js` (the package's hash must not change), not `engine/`, `places/`, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- **Same picture**: default view and one close view with a neighbour's tails and a linker in it, before and after with the motion stopped at the same time (`?still`), looked at, with the largest pixel difference (shapes of one pixel's edge are fine; say what differs). Before = a server of this branch's first commit on your own port, **not** 5231.
- **Same places**: a test that the shader's formula, written out once in JavaScript next to it, gives what `updateTails` gave (keep the old loop in the test) for several times and copies, to 1e-3 units; the same for the picking hits of a swaying set (id and distance, 200 seeded rays).
- **Same link atoms**: the worker's handler and the old in-place way give equal arrays for all 55 baked links.
- **Drag**: `scripts/perf-levels.mjs --drag --only=nucleosome` on a production build of `main` and of this branch, one after the other, twice each: 9 frames in 10 under 33 ms and the longest under 100 ms. If it is not reached, say what the frame is made of (a profile) and stop there. Untouched for 6 s: still no long task. Opening time not worse.
- No browser chunk of the page (outside the worker) has `dnaAlong`; related tests, `npm run build`, label check of `nucleosome` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Take timings only while you hold the heavy-job lock.
