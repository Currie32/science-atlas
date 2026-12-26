# Step perf-9: "Dendrite" is a ready file

Step 4 of [instant-levels.md](instant-levels.md), the third part. `synapse` and `actionPotential` are later steps. Sibling steps run at the same time: `mob-2` (`kit/impostor.js`, `kit/raycast.js`, `engine/freecam.js`) and `mob-3` (engine memory). Newest examples: `levels/membrane/` (small), `levels/neuronCell/register.js` (a package that keeps its place in the registry).

## Why
The dendrite is one of the last three levels built in the visitor's browser, so `prefetch` (`engine/instances.js`) skips it and the zoom from "A whole neuron" and the way back from the synapse wait for a build. It also keeps its generator in the page's script.

## Numbers checked (26 December 2026, on `7909f9ec`, Node on the cloud machine)
Build 4 to 11 ms; 6 geometries, 21,217 vertices as built, 6,438 welded by position and normal; 53,984 triangles drawn; 39 instances (spines and boutons); about 91 KB packed by a rough gzip (positions, normals, index). Opened by its link on the phone setting it is the fastest level (2.2 s with nothing drawn). The gain in time is therefore small; the point is that every level goes the same way and `prefetch` covers the whole chain.

## What to build
By the recipe in `SPEC.md`, "How to migrate a level".
1. `levels/dendrite/bake.js` with the generator from `places/dendrite.js` as it is: the seed the engine hands to `build` (`createRng('dendrite')`), the same draws in the same order. Note that `rng` is drawn for the spines' directions while the sets are filled, by kind, and for the axons after that.
2. The shaft, the three spine shapes, the axons and the bouton are baked meshes (welded by position and normal; the lathes' seams must not show), the 39 copies are matrices. The runtime makes the materials with the same numbers (`phys` with `r`, `cc`, `sh`; spines two-sided).
3. `SYNAPSE_ANCHOR` (and `R`, which it is made of) goes to a small file with no generator and no registration, as `places/synapseAnchors.js` does; `places/synapse.js` imports it from there. In `places/synapse.js` touch only that import.
4. Texts, sources, labels, legend, camera, limits, bounds and standard ids are copied word for word; parts in `src/knowledge/parts/dendrite.json`. The citation "Bourne & Harris, Annual Review of Neuroscience, 2008" is `bourne-harris-2008` in `sources.json` (check that it is that paper). `stubby`, `axon` and `bouton` have no source today: keep it so and say it in the report; never invent an id.
5. The order of the places in the registry stays the same (the dendrite is the first of `places/index.js`), and so do the knowledge files. The place's anchor comes from the neuron package's point `obliqueAnchor`: a bake that needs `levels.json` while it is being written is a trap; see how `neuronCell` does it.
6. `levels/loader.test.js` uses `dendrite` as its example of a level built in the page: take `synapse`.

## Files it may touch
`levels/dendrite/` (new), `src/knowledge/parts/dendrite.json` (new), `places/dendrite.js` (goes), one small anchor file, `places/synapse.js` (the import's line only), `places/index.js`, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `places.test.js`, `knowledge.test.js`, `places/startup.test.js`, `xrefs.js` if the recipe says so, scripts that name the place (`scripts/baseline-lib.mjs` and its test, `scripts/explorer-detail-audit.mjs`), what `npm run knowledge` regenerates (its content must not change), `SPEC.md`, `docs/PLACES.md`, `docs/SCALES.md` where they list packaged levels or this anchor, `plans/performance/instant-levels.md`. Not `kit/`, `engine/`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- It looks the same: shots before and after at the default view, one close view of a mushroom spine's head and neck and one of a bouton, looked at; the largest pixel difference. The "before" server is a server of this branch's first commit, on your own port, **not** 5231.
- A test: the 39 matrices, the triangle counts, the parts and their order as in the old build (keep the old numbers as a small committed sample made before `places/dendrite.js` goes).
- Under 120 KB with its manifest; baked twice with the same hash; the other packages' hashes unchanged.
- The runtime and what it imports reach no generator (`kit/membrane.js`, `kit/tube.js`).
- From a rested `#neuron` and a rested `#synapse`, phone setting: "Loading" or not, the longest block and the time to arrival, before and after in the same hour (one or two runs each).
- Label check of `dendrite` at 1100x820; related tests, `npm run build`; `npm run knowledge` leaves its files unchanged.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Take timings only while you hold the heavy-job lock.
