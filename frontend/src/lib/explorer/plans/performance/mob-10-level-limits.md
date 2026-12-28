# Step mob-10: a limit per level in the full check

Part of [mobile-levels.md](mobile-levels.md), step 4 there: "A limit per level in the full check, so that a later step cannot make one slow again." Sibling steps at the same time: [perf-16](perf-16-branches-as-lines.md) and [mob-9](mob-9-nucleosome-first-build.md), which make `neuronCell`, `neuron` and `nucleosome` faster. Keep to your files.

## Goal
`npm run check:explorer` fails when a level gets heavier or slower on a phone than its limit, and says which level, which number and by how much. The phone layout check runs beside it.

## Numbers checked (28 December 2026)
- `scripts/perf-levels.mjs` measures each level at the phone setting on a production build under `vite preview`; its nothing-drawn part gives the open time, the longest block after opening, triangles and draw calls (the last two with drawing: check that `renderer.info` counts them with the draw calls emptied too, then no drawn run is needed). Shared parts: `scripts/perf-lib.mjs`.
- Targets (mobile-levels.md, "Targets"): open under 4 s, no block over 0.5 s after opening, drag 9 in 10 frames under 33 ms, no long task untouched. On 27 December 15 of 17 opened in under 4 s.
- The same block took 9.5 to 16 s on one day on these machines (`docs/CHECKS.md` 11): a bare limit in seconds would fail by chance.
- File sizes have limits already (`levels/packages.test.js`). `scripts/check-phone.mjs` takes about 7 minutes for all levels. A full check takes about 45 minutes with the labels of 7 places.

## What to build
1. `scripts/level-limits.json`: per level the limits of the counted numbers (triangles and draw calls at the default view) and of the timed ones, with one line of reason for each level that is over a target.
2. `scripts/check-level-limits.mjs [--only=a,b]`: serves the finished build itself (`vite preview` on a free port of its own, stopped by its own listener's PID at the end, also on a failure), measures, compares, prints one line per level, exit 1 on a failure. Counted numbers are exact: no retry, a small margin. Timed ones: measure a fixed piece of processor work in the same Chrome beside each level and scale by it, so that a slow machine does not fail; a level over its limit is measured twice more and the middle counts. Say how much the scaled times spread over at least 3 runs of 4 levels, and choose the margin from that.
3. `--write`: sets the counted limits from what it measures (with the margin); timed limits are written by hand. The coordinator runs it after the merges of this run.
4. In `scripts/check-explorer.mjs`, after `build`: a step `limits` (all 17 levels if it stays under about 6 minutes, else the counted numbers of all and the timed ones of `--only` plus the slowest four; say which and why) and, with `--browser`, a step `phone` (`check-phone.mjs` on the places of `--only`). Both can be left out with `--skip`.
5. `docs/CHECKS.md`: the two steps, how to raise a limit (with a reason, in the same commit as the change that needs it), and how long they take.

## Files it may touch
`scripts/check-level-limits.mjs`, its test, `scripts/level-limits.json`, `scripts/perf-levels.mjs` and `scripts/perf-lib.mjs` (only to share parts; their output stays the same), `scripts/check-explorer.mjs`, `docs/CHECKS.md`, this plan. No code of the explorer, no level, not `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- The pure parts (comparing, scaling, reading the limits, a level missing from the file) have tests.
- It passes on this branch's build; with one limit lowered by hand it fails and names the level and the number (show both outputs). `neuronCell`, `neuron` and `nucleosome` get limits that hold for today's code, marked to be lowered after this run's merges.
- No server, Chrome or listener is left after a pass, a failure and a Ctrl-C.
- eslint on the changed files, the scripts' own tests. No label check, no shots: nothing in the picture changes.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, push `main`, move the tracker or pull `main` in. The build and every Chrome run take the heavy-job lock; keep each command under about 5 minutes (two siblings wait for the same lock). Never touch ports 5173, 5198, 5203 or 5231.
