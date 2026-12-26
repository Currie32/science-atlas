# Step perf-10: "Synapse" is a ready file

Step 4 of [instant-levels.md](instant-levels.md), the fourth part. Sibling steps run at the same time: `perf-11` (`actionPotential`, the last one) and `mob-5` (`levels/nucleosome/`, `kit/impostor.js`). Newest examples: `levels/dendrite/` (small, `register.js`), `levels/membrane/` and `levels/ampa/` (moving scenes with proteins in two forms), `levels/mitochondrion/` (two layers in one package).

## Why
One of the last two levels built in the visitor's browser: `prefetch` (`engine/instances.js`) skips it, so the zoom from the dendrite and the way back up from the membrane, the AMPA receptor and the action potential wait for a build, and its generators stay in the page's script.

## Numbers checked (26 December 2026, on `b6859c97`, Node on the cloud machine)
| Layer | Build, second time | Geometries | Vertices as built | Triangles drawn (all in the far form) | Parts |
|---|---|---|---|---|---|
| healthy | 178 ms | 47 | 98,049 | 408,380 | 26 |
| `alzheimers` | 25 ms | 49 | 98,654 | 306,696 | 28 |

First build 63 to 279 ms in the last run's timings. Welded by position and normal about 73,330 vertices; about 1.1 MB by a rough gzip. `update` 0.3 to 0.8 ms a frame. The random draws of a layer: actin (3 a filament), vesicle places (3 a try, with rejections), 40 dots a vesicle (3 each), the amyloid oligomers (`alzheimers` only), then the glutamate's places in the cleft (3 a try).

## What to build
By the recipe in `SPEC.md`, "How to migrate a level".
1. `levels/synapse/bake.js`: the generator from `places/synapse.js` as it is, once per layer, each from `createRng('synapse')` (check in the engine what stream each layer's build gets), the same draws in the same order. Geometry that both layers share is stored once; what differs by layer has the `:ad` ending, as in `levels/mitochondrion/bake.js`.
2. **Baked**: the lathes, tubes, astrocyte, crista plates, the proteins in both forms (`lo`, `hi`), the still copies' matrices, and the lists the motion starts from (vesicle places, dot offsets, glutamate places, sites, ion paths; arrays, or `extra` when short). **In `runtime.js`**: the materials with the same numbers (cut-away, opacities, two-sided), the motion (`update`), the pulse ring, small plain spheres (`SphereGeometry`, as `ampa` does), `InstancedLod` from `kit/instancedLod.js`, `pastelMaterial` from `kit/pastel.js`. The runtime and what it imports reach no generator (`kit/proteins.js`, `kit/blobs.js`, `kit/membrane.js`, `kit/tube.js`) and draw no random number.
   - `lathePair` (`kit/membrane.js`) makes geometry and materials together: the bake takes the geometry; the runtime repeats the materials. Do not weld away the cut-away's rims or the lathe's seam: look at them close up.
3. **The close-ups that follow the particles** (`HERO`: `na`, `mg`, `ves`): `build()` moves them onto particles that are drawn at the checked times, by calling `update`. The timeline is in the manifest now, so the bake works them out (healthy layer) and writes the numbers in. They must equal the old ones: write the old ones down first. The motion that the bake needs for this must be the same code as the runtime's, in one small file with no generator and no `engine/` import, not a copy.
4. `places/synapseAnchors.js` stays where it is and what it is (`levels/membrane/bake.js` and `levels/ampa/bake.js` import it; their hashes must not change). `SYNAPSE_ANCHOR` still comes from `places/dendriteAnchors.js`.
5. Texts, sources, labels, legend, regions, camera, limits, bounds and standard ids are copied word for word; parts in `src/knowledge/parts/synapse.json`, both layers' texts (see how `mitochondrion.json` holds its second text). **One text is a known fault, fix it**: the healthy spine's name is "Dendritic dendritic spine"; it must be "Dendritic spine". A part without a source stays without one; never invent an id.
6. The order of the places in the registry stays (dendrite, neuronCell, synapse, actionPotential, membrane, ampa): `levels/synapse/register.js`, as the dendrite has. `perf-11` does the same for `actionPotential` at the same time: in the shared files (`places/index.js`, `levels/index.js`, `levels/loader.test.js`, `places.test.js`, `knowledge.test.js`, `scripts/baseline-lib.mjs`, `xrefs.js`, `SPEC.md`, `docs/`) change only the lines your level needs, so that the merge is easy.
7. After this step and `perf-11` no level is built in the page, so a test that uses `synapse` as its example of such a level (`levels/loader.test.js`, `knowledge.test.js` line 117, `scripts/baseline.test.js`) takes a made-up place, not `actionPotential`.

## Files it may touch
`levels/synapse/` (new), `src/knowledge/parts/synapse.json` (new), `places/synapse.js` (goes), `places/synapse.lod.test.js` (moves to `levels/synapse/`), `places/index.js`, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `places.test.js`, `knowledge.test.js`, `places/startup.test.js`, `xrefs.js`, scripts that name the place (`scripts/baseline-lib.mjs` and its test, `scripts/explorer-detail-audit.mjs`), comments that name `places/synapse.js`, what `npm run knowledge` regenerates (the only change allowed there is the corrected name), `SPEC.md`, `docs/PLACES.md`, `docs/SCALES.md` where they list packaged levels, `plans/performance/instant-levels.md`. Not `kit/` (a small export or a split without a change of behaviour is fine: say it), not `engine/`, `places/actionPotential.js`, `levels/nucleosome/`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- It looks and moves the same: shots before and after at the default view of both layers and at the tour steps `fuse`, `depol`, `mg-out`, `camkii` and `uptake`, looked at; the largest pixel difference of each. The "before" server is a server of this branch's first commit, on your own port, **not** 5231.
- A test against a small committed sample made from the old build before it goes: per layer the parts and their order, the triangle counts, and the matrices of every moving set at five times (a hash or a thinned list, rounded).
- `update` at t = 0 equals t = 12, as `places.test.js` has it.
- Under 1.3 MB with its manifest (or say which mesh is the biggest and why it cannot be less); baked twice with the same hash; the other packages' hashes unchanged.
- From a rested `#dendrite` and a rested `#membrane`, phone setting: "Loading" or not, the longest block and the time to arrival; and the level opened by its own link; before and after in the same hour (one or two runs each).
- Label check of `synapse` at 1100x820 (all its layers and steps); related tests, `npm run build`.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Take timings only while you hold the heavy-job lock.
