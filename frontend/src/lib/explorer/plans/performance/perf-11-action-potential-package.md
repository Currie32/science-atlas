# Step perf-11: "Action potential" is a ready file

Step 4 of [instant-levels.md](instant-levels.md), the last part. Sibling steps run at the same time: `perf-10` (`synapse`) and `mob-5` (`levels/nucleosome/`, `kit/impostor.js`). Newest examples: `levels/dendrite/` (small, `register.js`), `levels/membrane/` and `levels/ampa/` (moving scenes with proteins in two forms).

## Why
With the synapse, the last level built in the visitor's browser. `prefetch` (`engine/instances.js`) skips it, so the zoom from the synapse waits for the build **and for the Hodgkin-Huxley cable, which the page works out on the spot**.

## Numbers checked (26 December 2026, on `b6859c97`, Node on the cloud machine; a phone is about 4 times slower)
- The cable (`cachedCable(CABLE)` in `places/actionPotential.js`): **113 ms** the first time, eight times the build itself (15 ms). Result: `V`, `m`, `h`, `n` (and `INa`, `IK`, not used by the scene), 241 times x 150 places, Float32. The patch shows 250 to 1,250 of 1,500 um: about 100 of the 150 places.
- Size of the four fields, all 150 places, gzip: as 16-bit whole numbers 50 + 37 + 61 + 61 = 210 kB; as Float32 450 kB. Cut to the places shown, about two thirds of that.
- Scene: 25 geometries, 15,081 vertices as built (14,954 welded), 670,132 triangles drawn (far form), 11 parts, `update` 0.9 ms a frame. Meshes about 170 kB by a rough gzip.

## What to build
By the recipe in `SPEC.md`, "How to migrate a level".
1. `levels/actionPotential/bake.js`: the generator from `places/actionPotential.js` as it is, from `createRng('actionPotential')` (check the stream the engine hands to `build`), the same draws in the same order: the clusters, the pumps, the Na+ and K+ channels with their rolls, then `u1`, `u2`.
2. **The cable is baked**: the four fields for the places the scene reads (the window and a margin so that the interpolation at both ends is unchanged) and the events (`ev`). Choose the number format by what stays the same: the runtime's voltage within 0.01 mV and the gates within 0.0001 of the old ones, and the open or shut draws (`u < p`) of all channels at 100 times across the loop the same as before (a draw that flips because `p` moved in the fifth digit: say how many; none is better, and Float32 is allowed if the package stays under 500 kB with its manifest).
   - `msAt`, `loc`, `tloc`, `bil` and the traces at the electrode become one small file with no generator, `levels/actionPotential/model.js`, made from the package's arrays, used by the runtime and by the bake.
   - `src/components/explorer/model/live.js` ("How the model works") imports `apModel` from `places/actionPotential.js`: it now gets the model of the loaded package from that file. Its numbers are read at the electrode and must stay the same (0.01 mV); test it. It is opened only from this level, but must not break when the package is not loaded: say what it does then.
   - `models/hh.js` itself does not change; the page keeps only what still needs it (`HH`, the constants). Check that `simulateCable` is no longer in a browser chunk, unless the panel's own model page uses it (say so).
3. **Baked too**: the five membrane bands with each vertex's column (the runtime writes the heads' colours along the axon every frame: a vertex must keep its column after welding), the wash, the proteins in both forms, the channels' frames (place, turn, `u1`, `u2`), the electrode. **In `runtime.js`**: the materials with the same numbers, the voltage colours, `update`, the live marks, the side panel's traces, `InstancedLod` from `kit/instancedLod.js`, `pastelMaterial` from `kit/pastel.js`, the ions' plain spheres. It reaches no generator (`kit/proteins.js`, `kit/blobs.js`) and draws no random number (the `hash01` jitter of the ions is a formula: it stays).
   - The heads' colour array is written every frame: it must be the scene's own copy, never the package's shared array.
4. **The close-ups on an open channel** (`HERO_NA`, `HERO_K`) are found in `build()`; the timeline is in the manifest now, so the bake finds them, with the same code as the runtime's state (one file, not a copy). They must equal the old ones: write the old ones down first.
5. Labels choose a copy by its state (`anchorOk`, `anchorPenalty`, `anchorMinScale`; they read `c.open`, `c.h` that `update` writes): these stay in the runtime.
6. Texts, sources, labels, legend, regions, camera, limits, bounds and standard ids are copied word for word; parts in `src/knowledge/parts/actionPotential.json`. A part without a source stays without one; never invent an id.
7. The order of the places in the registry stays (dendrite, neuronCell, synapse, actionPotential, membrane, ampa): `levels/actionPotential/register.js`, as the dendrite has. `perf-10` does the same for `synapse` at the same time: in the shared files (`places/index.js`, `levels/index.js`, `levels/loader.test.js`, `places.test.js`, `knowledge.test.js`, `scripts/baseline-lib.mjs`, `xrefs.js`, `SPEC.md`, `docs/`) change only the lines your level needs, so that the merge is easy; tests that use `synapse` as an example of a level built in the page are `perf-10`'s.

## Files it may touch
`levels/actionPotential/` (new), `src/knowledge/parts/actionPotential.json` (new), `places/actionPotential.js` (goes), `places/actionPotential.lod.test.js` (moves to `levels/actionPotential/`), `src/components/explorer/model/live.js`, `places/index.js`, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `places.test.js`, `knowledge.test.js`, `places/startup.test.js` (add: loading every place runs no cable), `xrefs.js`, scripts that name the place, comments that name `places/actionPotential.js`, what `npm run knowledge` regenerates (its content must not change), `SPEC.md`, `docs/PLACES.md`, `docs/SCALES.md` where they list packaged levels, `plans/performance/instant-levels.md`. Not `models/hh.js`, not `kit/` (a small export or a split without a change of behaviour is fine: say it), not `engine/`, `places/synapse.js`, `levels/nucleosome/`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- It looks and moves the same: shots before and after at the default view and at the tour steps `threshold`, `rise`, `fall`, `undershoot`, with the side panel in the picture once, and "How the model works" open once, looked at; the largest pixel difference of each. The "before" server is a server of this branch's first commit, on your own port, **not** 5231.
- A test against a small committed sample made from the old build before it goes: parts and their order, triangle counts, channel frames, the matrices and colours of every moving set at five times (a hash or a thinned list, rounded), the panel's traces (thinned).
- Under 500 kB with its manifest; baked twice with the same hash; the other packages' hashes unchanged.
- From a rested `#synapse`, phone setting: "Loading" or not, the longest block and the time to arrival; and the level opened by its own link; before and after in the same hour (one or two runs each).
- Label check of `actionPotential` at 1100x820; related tests, `npm run build`; `npm run knowledge` leaves its files unchanged.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Take timings only while you hold the heavy-job lock. `frontend/src/knowledge/models/hodgkin-huxley.results.json`: revert a timestamp-only diff.
