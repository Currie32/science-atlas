# Step mob-1: how every level does at a phone setting

Step 1 of [mobile-levels.md](mobile-levels.md) (owner, 24 Dec 2026: "Some levels are too slow and basically unusable on mobile"). The owner did not name the levels: this step finds them. It changes no level and nothing a visitor sees.

## Goal
One table of all 17 levels at the phone setting, ranked worst first, with the likely cause of each bad one, so that the next steps can be planned from numbers.

## Numbers checked (25 December 2026)
- `scripts/perf-load.mjs --profile=phone` (412x915 at 2 pixels a point, processor slowed 4 times, 9 Mbit/s) opens any level with `--place=<id>` and gives first frame, time to turnable, blocks over 0.2 s and bytes. It has no triangles, draw calls, memory or frame time yet. `--no-draw` takes the software renderer's drawing away, which a real phone does not pay.
- The engine's hooks: `window.__explorer.info()`, `.detail()`, `.setCamera()`, `.getState()`. `engine/detail.js` gives everyone 3,000,000 triangles and 300 draw calls; `?detail=low` gives 400,000 and 100.
- Five levels take under 0.3 s each to build in Node (`membrane` 148 ms, `ampa` 35, `dendrite` 7, `actionPotential` 170, `synapse` 277); `neurons` and `neuron` are ready files since `perf-6` (in this branch). `membrane`, `ampa` (`perf-7`) and `neuronCell` (`perf-8`) are being made ready files on sibling branches now: mark those three rows "measured before perf-7 / perf-8".
- The cloud has no graphics chip: frame times only rank the levels. Triangles, draw calls, shaded pixels, texture and buffer sizes and the blocks with `--no-draw` say more about a phone.

## State of the branch (26 December 2026)
Parts written by an earlier agent and pushed: `scripts/perf-lib.mjs`, `scripts/perf-levels.mjs` and its test. `main` of 26 December is merged in. They are not reviewed: read them against "What to build" first, fix what is wrong, then measure. Nothing is measured yet, and the docs (points 4 to 6 and the line in `docs/CHECKS.md`) are not written.

## What to build
1. `scripts/perf-levels.mjs` (reuse `perf-load.mjs`'s exported parts; if it needs its browser code, move that to a shared `perf-lib.mjs` without changing what `perf-load` prints). For each level, at the phone setting on a production build: time to turnable and longest block (drawn and `--no-draw`), bytes, triangles and draw calls of a drawn frame (`renderer.info`) at the default view and at the nearest view its tour uses, geometry and texture memory, JS heap after opening, the middle frame time over about 20 frames while the camera turns, with the pixel ratio held still. One level a browser. `--only=a,b`, a markdown table on the screen, the full data in `<checks>/perf-levels/`. A line in `docs/CHECKS.md`.
2. Each run in parts of a few levels, so no single command runs for more than about 10 minutes, and a level that hangs is written as such and does not stop the rest.
3. A walk through all levels in one page (the zoom chain down and up once): does memory come back, is the WebGL context lost.
4. The table, the ranking and one line of cause for each of the worst five go in `mobile-levels.md` under "Step 1 (measured)", with how it was measured and what the setting cannot say. Take a processor profile (`--cpu`) only for the worst two. If a cause is not clear, write that.
5. A checklist for the owner, at most eight lines, of what to look at on a real phone (links such as `https://science-atlas-32.web.app/#synapse`, what to do, what is good and what is bad), in the same file.
6. Set the targets of `mobile-levels.md` from the numbers, or say why they cannot be set, and propose the next two or three steps in order (do not write their plans).

## Files it may touch
`scripts/perf-levels.mjs` (new) and its test, `scripts/perf-load.mjs` and its test (only the move to a shared file), `scripts/perf-lib.mjs` (new), `package.json` (one script line, if useful; no dependency), `docs/CHECKS.md`, `plans/performance/mobile-levels.md`. No file of the engine, the kit, a level or a place; if a number needs a new hook, say so and leave it out.

## Acceptance
- All 17 levels have a row; each number is from the run it is said to be from; two levels measured twice, with the spread given.
- `perf-load.mjs` prints what it printed before (one run of `#body` before and after the move).
- Tests of the pure parts, eslint and the scripts' own tests pass.
- The report says plainly which levels are likely unusable on a phone and which numbers would be needed to be sure.

## Rules
The brief rules (the explorer-step agent type has them). Another two steps use the heavy-job lock on this machine; nothing else heavy runs while yours holds it, so timings are fair, but check the load average before each part. Push the branch after every working part; do not merge, do not push `main`, do not move the tracker.
