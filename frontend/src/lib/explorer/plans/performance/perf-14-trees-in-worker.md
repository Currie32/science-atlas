# Step perf-14: the picking trees are made off the page

Part of [mobile-levels.md](mobile-levels.md) (target: a level opens in under 4 s with nothing drawn). Sibling steps at the same time: [perf-15](perf-15-smaller-files.md) (`levels/bake.js`, `levels/format.js`, the hippocampus) and [mob-7](mob-7-phone-layout.md) (the page's layout, bounds and default views). Keep to your files.

## Why
Before a level's first frame the free camera casts five rays (`probe` in `engine/freecam.js`), and the first ray makes the tree of every mesh it passes (`treeOf` in `kit/raycast.js`), on the page's own thread. On the phone setting that is the largest single piece of the wait after the file has arrived. perf-13 makes the trees of the neighbours ahead in idle moments, but they are still blocks (0.3 s for the largest mesh of "Inside a neuron"), and a level opened by its link gets no such help.

## Numbers checked (27 December 2026, `fa8f0fef`)
- Phone setting, nothing drawn, opened by the link: `neuronCell` 6.2 s, `hippocampus` 4.8 s; blocks before the first frame 0.82 + 1.72 s and 0.63 + 0.73 s. Profile of the longer block: making trees 0.67 of 1.62 s (`neuronCell`), 0.39 of 1.0 s (`hippocampus`); the first `render` 0.63 and 0.28 s.
- All trees of a level, in Node on this machine (multiply by 4 for the phone setting), and their size as `MeshBVH.serialize` gives them: `neuronCell` 175 ms, worst mesh 90 ms, 5.1 MB; `mitochondrion` 74, 2.0 MB; `brain` 66, 2.2 MB; `hippocampus` 65, 1.8 MB; `neuron` 57, 1.9 MB; `synapse` 46; `body` 44; the rest under 30. (Too large to send in the package: they are made in the browser, in a worker.)
- `three-mesh-bvh` 0.9.18 has `MeshBVH.serialize` / `deserialize` and takes `indirect: true`. It imports `three`: watch what a worker that uses it weighs.

## What to build
1. **A worker makes the trees.** After a level's buffers are decoded, the trees of its package meshes with 256 triangles or more are made in a worker and handed to the page (transferred, not copied), with the same options `treeOf` uses. The decode worker or a second one: choose by weight. The level's own opening may not wait for the extra script: if the worker's script grows by more than about 30 kB gzipped, use a separate worker that is asked for after the level's files.
2. **The page takes them.** `makePackage(...).geometry(name)` (`levels/loader.js`) gives a geometry whose tree is on its way or there; `treeOf` uses it when it is there. Every build of the same mesh shares one tree. A geometry whose vertices move is refitted as now, never on the shared tree of another geometry.
3. **Nothing waits, nothing blocks.** While a tree is on its way, the free camera's probe does not make it on the page: on arrival it uses what it can know without a tree (a tree-less mesh counts by its bounding box or sphere, or the probe waits for the trees; your choice, but the camera may not jump when the real answer comes, and "Loading" does not last longer). A click, a tap or the label checks in that short time must still give the right answer: there a tree may be made on the spot.
4. `prepareRaycast` (perf-13) leaves meshes alone whose tree is on its way or there; the blocks of instanced copies stay as they are.
5. Without `Worker`, or when it fails, all is as now. Node tests keep working.

## Files it may touch
`kit/raycast.js`, `levels/loader.js`, `levels/decodeWorker.js` or a new `levels/treeWorker.js`, `engine/instances.js` (`makeTrees` only), `engine/freecam.js` (`probe` only), their tests, "Loading in the page" in `SPEC.md`, this plan and a short "Step perf-14" part at the end of `first-load.md`. Not `levels/format.js`, `levels/bake.js`, any `bake.js`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- Phone setting, nothing drawn, opened by the link, production builds of this branch's first commit and its last in turn (3 runs each, under one lock): `neuronCell` and `hippocampus` at least 0.4 s and 0.25 s sooner; `body` and `nucleosome` not later. Say what the longest block is now.
- After 20 s of rest on "A whole neuron" (phone setting, nothing drawn) no block over 0.15 s that comes from a tree.
- Same hits: a test compares rays through a shared, worker-made tree with a tree made on the page for at least two levels' meshes (the same faces and distances), and checks that a tree that never comes does not lose a hit.
- The camera's distance to the surface after arrival (`info.dNear`) is the same as before within rounding, once the trees are there; the first view does not move (a shot at arrival and one 3 s later are the same with `?still`).
- Memory: `scripts/perf-levels.mjs --walk` gives typed arrays under 50 MB at the end.
- Related tests, eslint on the changed files, `npm run build`, the label check of `neuronCell` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Timings only while you hold the heavy-job lock; keep each command short (under about 5 minutes), and run what does not need the lock side by side.

## Done (27 December 2026)
Numbers in [first-load.md](first-load.md), "Step perf-14". Choices made:
- A second worker (`levels/treeWorker.js`): in the decode worker the trees' parts of three would have added about 37 kB packed.
- The decode worker copies the positions and indices for it (not in the plan): copying them in the page cost about 25 ms of the first block on the phone setting.
- The probe waits for the trees (no bounding-box guess): it keeps what the camera knew and asks again every 100 ms.
- A worker silent for 15 s, or failed, is not waited for.
- `engine/instances.js` needed no change: `prepareRaycast` leaves the trees of the worker alone.
- Not met, and not from this step: typed arrays after the walk are 147 MB, the same as on the first commit.

