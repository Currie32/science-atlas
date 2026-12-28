# Step mob-9: the nucleosome's first build without a long block

Part of [mobile-levels.md](mobile-levels.md) (target: a level opens in under 4 s with nothing drawn). Sibling steps at the same time: [perf-16](perf-16-branches-as-lines.md) (`levels/sweep.js`, `format.js`, the neuron levels) and [mob-10](mob-10-level-limits.md) (scripts). Keep to your files.

## Goal
"The nucleosome" opens in under 4 s at the phone setting with nothing drawn (4.6 to 4.9 s on 27 December, middle of 3 runs), by removing most of the one block of 1.7 s in its first build. The same picture.

## Numbers checked (28 December 2026, read in the code at `b29b9b1d`; nothing timed)
- `createImpostorSpheres` (`kit/impostor.js`) runs, for every sphere of `count`: `C.set` and `setColorAt`, the `aAo` value, the radius, and in `update()` `makeScale`, `setPosition`, `setMatrixAt`.
- `levels/nucleosome/runtime.js` calls it with whole stores that are empty at the start: the coarse beads (`CAP` = baked copies + 560 tile copies, 538 spheres each: about 337,000), the atom slots (`SLOT_CAP` 120 x 6,687: about 802,000), the tails (120 x 268: about 32,000), the link atoms (at least 120,000). About **1.29 million** spheres, against some 14,000 of the nucleosome itself; every one of those empty places is written again by its own writer (`writeBeads`, `put`) before it is drawn.
- `colorsOf` makes one `THREE.Color` per atom from an array that is already the linear rgb the attribute wants.

These loops are the suspect, not a proof: **profile first** (`perf-load.mjs --place=nucleosome --cpu --no-draw` on a build with source maps) and write the block's shares here. If the profile says something else, follow the profile within your files.

## What to build
1. An empty store is made without a loop per sphere: an option of `createImpostorSpheres` (say `blank: true`: nothing drawn, radius 0, white, open) that fills typed arrays in one call or leaves the zeros where every writer writes the value itself. Check what each writer in the nucleosome does write (the matrix's last number, `aAo`, colour) so that nothing is drawn from a value never set.
2. Colours may be given as a flat `Float32Array` of linear rgb, copied in one go; `colorsOf` goes.
3. `update()` and the first fill write the arrays directly instead of through `Matrix4`.
4. What is left of the block after that, by the profile: move it only if it is simple and within these files (for example, a store made at the first use; the arrays' memory is then also not taken before it is needed). Do not cut the number of copies or the detail.

Keep in mind: `kit/impostor.js` holds the rule of `mob-8` (no accessor on a single three.js object that closes over a scene) and the picking blocks' marks (`stale`, `all`, `named`): an empty store must still make its blocks right at the first ray after a writer named a range.

## Files it may touch
`kit/impostor.js`, `levels/nucleosome/runtime.js`, `levels/dna/runtime.js` (only the call), their tests, this plan. Not `kit/rayblocks.js`, `levels/sweep.js`, `levels/format.js`, `levels/bake.js`, any bake file, scripts, `tracker.json`, `docs/LOOSE-ENDS.md`.

## Acceptance
- Phone setting, nothing drawn, opened by the link, production builds of the branch's first commit and its last in turn, 3 runs each under one lock: `nucleosome` under 4 s, or say what the rest is by a profile; its longest block before and after. `dna` not later.
- `perf-levels.mjs --drag --only=nucleosome`: still 9 frames in 10 under 33 ms and no long task untouched.
- The same picture: the default view and every tour step of `nucleosome` and `dna`, `STILL=1`, `main`'s server (5231) against yours, `shoot-steps.mjs diff`; the default view of `nucleosome` differs by up to 0.17 % against itself (perf-15). Look at each pair over 0.2 %.
- Tests: an empty store equals one made the old way in everything a writer does not write; a ray hits a sphere written into an empty store; flat colours equal the same colours given one by one. Existing impostor and nucleosome tests pass unchanged. Memory after leaving the level still comes back (body, nucleosome, body: about 14 MB of arrays at the end).
- Related tests, eslint on the changed files, `npm run build`, the label check of `nucleosome` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). No bake should be needed; if an input hash says otherwise, bake in your worktree only. Push the branch after every working part; do not merge, push `main`, move the tracker or pull `main` in. Timings only while you hold the heavy-job lock; keep each command under about 5 minutes (two siblings wait for the same lock).

## Results (28 December 2026)
Phone setting, nothing drawn, opened by the link, production builds of `4a171913` (the branch's first commit) and of this step, in turn under one lock, 3 runs each (middle of 3; all three runs in brackets). Faster machine than the one of 27 December.

| | before | after |
|---|---|---|
| `nucleosome` can be turned | 4.27 s (4.37, 4.27, 4.15) | 3.36 s (3.37, 3.36, 3.33) |
| `nucleosome` longest block | 1.44 s (1.62, 1.41, 1.44) | 0.75 s (0.74, 0.76, 0.75) |
| `dna` can be turned | 2.25 s (2.26, 2.20, 2.25) | 2.16 s (2.15, 2.19, 2.16) |
| `dna`, the block when `nucleosome` is built ahead of time (at about 3.3 s) | 0.92 to 1.36 s | none over 0.30 s |

**The block, before (profile, source maps, 1.44 s).** `createImpostorSpheres` 701 ms (49 %): the matrix of each sphere through `Matrix4` 241 ms, the colour of each through `setHex` (sRGB to linear) 220 ms, its own loops 150 ms. The environment map's shaders 270 ms. The rest of the level's `build` 200 ms. The suspicion above was right.

**What is left (profile, after).** Two blocks. The build, 0.59 s: the environment map 235 ms, the level's build 160 ms (`createImpostorSpheres` 63 ms). The first drawn frame, 0.81 s (now the longest): the instance buffers at their full capacity sent to the graphics chip (`createBuffer`, about 105 MB) 215 ms, shader programs about 150 ms, three.js's own bounding sphere of each sphere set (one matrix at a time, for the drawing order) 97 ms. Two ways on, neither taken: buffers sized to what is used (three.js cannot grow one in place), and a cheaper `computeBoundingSphere` on the sphere sets (it must give the same spheres: faded parts are sorted by them).

**Same as before.** `--drag`: 17 / 17 / 50 ms (middle / 9 in 10 / longest), no long task untouched, both builds. Typed arrays body, nucleosome, body: 11.4, 137.3, 11.6 MB, both builds. Pictures (`main`'s dev server against this step's, 1100x820, `STILL=1`): the default view and all steps of `nucleosome` 0.000 % at both detail budgets; `dna` 0.000 %, step 4 0.022 %.

**What was built.** `blank: true` (every matrix zero, its last number too: each writer of the nucleosome writes it, and nothing inside `mesh.count` is unwritten; the picking starts with no box and makes those of the named ranges); flat linear colours copied in one call (`colorsOf` gone); `update()` and the first fill write the arrays directly.
