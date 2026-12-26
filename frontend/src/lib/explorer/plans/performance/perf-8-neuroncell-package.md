# Step perf-8: "Inside a neuron" is a ready file

Step 3 (second half) of [instant-levels.md](instant-levels.md). The branch starts from `main` of 26 December 2026. A sibling step (`perf-7`) moves `membrane` and `ampa` at the same time in another worktree: keep your changes to the shared lists (`levels/index.js`, `places/index.js`, `levels/levels.json`, shared tests, `SPEC.md`) to your own lines.

## Why
It is the largest level still built in the visitor's browser and the last long freeze on the way down: from a rested "A whole neuron", phone setting, the zoom holds the page for about 1.5 s; right after arriving it waits 8.5 to 10 s under "Loading". As a package it is decoded in a worker and warmed up while the visitor looks at the whole neuron.

## Numbers checked (26 December 2026, on `main`, Node on the cloud machine)
Today: `neuronCellData()` 757 ms, `build()` 458 ms. Scripts: `.claude/worktrees/checks/research/perf-8/size.mjs` and `size2.mjs` (run from `frontend/` with `node_modules/.bin/vite-node`): they build the level, weld each geometry and pack it with `encodePackage`.

| Piece | Vertices (welded) | Triangles or instances | Packed |
|---|---|---|---|
| cell body | 8,369 | 16,529 | 97 KB |
| apical, oblique, tuft, basal, axon (2) | 73,146 | 141,408 | 520 KB |
| spines: positions, directions, sizes, kinds | | 27,442 | about 285 KB (as in `levels/neuron`) |
| branches' points and radii, for picking | | | about 47 KB (as in `levels/neuron`) |
| faint nucleus, envelope (2), nucleolus | 13,449 | 26,672 | 102 KB |
| pores, chromatin, ER, ribosomes, vesicles, lysosomes, crowd | | about 15,000 instances | about 160 KB |
| Golgi | | | 28 KB |
| mitochondria: outer, inner | 25,228 | 47,488 | 186 KB |
| **cristae** | 102,600 | 168,728 | **716 KB** |
| cut line of the mitochondria | | 16,114 segments | 185 KB as matrices, about 105 KB as middle, angle and length |
| microtubules, neurofilaments | | 15,422 rods | 259 KB as matrices, **70 KB** as the points of their lines |
| cytosol grain | 42,000 points | | 320 KB as it is, 155 KB sorted by place and rounded to 1/128 µm |

About **2.5 MB** in all, against the 2.5 MB target of `instant-levels.md`: accepted, up to 2.6 MB, because no detail may go. Reordering the triangles (`reorderMesh`) saves nothing. Outside the cristae nothing big is left to save, except not sending the outside of the cell twice (it is the parent's, but trimmed at the cell body; about 0.85 MB): a later step, not this one.

Rounding: `attr-exp` keeps 16 bits, so a point 32 to 64 µm from the middle moves by up to 1 nm, one within 16 µm by up to 0.25 nm. The nearest camera (`minDist` 1.6 µm) shows about 1.3 nm a pixel. Look at one mitochondrion far out in a branch from the nearest distance, before and after; if its thin cristae have become uneven, store those meshes with an origin of their own and say so.

## What to build
Three parts, each committed and pushed when it works. By the recipe in `SPEC.md`, "How to migrate a level"; `levels/neuron/` is the newest example and shares most of the outside of this level.

**Part 1: the generator moves, nothing changes.** What makes the cell's inside (`cellGeom`, `neuronCellData`, `contentBranches`, `mitoModelOf`, `makeNissl`, `makeCrowd`, `CROWD_N`, `TRANSPORT_T`, the cargo, `computePoints`, `cellSd`, `nucOuterPoint`) goes to a file under `kit/cells/` that registers no place. The bakes and tests of `mitochondrion`, `nucleus`, `transport` (and `scripts/explorer-gen-times.mjs`, the kit's tests) import it from there; so do the colours `COL`, from a small file without a generator that the runtime can import too. The stages (`prepareNeuronCell`) are no longer needed: one plain function. The packages of the three children keep their hashes.

