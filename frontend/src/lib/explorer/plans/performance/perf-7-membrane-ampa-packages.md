# Step perf-7: "The cell membrane" and "AMPA receptor" are ready files

Step 4 (first half) of [instant-levels.md](instant-levels.md). The branch starts from `main` of 26 December 2026, which holds `perf-6`, `syn-labels` and `glow-1`; read `levels/neurons/` and `levels/neuron/` as the newest examples. `synapse`, `actionPotential` and `dendrite` are other steps. A sibling step (`perf-8`) moves `neuronCell` at the same time in another worktree: keep your changes to the shared lists (`levels/index.js`, `places/index.js`, tests, `SPEC.md`) to your own lines.

## Why
Both levels are built in the visitor's browser, so `engine/instances.js` `prefetch` skips them and a visitor who zooms in from the synapse waits. As packages they are decoded in a worker and warmed up while the visitor looks at the synapse.

## Numbers checked (25 December 2026, on `ab9f978`, Node on the cloud machine)
Scripts: `.claude/worktrees/checks/research/perf-7/pack.mjs` and `size.mjs` (run with `node_modules/.bin/vite-node` from `frontend/`).

| | Build | Geometries | Vertices, as built and welded | Triangles drawn | Instances | Packed, geometry only |
|---|---|---|---|---|---|---|
| `membrane` | 148 ms | 18 | 48,802, 16,246 | 415,908 | 2,713 | 148 KB |
| `ampa` | 35 ms | 33 (two forms for each receptor part) | 11,991, 6,509 | 158,892 | 1,364 | 65 KB |

Neither build is large in Node (a phone is several times slower): the gain is mostly that they can be loaded ahead. The lipids, water and sugar chains move by a formula of the loop time with a few random numbers for each: those numbers go in arrays, not in matrices for each frame.

## What to build
Two parts, each committed and pushed when it works. By the recipe in `SPEC.md`, "How to migrate a level".

**Part 1: `membrane`** (`levels/membrane/`, `src/knowledge/parts/membrane.json`).
1. The bake makes the lipid sites, the choice of lipid at each, the flipping lipid, the gangliosides, the places of the sugar chains on the proteins and the water, with the seed the engine hands to `build` (`createRng('membrane')`; check it in `engine/instances.js`) and the same draws in the same order. The runtime uses no random numbers.
2. What a molecule needs for its motion (x, z, leaflet, kind, `psi`, the phases, `kj`, `kt`, `calm`; the water's and sugar chains' own numbers) goes in as arrays. Whole numbers of cycles (`kj`, `kt`, `k`, `kr`) must come back exact: the loop has no seam only then. Head tints as an array or worked out in the runtime from `hash01`.
3. The geometry (tails, cholesterol, water, sugar chains, the three proteins, the bracket) is baked, welded by position, normal and colour.
4. The motion (`update`) moves to the runtime unchanged.

**Part 2: `ampa`** (`levels/ampa/`, `src/knowledge/parts/ampa.json`).
1. Both forms of every receptor part are baked (`lo`, `hi`); the detail group, its distances and `apply` stay in the runtime and give the same switch distances (`ampaPartFeature` comes from the bake through `extra`).
2. The linkers (`TubeSet`), the ion paths, the panel, `models/ampa.js`, `anchorOk` and `anchorPenalty` stay in the runtime. The constants of `kit/ampaParts.js` that the motion needs (`HINGE`, `LINKER_FROM`, `M3_*`, `SITE`, `CLAM_PIVOT`, `TARP_AT`, colours) must reach it without the generators: move them to a small file of their own that `ampaParts.js` re-exports, or put them in `extra`.

**Both**
- `MEMBRANE_ANCHOR` and `AMPA_ANCHOR` stay where they are (`places/synapse.js`), but a bake must not import a place that registers itself: move the two constants (and what they are made from) to a file with no generator and re-export them from `synapse.js`. In `places/synapse.js` touch only the lines of these constants.
- Texts, sources, labels, legend, regions, camera, limits, bounds and standard ids are copied word for word; a source must have an id in `sources.json` (search it; if a citation has none, stop at that item, keep the text as it is and say so; never invent an id). The order of the places in the registry stays the same.

## Files it may touch
`levels/membrane/`, `levels/ampa/` (new), their two part files in `src/knowledge/parts/` (new), `places/membrane.js`, `places/ampa.js` (go), `places/ampa.lod.test.js` (moves to `levels/ampa/`), `places/synapse.js` (the anchors' lines only), `places/index.js`, `kit/ampaParts.js` and at most two new small files, `levels/index.js`, `levels/levels.json`, `levels/loader.test.js`, `xrefs.js`, `places.test.js`, `knowledge.test.js`, `places/startup.test.js`, scripts that name the two places (`scripts/baseline-lib.mjs` and its test, `scripts/explorer-detail-audit.mjs`), what `npm run knowledge` regenerates (its content must not change), `SPEC.md`, `docs/PLACES.md`, `docs/SCALES.md` where they list the packaged levels or the anchors, `plans/performance/instant-levels.md`. Not `tracker.json`, not `docs/LOOSE-ENDS.md`.

## Acceptance
- Both look the same at every step: shots before and after, looked at. The "before" server is a dev server or production build of this branch's first commit (the one that adds this plan), **not** port 5231. Say the largest pixel difference.
- Tests that prove it: the matrices of every moving set at five times of the loop within the format's rounding of the old build's (keep the old numbers as a small committed sample made before `places/` goes), and at t = 0 and t = the loop's length the same; same triangle counts, parts and order; the AMPA detail group switches at the same distances.
- `membrane` under 250 KB, `ampa` under 120 KB; each baked twice with the same hash; the other packages' hashes unchanged.
- The runtimes and what they import reach no generator (`kit/proteins.js`, `kit/lipids.js`, the generators of `kit/ampaParts.js`). `places/synapse.js` still brings `kit/proteins.js` into the page's script: say so, do not chase it.
- The click from `#synapse` to each of the two after 20 s of rest, phone setting: is there a "Loading", the longest block, the time to arrival; before and after in the same hour.
- Label checks of `synapse`, `membrane` and `ampa` at 1100x820 (the synapse passed on `main`, 25 Dec 2026); `npm run build` passes; `npm run knowledge` leaves its files unchanged.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. A sibling step measures phone timings under the heavy-job lock: take your own timings only while you hold the lock.
