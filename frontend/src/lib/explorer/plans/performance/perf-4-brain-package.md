# Step perf-4: the brain is a ready file

Step 2 of [instant-levels.md](instant-levels.md). After `perf-2` is merged (both edit `places/brain.js`). It can run beside `perf-3` if this step leaves `neuron*.js` and the module-load counter test alone.

## Why
The brain is the next zoom from the body, and it is built in the visitor's browser: 1.3 to 1.5 s in Node, a block of about 7 s on the phone setting. As a package it is loaded, decoded in a worker and warmed up while the visitor looks at the body (`engine/instances.js` `prefetch`), and its generators leave the page's script.

## Numbers checked (24 December 2026, on `main` at `169bc51`)
The brain's `detail: 'high'` geometry through the format's own packer (`encodePackage`, vertices welded by position, normal and colour): **851 KB**, plus a 7 KB manifest. No loss of detail is needed.

| Mesh | Vertices | Welded | Triangles | Packed |
|---|---|---|---|---|
| frontal | 90,909 | 15,575 | 30,303 | 137 KB |
| parietal | 70,998 | 12,647 | 23,666 | 115 KB |
| temporal | 147,876 | 25,199 | 49,292 | 217 KB |
| occipital | 60,027 | 10,483 | 20,009 | 93 KB |
| cerebellum | 13,231 | 13,103 | 25,800 | 102 KB |
| brainstem | 17,026 | 17,026 | 33,824 | 115 KB |
| hippocampus | 5,939 | 5,939 | 11,662 | 53 KB |
| entorhinal | 1,562 | 1,562 | 3,120 | 15 KB |
| lateral and central sulcus | 366 | 366 | 480 | 2 KB |

(Script: `checks/research/legs/pack.mjs <frontend>`, 10 s.) The temporal lobe's alpha per vertex (`temporalAlphas`) goes in as an array, as the body's bake does, or in the colours.

## What to build
1. `levels/brain/bake.js`, `runtime.js` and `src/knowledge/parts/brain.json` by the recipe in `SPEC.md`, "How to migrate a level" (read that section and `levels/hippocampus/`). The texts, sources, standard ids, labels, legend and camera are copied word for word; the materials of `places/brain.js` move to the runtime unchanged.
2. `places/brain.js` goes. Its re-exports (`HEMI_CM_PER_UNIT`, `HIPPO`, `insideSmooth`, `lobeAt`) are imported from `kit/brain.js` by whoever uses them.
3. The anchor in the body: computed by the bake (`brainAnchor`), so the page needs neither `kit/brain.js` nor `kit/body/`. Check the built files for both by a name only they hold; if something else still pulls them in, say what.
4. The order of the places in the registry stays as it was, if anything depends on it (`places/index.js`).
5. The tests move with it: the snapshot (its hashes change, because the package welds and quantises; prove the look instead: same triangle counts, every vertex within the quantising step of the generator's, same materials and parts), the widths, `places.test.js`.

## Files it may touch
`levels/brain/` (new), `src/knowledge/parts/brain.json` (new), `places/brain.js` and its two tests, `places/index.js`, `xrefs.js`, `levels/levels.json`, the tests and scripts that name `places/brain.js` (`scripts/baseline-lib.mjs`, `scripts/baseline.test.js`), what `npm run knowledge` regenerates (must not change in content), `SPEC.md` and `docs/PLACES.md` where they list the packaged levels, `plans/performance/first-load.md` and `instant-levels.md` (the new rows).

## Acceptance
- The brain looks the same: before and after shots of its steps and of the arrival from the body (`docs/CHECKS.md`, sections 8 and 9), looked at.
- The package under 1 MB, baked twice with the same hash; the other packages' hashes unchanged.
- `perf-load.mjs`, phone and laptop, `main` and the step in the same hour: `#body` and `#brain`, time to turnable, longest block, and the script's size.
- From `#body`, after a few seconds of rest, the zoom to the brain starts with no "Loading" and no block over 0.2 s from building (say what is left: shaders, drawing).
- Label checks of `body`, `brain` and `hippocampus` at 1100x820; `npm run build` passes.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker.
