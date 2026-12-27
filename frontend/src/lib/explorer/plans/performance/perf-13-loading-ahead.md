# Step perf-13: loading ahead in the right order, with the picking trees, and a check that keeps every level a file

Second part of step 5, and step 6, of [instant-levels.md](instant-levels.md). Sibling steps at the same time: `perf-12` (the file beside the script; `levels/loader.js`, the page's head) and `mob-6` (the nucleosome; it adds one field to the object `getInstance` passes to `place.build` in `engine/instances.js`, nothing else there). The files do not overlap otherwise.

## Why
- `prefetch()` (`engine/instances.js`) starts the load of the parent and every child at the same time, parent first, each in its own idle callback; "Inside a neuron" has four neighbours of 0.5 to 2.6 MB on one line. The likeliest next level (a child, the one the default view's button leads to) should be there first.
- The first ray in a level builds the picking tree of every mesh it reaches in one go (`kit/raycast.js`): a block of 0.62 s on arrival in the brain, phone setting (`docs/LOOSE-ENDS.md`).
- A visitor whose browser asks to save data (`navigator.connection.saveData`) still gets every neighbour's file.
- No level is built in the page any more, so the engine's `prepare` support is dead code, and nothing stops a later level from being built in the page or from growing without limit.

## Numbers checked (27 December 2026, `f1f8253c`; Node on the cloud machine, a phone is about 4 times slower; warm code, so the first ones cost more in the page)
Trees of all meshes over 256 triangles, with the call `kit/raycast.js` makes:

| Level | trees | thousand triangles | ms, all | ms, the largest one | MB |
|---|---|---|---|---|---|
| neuronCell | 19 | 413 | 129 | 68 (169 k) | 5.0 |
| brain | 9 | 198 | 82 | 28 (30 k) | 2.2 |
| hippocampus | 31 | 159 | 47 | 8 | 1.8 |
| neuron | 8 | 162 | 44 | 15 (59 k) | 1.8 |
| mitochondrion | 14 | 150 | 38 | 11 | 1.7 |
| synapse | 31 | 142 | 33 | 4 | 1.6 |
| body | 13 | 76 | 31 | 18 (39 k) | 0.9 |
| the other 10 | 0 to 13 | up to 39 | up to 10 | up to 3 | up to 0.4 |

So one tree in each idle moment is enough; no worker is needed. Script: `.claude/worktrees/checks/research/run-1227/bvh.mjs` in the main checkout (run from `frontend/` with `node_modules/.bin/vite-node`; copy it and change the path `X`).

## What to build
1. **Order.** The neighbours are made ready one after another: the children first (the registry's order, unless the place's default view has one clear nearest child: say which rule you took and why), the parent last (it was usually just left, so it is still in the cache). Each is loaded, built, warmed up and given its trees before the next *build*; the next *download* may start as soon as the one before has arrived, so the line is never idle and never shared. A move made meanwhile drops what is no longer a neighbour, as now; a move to a neighbour still in the row loads it at once (`whenReady`), not after its turn. A failed load goes on with the next.
2. **Trees ahead.** `kit/raycast.js` exports a function that makes what the first ray would make for one object (the tree of a mesh, the blocks of an instanced mesh; the same calls, one place in the code), and says whether there was anything to do. The engine runs it over the pickables of a level made ready ahead, one object an idle moment, after the shaders; it stops when the reader moves or the instance is disposed, and goes on after. The level the visit opens on gets the same once it has drawn its first frames and is idle. The engine's idle helper has a 2 s timeout that fires even while the page is busy: under a finger drag no tree of more than about 50 k triangles should be built that way; check `pointerActive` or skip when the deadline has no time left.
3. **Save data.** With `navigator.connection?.saveData` nothing is loaded ahead (read at each `prefetch`, not once). The trees of a level already there are still made.
4. **Remove `prepare`**: `makeInStages`, `prepare`, `unmade`, their comments and the tests of "a place made in stages" in `engine/instances.test.js` (keep the `warmUp` ones), and `somaStages` in `kit/neuronMesh.js` with its test. `places/startup.test.js` line 52 changes with it. Correct the comments that still name `places/neuronCell.js` (`kit/nucleus.js`, `levels/neuron/bake.js`, `SPEC.md`) and `places/dendrite.js` (`levels/neuron/bake.js`).
5. **The check** (step 6), a new `levels/packages.test.js`: every place of the registry has a `pkg` and no `build` before it is loaded; each package's data + manifest is at most a limit (one table in the test: today's size plus about 10 %, rounded, and never over 2.7 MB; the level tests' own tighter limits stay). It reads `levels.json` and the registry only, so it is fast.

## Files it may touch
`engine/instances.js`, `engine/instances.test.js`, `engine.js` (the call of `prefetch` and the first level's trees), `kit/raycast.js` and its test, `kit/neuronMesh.js` and its test, `places/startup.test.js`, `levels/packages.test.js` (new), comments in `kit/nucleus.js` and `levels/neuron/bake.js` (**a bake input may be hashed: check that no package hash changes; if one would, leave that comment and say so**), the paragraphs on loading ahead in `SPEC.md`, `plans/performance/instant-levels.md` (steps 5 and 6). Not `levels/loader.js`, `levels/nucleosome/`, `tracker.json`, `docs/LOOSE-ENDS.md`.

## Acceptance
- Tests without WebGL (as `instances.test.js` does): the order of loads and builds; a move in the middle; a failed load; save data; trees made one an idle moment, stopped by a move; the hits of a mesh are the same with its tree made ahead and made by the ray.
- Phone setting, production builds of this branch's first commit and its last, nothing drawn, two runs each: from the body rested for 20 s to the brain, and from the whole neuron to "Inside a neuron": arrival time, longest block, and the block of the first ray after arrival (gone, or under 0.1 s). While resting on the body and on "A whole neuron" for 20 s: the longest block of the idle work, before and after (it must not be longer than before; report it).
- With `saveData` faked in Chrome, no neighbour's file is asked for and a zoom still works (it shows "Loading").
- Memory: `renderer.info` and the arrays after a walk body, brain, body, brain are as before plus the trees; a disposed level's trees go with it.
- Related tests, eslint on the changed files, `npm run build`, label check of `brain` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Timings only while you hold the heavy-job lock; keep each command short, and run what does not need the lock side by side.
