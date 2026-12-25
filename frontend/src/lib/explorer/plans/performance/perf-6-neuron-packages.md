# Step perf-6: "CA1 neurons" and "A whole neuron" are ready files

Step 3 (first half) of [instant-levels.md](instant-levels.md). The branch starts from `main` plus the three steps `perf-4`, `near-1` and `perf-5`. "Inside a neuron" (`neuronCell`) is the next step, not this one.

## Why
Both levels are still built in the visitor's browser, so nothing can be loaded ahead below the hippocampus (`engine/instances.js` `prefetch` skips a level without a package). As packages they are decoded in a worker and warmed up while the visitor looks at the level above.

## Numbers checked (25 December 2026, on this branch, Node on the cloud machine)
Through the format's own packer (`encodePackage`), no detail removed (script: `.claude/worktrees/checks/research/perf-6/pack.mjs`, run with `node_modules/.bin/vite-node` from `frontend/`):

| `neuron` | Vertices | Triangles | Packed | `aR`, `aShade`, `aFade` |
|---|---|---|---|---|
| soma | 8,972 | 17,940 | 92 KB | 19 KB |
| nucleus | 1,189 | 2,160 | 10 KB | 0 |
| apical | 2,835 | 4,436 | 21 KB | 1 KB |
| oblique | 33,501 | 59,012 | 218 KB | 21 KB |
| tuft | 10,479 | 14,384 | 56 KB | 6 KB |
| basal | 46,507 | 48,060 | 238 KB | 18 KB |
| initial segment, axon | 9,017 | 15,928 | 54 KB | 4 KB |
| 27,442 spines: position and direction | | | 213 KB | scale and kind 71 KB |
| 266 branches, 7,503 points with radius | | | 47 KB | |

About **1.1 MB** in all. The spines' directions cost 214 KB as an array but about 100 KB as the `normal` of a mesh whose `position` is the spines' positions (the octahedral codec): use that.
Build time today: grow 92 ms, soma surface 444 ms, tubes 67 ms, spine matrices 32 ms.

`neurons`: 584 KB as it is, because `branchesGeometry` makes three vertices a triangle; welded as `levels/brain/bake.js` does (position and normal), the five big meshes are 119 KB, so about **150 KB** in all.

## What to build
Two parts, each committed and pushed when it works. By the recipe in `SPEC.md`, "How to migrate a level"; `levels/brain/` is the newest example.

**Part 1: `neurons`** (`levels/neurons/`, `src/knowledge/parts/neurons.json`).
1. The bake grows with the same seeds in the same order: `createRng('neurons-grown')` for the cells and `createRng('neurons')` (what the engine hands to `build`) for the astrocytes. The runtime uses no random numbers.
2. The red blood cells keep flowing: the runtime makes the curve from its control points in `extra`; the cell's shape is a baked mesh.
3. `NEURON_ANCHOR` becomes a named point of the level (`levelPoint('neurons', ...)`).

**Part 2: `neuron`** (`levels/neuron/`, `src/knowledge/parts/neuron.json`).
1. Split `kit/neuronMesh.js`: what the browser needs (`makeShared`, `cellMaterial`, `setLookOn`, `PAL`, `LOOKS`, `layerBands`, `cellView`, `SPINE_LOD`, `updateSpineLod`, the making of the spine meshes from arrays, `nearestBranch`, `attachTubePick`) goes to a new file with no import of a generator (`pyramidal.js`, `sdf.js`, `noise.js`, `membrane.js`). `neuronMesh.js` keeps the generators and re-exports the rest, so `neuronCell.js`, the bakes and the tests keep their imports and get the same results.
2. The package holds the eight meshes, the spines, the seven small spine shapes, and the branches' points and radii (for picking and `nearest`). The three extra attributes go in as arrays; leave out those that are one constant and set them in the runtime. The shader tests `aR > 99.5` (the nucleus and spines have 99, the soma 100 to 101): prove that packing does not move a vertex across that limit.
3. The soma is see-through: its triangles keep their order. The spines keep their order too (the caps on detail are filled in it).
4. `neuron.points.json` and `computePoints()` go: the bake computes the points and they are in `levels.json`. `SOMA_ANCHOR` and `OBLIQUE_ANCHOR` become points of the level for `dendrite.js` and `neuronCell.js`. `places/points.test.js` keeps its `neuronCell` half.
5. Both looks, the regions, `nearest`, `view`, `stats`, `getLook` work as before.
6. **"Inside a neuron" must not get slower.** Until now the visit to "A whole neuron" grew the cell (`ca1()`) and its soma surface, and `neuronCell` reused them. After this step nothing has: check that `neuronCell`'s `prepare()` makes both in its idle stages (add a stage if not), so its `build()` does not take over the work.

**Both**: texts, sources, labels, legend, camera, bounds and standard ids are copied word for word; a source must have an id in `sources.json` (search it; if a citation has none, stop at that item, keep the text as it is and say so; never invent an id). The order of the places in the registry stays the same (`levels/index.js`, `knowledge.test.js`).

## Files it may touch
`levels/neurons/`, `levels/neuron/` (new), `src/knowledge/parts/neurons.json`, `neuron.json` (new), `places/neurons.js`, `places/neuron.js` (go), `places/neuron.points.json` (goes), `places/index.js`, `places/dendrite.js` and `places/neuronCell.js` (imports; `prepare`), `places/points.test.js`, `places/startup.test.js`, `places.test.js`, `kit/neuronMesh.js` and its test, one new kit file, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `xrefs.js`, `knowledge.test.js`, scripts that name the two places (`scripts/baseline-lib.mjs`, `scripts/explorer-detail-audit.mjs`), what `npm run knowledge` regenerates (its content must not change), `SPEC.md` and `docs/PLACES.md` where they list the packaged levels, `plans/performance/instant-levels.md` and `first-load.md` (the new rows). Not `tracker.json`, not `docs/LOOSE-ENDS.md`.

## Acceptance
- Both levels look the same: shots of every step of both, `neuron` in both looks, before and after, looked at. The "before" server is a production build or dev server of this branch's first commit (`git log`: the commit that adds this plan), **not** port 5231. Allowed difference: none that can be seen; say the largest pixel difference.
- Tests that prove it: same triangle counts, every vertex within the format's rounding of the generator's, same materials, parts and order; a pick and `nearest` give the same answer as the generator's cell at a handful of rays and points.
- `neuron` under 1.2 MB, `neurons` under 200 KB; each baked twice with the same hash; the other packages' hashes unchanged.
- The runtimes and what they import reach no generator (a test that walks the imports, or the one that exists). The page's script will still hold `pyramidal.js` through `neuronCell.js`: say so, do not chase it.
- `perf-load.mjs`, phone and laptop, before and after in the same hour: `#neurons`, `#neuron`; and the click from `#hippocampus` to "CA1 neurons", from there to "A whole neuron", and from there to "Inside a neuron" after 20 s of rest: is there a "Loading", the longest block, the time to arrival. The last one must not be slower than before.
- Label checks of `hippocampus`, `neurons`, `neuron`, `neuronCell` and `dendrite` at 1100x820; `npm run build` passes; `npm run knowledge` leaves its files unchanged.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker. Another coordinator's run is working in another machine on `main`: do not pull or merge `main` into this branch.
