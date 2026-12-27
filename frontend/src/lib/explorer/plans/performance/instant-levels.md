# Every level ready to go

Owner, 24 December 2026 (chat): "Open in the body, but why does the brain and other levels have to be built in the browser? Why can't they be ready to go immediately? I'd like everything to feel as instant as possible."

## Goal
No level is built in the visitor's browser. Every level is made once, by the bake, and comes as a ready file; the levels next to the one on screen are already loaded when the visitor zooms.

## What is known (24 December 2026)
- **Nothing stops it.** Eight levels are baked packages (`body`, `hippocampus`, `mitochondrion`, `nucleus`, `chromatin`, `nucleosome`, `dna`, `transport`; 96 KB to 2.1 MB each). The other nine are older than the package format: the pilot (`plans/PLAN-explorer-packages.md`) moved one level and left "all other nine levels" for later. The recipe is in `SPEC.md`, "How to migrate a level".
- **Loading ahead exists, for packages only**: `engine/instances.js` `prefetch()` loads, builds and warms up the parent and the children of the level on screen while the page is idle, but skips a level without a package (`if (!registry.get(n).pkg) continue`).
- Measured in Node on the cloud machine (one run; the buffers as they are, not yet packed):

| Level | Build | Raw | gzip |
|---|---|---|---|
| `brain` | 1,503 ms | 15.6 MB | 4.0 MB |
| `neuron` | 550 ms | 8.6 MB | 2.8 MB |
| `neuronCell` | 693 ms, and about 1.4 s when the module loads | 18.5 MB | 8.5 MB (49,226 instances) |
| `neurons`, `dendrite`, `synapse`, `actionPotential`, `membrane`, `ampa` | not measured (they need the engine's context) | | |

  On the phone setting the brain's build is a block of about 7 s (`perf-1`).
- **What a package cannot take away**: the download the first time, the shaders compiled by the visitor's graphics chip, and the drawing itself. Loading ahead hides the first two.
- **The risk is size**: a phone should not download 8 MB to look inside a neuron. The package format packs positions and normals (meshopt, quantised), so the real size is known only after baking. Instances can be sent as a short recipe that the decoding worker unfolds.

## Steps (one small plan each, written when it starts)
1. `perf-2` and `perf-3` first: they clear the start for every level.
2. **`brain` as a package.** First, because it is the next zoom from the body. It fits this step to also drop `kit/brain.js` and `kit/body/` from the page's script. **Done** (`perf-4`, 25 Dec 2026: 854 KB and a 10.6 KB manifest; the zoom from a rested body starts with no "Loading" and no block from the brain's build; figures in `first-load.md`). Left over, shared by every level: the picking tree is built at the first ray (`kit/raycast.js`, about 0.6 s on the phone setting for the brain); building it with the loading ahead would hide it (step 5).
3. **`neurons` and `neuron`**, then **`neuronCell`** (the largest; its anchors are already data after `perf-3`). `neurons` and `neuron` are **done** (`perf-6`, 25 Dec 2026: 132 KB and 1.07 MB of data; figures in `first-load.md`). `neuronCell` is **done** (`perf-8`, 26 Dec 2026: 2.6 MB of data, under the 2.6 MB the plan accepted; no detail left out; figures in `first-load.md`). No place has a `prepare`; the engine's support for it went with `perf-13`.
4. **`dendrite`, `synapse`, `actionPotential`, `membrane`, `ampa`**, one or two a step. Several are moving scenes: the geometry is baked, the motion stays in `runtime.js`. `membrane` and `ampa` are **done** (`perf-7`, 26 Dec 2026: 188 KB and 99 KB, data and manifest; from a rested synapse, phone setting, both arrive in 0.66 to 0.68 s against 0.86 to 0.93 s before, the click no longer holds the page for about 0.2 s, and no "Loading" before or after; the longest block stays about 0.4 s, which is drawing). `dendrite` is **done** (`perf-9`, 26 Dec 2026: 43 KB of data and a 6.6 KB manifest; phone setting after 20 s of rest, two runs: from the synapse it arrives in 1.42 to 1.44 s against 2.00 to 2.05 s before, from the whole neuron in 0.93 to 0.95 s against 0.94 to 1.04 s; no "Loading" before or after; the longest block is about the same, which is drawing; opened by its own link it is slower, 3.3 to 3.4 s against 2.8 to 3.0 s, because the file must come first). `synapse` is **done** (`perf-10`, 26 Dec 2026: 690 KB of data and a 59 KB manifest; phone setting after 20 s of rest, two runs: from the dendrite it arrives in 1.53 to 1.60 s against 3.97 to 4.10 s before, longest block 1.10 to 1.13 s against 1.83 to 1.93 s; from the membrane in 1.43 s against 3.82 to 4.19 s, longest block 1.41 to 1.42 s against 1.60 to 1.77 s; no "Loading" before or after; opened by its own link the first frame comes at 5.6 to 5.8 s against 5.8 to 6.0 s; the page's script is 12 KB smaller, 6 KB compressed). `actionPotential` is **done** (`perf-11`, 26 Dec 2026: 160 KB of data and a 21 KB manifest, with the solved Hodgkin-Huxley cable in it, so the page no longer solves it; from a rested synapse, phone setting, the click no longer holds the page (0.8 to 1.4 s before), and with nothing drawn it arrives in 0.67 to 0.68 s against 1.44 to 1.58 s; drawn by the software renderer it arrives in 3.0 to 3.3 s against 2.1 to 2.2 s, because the level is ready at once and the frame that draws both levels is no longer skipped, as on a second visit before; opened by its own link about the same). So all 17 levels are packages.
5. **Loading ahead for the whole way down**: with every level a package, `prefetch()` covers all neighbours. **Done** in two steps. The package beside the script (`perf-12`, 27 Dec 2026), for whichever level the link names, not only the body: opened by their links, `neurons`, `neuron` and `dendrite` can be turned 0.9 to 1.1 s sooner on the phone setting; figures in `first-load.md`. The likeliest next level first, and nothing ahead of time when the visitor's browser asks to save data (`perf-13`, 27 Dec 2026), with the picking trees made ahead, one object an idle moment (`SPEC.md`, "Loading in the page").
6. A check that keeps it so: no level has a `build` in the page's script, and a size limit per package. **Done** (`perf-13`: `levels/packages.test.js`).

## Targets (first guess, to be set by step 2)
A zoom to a neighbour starts at once: no "Loading" and no block over 0.2 s on the phone setting, when the visitor has stayed on a level for a few seconds. A package under 2.5 MB, or the plan of its step says why not.

## Rules
- Each level looks the same as before (before and after shots) and the generators keep the same seeds in the same order.
- `mobile-levels.md` measures the levels: use its numbers to order steps 3 and 4 if they are there first.
