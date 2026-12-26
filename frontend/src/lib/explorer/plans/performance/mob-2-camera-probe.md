# Step mob-2: the free camera's probe is cheap on every level

Step 1 of "Steps proposed after step 1" in [mobile-levels.md](mobile-levels.md). Sibling steps run at the same time: `mob-3` (engine memory) and `perf-9` (the dendrite as a package). The files do not overlap.

## Why
`probe()` in `engine/freecam.js` casts five rays at every pickable mesh, at most every 100 ms while the camera moves and every 1.5 s at rest. On `nucleosome` each ray tests every sphere, so under a dragged finger 1 frame in 10 takes 267 ms or more on the phone setting, and the page hitches 0.2 s every 1.5 s untouched. `neuronCell` is second (67 ms). The same ray tests answer a hover, a click and the label checks.

## Numbers checked (26 December 2026, on `7909f9ec`, Node on the cloud machine, trees already built)
Script: `.claude/worktrees/checks/research/mob-2/probe.mjs` in the main checkout (run from `frontend/` with `node_modules/.bin/vite-node`; its imports name the main checkout, so copy it and change them for your tree). One probe (five rays, default camera at a phone's shape):

| Level | Probe, ms | Where it goes |
|---|---|---|
| `nucleosome` | 22.5 | impostor spheres: `nbatoms` 16.7 ms (448,029 spheres), `nbbeads` 3.2 (36,046), `nblatoms` 1.2 (capacity, all hidden), `nbtails` 0.7 |
| `neuronCell` | 16.4 | `InstancedMesh` with thousands of copies: 9,453 copies 4.3 ms, 7,565 3.3, 5,969 2.7, 5,003 2.2, most with no hit |
| `dna` | 9.0 | `InstancedMesh`: `ext:bonds` (3,308) 6.4 |
| `nucleus` | 4.9 | `InstancedMesh`: 6,452 copies 3.2 |
| `chromatin` 2.8, `actionPotential` 2.1, `transport` 2.0, `mitochondrion` 1.7, `membrane` 1.7, `neuron` 1.5, `synapse` 1.2, `ampa` 1.0, the rest under 0.6 | | |

## What to build
A coarse layer in front of the exact tests, with the same hits as now.
1. **Impostor spheres** (`kit/impostor.js`, `mesh.raycast`): group the spheres in blocks with one bounding sphere or box each; a ray tests the blocks, then the spheres of the blocks it meets. Hidden spheres (radius 0) count for nothing, and an all-hidden block costs one test. Blocks are remade only when the data changed since the last ray (`update()` marks them; build at the first ray after it, not in `update()`, which runs every frame for the swaying tails).
2. **Instanced meshes** (`kit/raycast.js`, beside the tree for plain meshes): the same for `THREE.InstancedMesh.prototype.raycast` above some number of copies: bounds of a copy from its matrix and the geometry's bounding sphere. Remade when `instanceMatrix.version`, `count` or the geometry (or its position version) changed.
   - `kit/instancedLod.js` swaps `getMatrixAt` while picking and turns slot numbers into true ids afterwards: a ray reads the matrices **as drawn** (`instanceMatrix.array`). It takes `THREE.InstancedMesh.prototype.raycast` when it attaches: check that it gets the new one.
   - Keep three's own quirks so that the answer is the same: the mesh's `boundingSphere` test (made once and never refreshed by three; `kit/instances.js` sets its own), `side`, instances with scale 0.
3. Choose the block (consecutive copies, or sorted by place) by measuring. Consecutive is enough when neighbours in the list are neighbours in space.
4. No new work on arrival: making the blocks of a level must not add a block of its own (say how long the first probe takes before and after). If the first build is over 20 ms in Node on any level, spread it or make it cheaper.
5. `engine/freecam.js`: change only if something is left over there after 1 and 2 (for example a probe asked for twice in one frame). How often it runs, how many rays and what it decides stay the same.

## Files it may touch
`kit/impostor.js`, `kit/raycast.js`, `kit/instancedLod.js` (only if 2 needs it), `engine/freecam.js` (only as 5 says), their tests (a new `kit/raycast.test.js`), at most one new small file in `kit/`, one line in `docs/CHECKS.md` or `SPEC.md` where the picking is described, the "Targets" table's "Now" column and step list in `plans/performance/mobile-levels.md`. Not `tracker.json`, not `docs/LOOSE-ENDS.md`, not `engine/transitions.js`, `instances.js`, `overlay.js`, `detail.js` or `levels/nucleosome/`.

## Acceptance
- **Same answer**: a test that, for sphere sets and instanced meshes (random and seeded; some hidden, moved, with changed `count`; mesh itself moved, turned and scaled; ray starting inside a sphere; near and far limits), compares the full hit list with the old code's (keep the plain loop in the test): same instance ids, order, distances and points. The same on the real `nucleosome` and `neuronCell` scenes with at least 200 seeded rays.
- **Cost**: the probe in Node with the script above: `nucleosome` under 3 ms, `neuronCell` under 4 ms, `dna` and `nucleus` under 2 ms, no level slower than now by more than 0.2 ms.
- **What a visitor gets**: `scripts/perf-levels.mjs --drag --only=nucleosome,neuronCell` on a production build of this branch and of `main`, one after the other: 9 frames in 10 under 33 ms and no long task from the probe in the untouched spell. If a frame is still over, say what else is in it (a profile), and stop there: other causes are other steps.
- No picture changes (no shots needed beyond one of `nucleosome` to see that it loads). Related tests and `npm run build` pass.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Take timings only while you hold the heavy-job lock.
