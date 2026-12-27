# Step perf-15: smaller level files

Part of [mobile-levels.md](mobile-levels.md) (target: a level opens in under 4 s with nothing drawn). Sibling steps at the same time: [perf-14](perf-14-trees-in-worker.md) (`kit/raycast.js`, `levels/loader.js`, the workers) and [mob-7](mob-7-phone-layout.md) (the page's layout, bounds and default views). Keep to your files.

## Why
On the phone setting (9 Mbit/s) the file is the longest wait of the two slowest levels: `neuronCell` 2.61 MB (2.3 s), `hippocampus` 2.12 MB (1.9 s). Two things in them are waste.

## Numbers checked (27 December 2026, `fa8f0fef`)
- **Positions carry an exponent for every number** (`encExp` in `levels/bake.js`, `'Separate'`, 16 bits): precision that grows without need toward the origin, and noise that does not pack. Trial in Node, every `*.position` buffer encoded again with one exponent for the whole component (`'SharedComponent'`), so that the step is the short edges' length (10th percentile of the mesh's edges) divided by 256 or by 64; whole file after deflate:

  | Level | now, kB | /256 | /64 |
  |---|---|---|---|
  | neuronCell | 2,613 | 2,515 | 2,359 |
  | hippocampus | 2,119 | 2,005 | 1,866 |
  | neuron | 1,120 | 1,093 | 1,001 |
  | brain | 875 | 792 | 724 |
  | mitochondrion | 824 | 724 | 663 |
  | nucleus | 870 | 820 | 792 |
  | synapse | 690 | 612 | 573 |
  | body | 378 | 352 | 337 |

  The decoder needs no change (the filter's exponents are in the data). Trial script: `.claude/worktrees/checks/research/run-1227b/grid.mjs` in the main checkout (`npx -y node@22 <path> 64 [level]`).
- **The hippocampus sends its fibres twice.** `fibre:perforant`, `mossy`, `schaffer` and `ca1sub` are thin tubes (radius 0.0105, 4 sides, 90 points a fibre; 183,600 vertices) swept along centre lines, and the centre lines are in the package too (`fibreSamples:*`). The tubes' positions and normals pack to about 1.05 MB, half of the file; the centre lines to about 0.05 MB.

## What to build
1. **Fibres as a recipe.** The package holds only the centre lines and `{ radius, sides }`; the decoding side (`decodeData` in `levels/format.js`, so it runs in the decode worker) unfolds each into the same position, normal and index buffers, by the same rule as `tubeGeometry(pts, 0.0105, 4, false)`. Name the new kind of buffer in the format's comment and in `SPEC.md`, "Level packages". `kit/tube.js` imports three.js, and the worker and the page's level code must not get it: write the sweep as a small pure module that both `tubeGeometry`'s test and `format.js` can be held against (a test: the unfolded tubes equal `tubeGeometry`'s within the packing's error). Look for other meshes that are tubes along sent lines (`neuronCell`, `neuron`, `transport`): change none, but list what they would save.
2. **One grid per mesh** for `*.position`: choose the step by the mesh's short edges as in the trial. The rule must also hold for thin or tiny parts in a large mesh, two meshes that share an edge or lie on each other (envelope inner and outer, a cut face on its wall, layers a hair apart that must not start to flicker or cross), and moving parts. Start from /256; go to /64 only where the pictures and the smallest gap between layers allow it (say how you measured the gap). Arrays (`arr:*`) stay as they are unless one is clearly a plain position list and worth over 30 kB.
3. The format's number: a page of the old build must refuse the new files or read them rightly, and the other way round (`checkManifest`; hashes in `levels.json` already pin them). Say which holds.
4. New limits in `levels/packages.test.js`: the new sizes and about a tenth more.

## Files it may touch
`levels/bake.js`, `levels/format.js`, a new small module beside them for the sweep, `levels/hippocampus/bake.js` and `runtime.js` (only what the recipe needs), `levels/levels.json` (by the bake), `levels/packages.test.js`, tests of these, "Level packages" in `SPEC.md`, this plan and a short "Step perf-15" part at the end of `first-load.md` (perf-14 adds one too: put yours after it when merging is easy, never edit theirs). Not `levels/loader.js`, `levels/decodeWorker.js`, `kit/raycast.js`, any camera or `fitWidth` of a place, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- Sizes, a table of all 17 before and after. `hippocampus` under 1.15 MB, `neuronCell` under 2.55 MB (less with /64 where it is safe).
- **The same pictures.** For every level whose file changed: the default view and the closest tour view, `STILL=1`, before (server of the main checkout, 5231, or a production build of `main`) and after, compared with `shoot-steps.mjs diff`; say the largest share of changed pixels and look at each pair over 0.1 %. Look yourself for flicker or crossing where two layers lie close: the nucleus's envelope, the mitochondrion's membranes, the neuron's outer face and lining, the skin.
- The bake's time does not grow by more than a tenth; a second bake gives the same hashes.
- Phone setting, nothing drawn, opened by the link, production builds of this branch's first commit and its last in turn (3 runs each, under one lock): `hippocampus` at least 0.6 s sooner, `neuronCell` not later. Say the decode time in the worker before and after for the hippocampus.
- Related tests, eslint on the changed files, `npm run build`, the label check of `hippocampus` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Bake in your worktree only what you changed; do not bake in the main checkout. Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Timings only while you hold the heavy-job lock; keep each command short (under about 5 minutes), and run what does not need the lock side by side.