**Part 2: the package** (`levels/neuronCell/`, `src/knowledge/parts/neuronCell.json`).
1. The bake builds the level as `build()` does today (`kit/cell/build.js` and the outside from `kit/neuronMesh.js`), with the same seeds in the same order, and takes the geometry, the matrices and the colours out of the objects it made. Do not rewrite the build modules.
2. The small shapes that are instanced are meshes of the package; their places are arrays (matrices of 3 x 4, or position and size where that is all there is). Microtubules and neurofilaments go as the points of their lines, and the runtime sets the rods as `buildFilaments` does; the cargo rides the same points. Whole numbers of cycles must come back exact (the loop has no seam only then): cargo records go in `extra`.
3. The cut lines (cell, envelope, mitochondria) go as segments; `lineSet` (the width that follows the zoom) stays in the runtime.
4. The grain's points are sorted by place and rounded as in the table. All points have one colour, so the order cannot be seen.
5. The order of everything see-through and of all instances stays (the pins name a mesh and an instance; the cell body and the mitochondria's outer membrane are see-through).
6. The runtime has: the materials, the two looks, the cut that sweeps in (`arrive`, `setCut`, `cutPlane`, `cut`), the faint nucleus, the layer bands, the spines' levels of detail, the pick of the tubes with the cut plane, `ambient`, `update`, `place.animated`, `anchorPenalty`, `anchorMinScale`. `makeShared`, `cellMaterial`, `cellView`, `spineSet`, `attachTubePick` come from `kit/neuronView.js`. The materials of the inside (`mat`, `grain` of the mitochondria, the grain's shader) must look the same: where a material is made in a build module beside a generator, move its making to a small file that both use.
7. `neuronCell.points.json` and `places/points.test.js` go: the bake computes the points and they are in `levels.json`; whoever used `MITO_HOT`, `MARKED`, `SPINE_AT` or `REF` takes them from the level or the generator.

**Part 3: what is left over.** With this step no place has a `prepare`: leave the engine's support for it, and say in the report what could go. Check that the page's script no longer holds `kit/pyramidal.js`, `kit/sdf.js`, `kit/cell/`; if another place still brings one in, name the place and do not chase it. Give the size of the page's scripts before and after.

Texts, sources, labels, legend, regions, camera, limits, bounds and standard ids are copied word for word; a source must have an id in `sources.json` (search it; if a citation has none, stop at that item, keep the text as it is and say so; never invent an id). The order of the places in the registry stays the same.

## Files it may touch
`levels/neuronCell/` (new), `src/knowledge/parts/neuronCell.json` (new), `places/neuronCell.js`, `places/neuronCell.points.json`, `places/points.test.js` (go), `places/neuronCell.snapshot.test.js` (moves), new files under `kit/cells/` and at most two small ones beside `kit/cell/build/`, `kit/cell/build.js` and `kit/cell/build/*.js` (only moving the making of materials out), the tests that import the place (`kit/*.test.js`, `kit/cell/*.test.js`, `places.test.js`, `engine/tour.test.js`, `places/startup.test.js`), `levels/{mitochondrion,nucleus,transport,chromatin,neuron}/` (imports only), `places/index.js`, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `xrefs.js`, `knowledge.test.js`, scripts that name the place, what `npm run knowledge` regenerates (its content must not change), `SPEC.md`, `docs/PLACES.md`, `docs/SCALES.md` where they list the packaged levels, `plans/performance/instant-levels.md` and `first-load.md` (the new rows). Not `tracker.json`, not `docs/LOOSE-ENDS.md`.

## Acceptance
- It looks the same: shots before and after of every step in both looks, of the default view, and of three close views (a mitochondrion near the middle, one far out in a branch, the Golgi and rough ER), looked at. The "before" server is a dev server or production build of this branch's first commit (the one that adds this plan), **not** port 5231. Say the largest pixel difference; the grain may differ by its rounding only.
- Tests that prove it: the same meshes, triangle and instance counts, parts and order as the generator's build; matrices, segments and vertices within the format's rounding; the cargo at five times of the loop, and the same at t = 0 and t = the loop's length; the same pick and the same pins at a handful of rays.
- The package is under 2.6 MB and bakes twice with the same hash; the hashes of all other packages are unchanged.
- The runtime and what it imports reach no generator (the test that walks the imports, as for `neuron`).
- Phone setting, before and after in the same hour, two runs each: the click from `#neuron` to "Inside a neuron" after 20 s of rest and right after arriving (is there a "Loading", the longest block, the time to arrival); the time until it can be turned when opened by its link (it may get slower: say by how much). Then from "Inside a neuron" to each of its children once: not slower than before.
- Label checks of `neuronCell` and `neuron` at 1100x820; `npm run build` passes; `npm run knowledge` leaves its files unchanged.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. A sibling step measures phone timings under the heavy-job lock: take your own timings only while you hold the lock.
