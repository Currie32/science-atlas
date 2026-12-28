# Step perf-16: the neuron's branches as lines, swept by the decoder

Part of [mobile-levels.md](mobile-levels.md) (target: a level opens in under 4 s with nothing drawn). Follows [perf-15](perf-15-smaller-files.md), "Tubes along sent lines elsewhere". Sibling steps at the same time: [mob-9](mob-9-nucleosome-first-build.md) (`kit/impostor.js`, `levels/nucleosome/runtime.js`) and [mob-10](mob-10-level-limits.md) (scripts). Keep to your files.

## Goal
`neuronCell` ("Inside a neuron") and `neuron` ("A whole neuron") send their branch tubes as the lines they grow from; the decode worker sweeps them. The same picture, about 0.5 MB less to download in each.

## Numbers checked (28 December 2026, read in the code at `b29b9b1d`)
- `neuronCell` is 2.47 MB (data) and opens in 5.06 s on the live site at the phone setting (27 Dec); at 9 Mbit/s 0.56 MB is about 0.5 s. `neuron` is 1.07 MB.
- The meshes `apical`, `oblique`, `tuft`, `basal`, `ais`, `axon` with `aR`, `aShade`, `aFade` pack to about 610 kB in each package; `branch.P` and `branch.R` (48 kB) are sent already, with `extra.branchN` (perf-15, "As built").
- The rule is in `kit/neuronMesh.js`: `addTube` (8, 10 or 14 sides by the radius at the first ring, `radialMin`, rings before `sdfEnd` drawn at 0.8 of their radius, a two-ring cap, `fade` along the axon's last 80 rings), `addSphere` (an icosahedron at a forked end), `dendriteGeometries`, `axonGeometries`; the frames are `frames(b)` in `kit/pyramidal.js`. `neuronCell` uses `trim: true`, `neuron` does not.

## What to build
1. **A pure sweep** beside `levels/sweep.js` (or in it): no three.js, no DOM, no generator. From the lines, radii and a small recipe per mesh (a list of pieces: branch, first and last ring, sides, `sdfEnd`, cap, fade range, end ball) it gives position, normal, index, `aR`, `aShade`, `aFade`. The recipe is made in the bake from the same functions that decide it today, so the rule has one home: have `kit/neuronMesh.js` build its own geometry through the pure sweep, or hold the two against each other in a test. Say which you chose.
2. **The codec** in `levels/format.js` and `levels/bake.js`, named in the format's comment and in `SPEC.md`, "Level packages". The recipe goes in the manifest as compactly as is sensible. Raise `FORMAT` if an old page could misread a new file.
3. **The lines are packed**, so the swept tubes hang on decoded points. What touches the tubes must still fit them: the soma's edge where the branches leave it, the cut line `rim` (made from the exact geometry in `neuronCell`), the spines' feet, the picking spans. Measure the largest move of a vertex against today's decoded mesh, in micrometres and as a share of the local radius; if it can be seen, send `branch.P` finer rather than accept a gap.
4. Constant attributes stay constant (`extra.constants`); both runtimes take the three attributes as they do now where possible.
5. New size limits in `levels/packages.test.js`: the new sizes and about a tenth more.
6. **If time is left**, the first drawn frame of `neuronCell` (0.8 s of shaders at the phone setting): only find out which materials compile in it and write that here. Do not change it.

## Files it may touch
`levels/sweep.js` or a new module beside it, its test, `levels/format.js`, `levels/bake.js`, `levels/neuron/{bake,runtime}.js`, `levels/neuronCell/{bake,runtime}.js`, their tests, `kit/neuronMesh.js` (only to share the rule), `levels/packageChecks.js` if a guard must know the new module, `levels/levels.json` (by the bake), `levels/packages.test.js`, "Level packages" in `SPEC.md`, this plan. Not `kit/impostor.js`, `levels/nucleosome/`, `levels/loader.js`, `tracker.json`, `docs/LOOSE-ENDS.md`.

## Acceptance
- Data size: `neuronCell` under 2.0 MB, `neuron` under 0.65 MB. A table before and after.
- **The same pictures.** Default view and every tour step of both levels, `STILL=1`, `main`'s server (5231) against yours, `shoot-steps.mjs diff`: the largest share of changed pixels, and look yourself at each pair over 0.1 %. Close views of a stem leaving the soma, a fork, a branch tip and the axon's faded end.
- The decode time in the worker for `neuronCell` before and after: not longer.
- Phone setting, nothing drawn, opened by the link, production builds of the branch's first commit and its last in turn, 3 runs each under one lock: `neuronCell` at least 0.3 s sooner, `neuron` not later.
- A second bake gives the same hashes. Related tests, eslint on the changed files, `npm run build`, the label check of `neuronCell` and `neuron` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Bake in your worktree only; never in the main checkout. Push the branch after every working part; do not merge, push `main`, move the tracker or pull `main` in. Timings only while you hold the heavy-job lock; keep each command under about 5 minutes (two siblings wait for the same lock).
