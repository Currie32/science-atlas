# Every level works on a phone

Owner, 24 December 2026 (chat): "Some levels are too slow and basically unusable on mobile. Add fixing this to the plan." It goes at the top of the queue (after `plans/context/`, owner, the same day), right after the first load (`first-load.md`), before the realism loop.

## Goal
Every one of the 17 levels opens and turns smoothly on an ordinary phone. The owner did not name the slow levels, so step 1 finds them.

## What is known (read in the code, 24 Dec 2026; no level was timed)
- **A phone gets a laptop's budget.** `engine/detail.js`: `LAPTOP_BUDGET` is 3,000,000 triangles and 300 draw calls for everyone; the only smaller one (400,000 and 100) is for our software check (`?detail=low`) and is not offered to users.
- **Levels built in the browser** on the phone's own processor (26 December): `dendrite`, `synapse`, `actionPotential`, `membrane`, `ampa`, `neuronCell`; `perf-7` and `perf-8` make the last three ready files. The other 11 already come as baked packages (`docs/PLACES.md`).
- **The one thing that adapts** is the sharpness of the picture (`engine.js`, `tuneQuality`: from 2 down to 0.75 pixels per point when frames are slow). It does not cut triangles, draw calls or shader work.
- The body's skin shader got 10 to 25 % slower in software rendering with 6s50 (`docs/LOOSE-ENDS.md`).

## Steps (one small plan each, written when it starts)
1. **Measure all levels.** With `perf-1`'s script at the phone setting, one table for all 17: time to open, longest block, triangles, draw calls, memory, frame time. Rank them. The cloud has no real graphics chip, so frame times only rank the levels; a short list of what to look at on a real phone goes to the owner as one checklist.
2. **A phone budget**: the engine chooses a budget from the device and from the measured frame time, and lowers it (triangles, draw calls, far forms sooner) before it blurs the picture. What is near the camera keeps its full detail as far as the budget allows.
3. **The worst levels, one step each, worst first**: baked packages instead of building in the browser (all nine: [instant-levels.md](instant-levels.md)), building in a worker, fewer draw calls, cheaper shaders, less memory.
4. **A limit per level** in the full check, so that a later step cannot make one slow again.

## Step 1 (measured), 26 December 2026
All 17 levels, `scripts/perf-levels.mjs` on a production build of `main` of 26 December, at the phone setting (412x915 at 2 pixels a point, processor 4 times slower, 9 Mbit/s, cache off), one level a fresh headless Chrome on a 4-core cloud machine holding the heavy-job lock (load 0.7 to 2.4). Rows marked * were measured before `perf-7` / `perf-8`, which change them. Per level: a run with the drawing (software) and one with the draw calls emptied ("nothing drawn": what the processor and network cost alone), both with the motion paused (`?still`); a `--drag` run (motion on, nothing drawn, one finger dragged left and right for 5 s); one `--walk` through all levels in one page. Full data and pictures of each level: `.claude/worktrees/checks/perf-levels/` on the machine that ran it (not committed).

**The order** is a judgement from two things: 1 and 2 are over the targets in use, with nothing drawn; 3 to 5 cost the most to draw (software frame time, which only ranks).

| # | Level | Open, s: drawn / nothing drawn | Longest block after first frame, s (nothing drawn) | Downloaded MB, own | Triangles k: default / tour | Draw calls: default / tour | GPU MB: geometry + textures + targets | JS arrays MB |
|---|---|---|---|---|---|---|---|---|
| 1 | nucleosome | 23.2 / 8.7 | 1.0 | 1.5 | 2226 / 3191 | 19 / 26 | 107 + 0.1 + 101 | 139 |
| 2 | neuronCell * | 27.4 / 7.5 | 0.1 | 0.7 | 1602 / 1760 | 52 / 43 | 18 + 0.1 + 101 | 61 |
| 3 | nucleus | 28.7 / 3.7 | 0.3 | 1.5 | 242 / 352 | 15 / 17 | 1.7 + 5.4 + 101 | 16 |
| 4 | mitochondrion | 13.8 / 3.8 | 0.4 | 1.5 | 771 / 3280 | 17 / 17 | 4.9 + 0.0 + 16 | 12 |
| 5 | actionPotential | 22.4 / 2.9 | 0.0 | 0.6 | 590 / 670 | 25 / 18 | 1.1 + 0.0 + 16 | 5.1 |
| 6 | chromatin | 13.8 / 3.3 | 0.8 | 1.2 | 493 / 762 | 116 / 66 | 2.2 + 0.1 + 101 | 145 |
| 7 | hippocampus | 13.9 / 5.6 | 0.1 | 2.9 | 228 / 167 | 42 / 38 | 7.7 + 14 + 101 | 28 |
| 8 | transport | 12.8 / 3.1 | 0.3 | 1.1 | 686 / 678 | 19 / 17 | 0.8 + 0.0 + 16 | 6.5 |
| 9 | synapse | 10.1 / 3.5 | 0.0 | 0.6 | 248 / 423 | 44 / 41 | 4.3 + 0.1 + 16 | 8.7 |
| 10 | membrane * | 10.2 / 2.6 | 0.0 | 0.6 | 416 / 416 | 20 / 20 | 2.1 + 0.0 + 16 | 5.1 |
| 11 | brain | 12.9 / 3.7 | 0.2 | 1.7 | 247 / - | 13 / - | 4.8 + 14 + 101 | 29 |
| 12 | dna | 3.8 / 2.8 | 0.8 | 0.7 | 290 / 298 | 18 / 21 | 0.9 + 0.1 + 101 | 133 |
| 13 | ampa * | 4.7 / 2.5 | 0.0 | 0.6 | 159 / 159 | 33 / 32 | 0.6 + 0.0 + 16 | 3.1 |
| 14 | body | 4.8 / 3.2 | 0.1 | 1.1 | 157 / - | 31 / - | 1.7 + 0.1 + 101 | 9.5 |
| 15 | neuron | 4.7 / 3.8 | 0.4 | 1.8 | 162 / 134 | 16 / 13 | 8.6 + 0.1 + 101 | 18 |
| 16 | neurons | 3.9 / 3.0 | 0.2 | 0.9 | 43 / - | 16 / - | 0.7 + 14 + 101 | 34 |
| 17 | dendrite | 3.0 / 2.2 | 0.1 | 0.6 | 54 / - | 7 / - | 0.6 + 0.1 + 101 | 16 |

| # | Level | Drawn frame, ms, default view (at 0.75 px a point) | Drawn frame, ms, nearest tour view | Turn by setCamera, nothing drawn, ms | Finger drag, nothing drawn, ms: middle / 9 in 10 / longest | Untouched 6 s: long tasks (longest ms) | Tab process, peak MB |
|---|---|---|---|---|---|---|---|
| 1 | nucleosome (after mob-5: see below) | 2871 (1635) | 2749 | 276 | 33 / 267 / 433 | 4 (206) | 440 |
| 2 | neuronCell * | 581 (311) | 578 | 84 | 17 / 67 / 67 | 4 (67) | 416 |
| 3 | nucleus | 667 (212) | 950 | 26 | 17 / 17 / 33 | 0 | 314 |
| 4 | mitochondrion | 276 (130) | 749 | 16 | 17 / 17 / 17 | 0 | 294 |
| 5 | actionPotential | 627 (152) | 791 | 17 | 17 / 17 / 17 | 0 | 209 |
| 6 | chromatin | 336 (131) | 374 | 19 | 17 / 17 / 17 | 0 | 379 |
| 7 | hippocampus | 242 (117) | 203 | 17 | 17 / 17 / 17 | 0 | 297 |
| 8 | transport | 298 (118) | 326 | 16 | 17 / 17 / 17 | 0 | 283 |
| 9 | synapse | 251 (95) | 229 | 16 | 17 / 17 / 17 | 0 | 221 |
| 10 | membrane * | 258 (105) | 284 | 15 | 17 / 17 / 17 | 0 | 206 |
| 11 | brain | 221 (90) | - | 17 | 17 / 17 / 17 | 0 | 302 |
| 12 | dna | 192 (78) | 126 | 16 | 17 / 17 / 17 | 0 | 329 |
| 13 | ampa * | 164 (61) | 377 | 17 | 17 / 17 / 17 | 0 | 200 |
| 14 | body | 166 (59) | - | 17 | 17 / 17 / 17 | 0 | 226 |
| 15 | neuron | 142 (63) | 141 | 18 | 17 / 17 / 33 | 0 | 308 |
| 16 | neurons | 98 (34) | - | 16 | 17 / 17 / 17 | 0 | 308 |
| 17 | dendrite | 94 (32) | - | 16 | 17 / 17 / 17 | 0 | 233 |

How to read it. "Drawn" times are the software renderer's: a phone's graphics chip is many times faster, so they only put levels in order, and the drawn "open" time is mostly the frames the engine goes on drawing for seconds after a level opens (why it draws that many was not found). A turn by `setCamera` makes the camera's probe run on every frame; a finger drag runs it at most every 100 ms, so the drag column is what a visitor gets. "GPU MB" is counted at the WebGL calls and leaves out the canvas's own buffers. 101 MB of targets = one full-size cross-fade target (80 MB), made ahead of time when a neighbour is a ready file, plus the environment map and smaller buffers. "JS arrays" of `dna` and `chromatin` are mostly `nucleosome`, built ahead as their neighbour. "Downloaded, own" leaves out the neighbours' packages, which are fetched ahead (`brain` 4.2 MB in all, `neurons` 4.2, `neuronCell` 4.0, `hippocampus` 3.9).

**Measured twice** (`body`, `synapse`, `neuronCell`, `nucleosome`; first / second): drawn open 4.8/4.6, 10.1/9.9, 27.4/26.6, 23.2/23.2 s; nothing-drawn open 3.2/3.1, 3.5/3.5, 7.5/7.2, 8.7/9.3 s; drawn frame 167/172, 251/243, 581/576, 2871/2828 ms; nothing-drawn turn 17/17, 16/17, 84/80, 276/289 ms; triangles the same. So within 7 %.

**The worst five, one line of cause each**
1. `nucleosome` (likely unusable): the camera's probe tests every one of its hundreds of thousands of spheres (68 % of a turning frame's script; `kit/impostor.js` `raycast`), so under a dragged finger 1 frame in 10 takes 0.27 s or more, and it hitches for 0.2 s every 1.5 s even untouched; on top, 2.2 to 3.2 M triangles, 107 MB of geometry and, in the frame, 20 % building linker atoms in the page (`levels/nucleosome/runtime.js` `view`). Opening takes 8.7 s of processor and network; of its first block (1.2 s) over half is making the spheres (`createImpostorSpheres`, colours converted atom by atom).
2. `neuronCell` (likely unusable at opening): built in the page, one block of 4.6 s (the cell's shapes, `kit/sdf.js` and `kit/cell/`); the probe is 74 % of a turning frame; 1.6 M triangles. `perf-8` should remove the block; the probe stays.
3. `nucleus`: 242,000 triangles and 15 draw calls, yet 0.7 to 0.95 s a drawn frame, a third of that at 0.75 pixels a point: the cost is pixels (large surfaces over the whole screen). Which material was not found.
4. `mitochondrion`: 3.3 M triangles at its closest tour view ("ATP synthase turns and makes ATP"), over the laptop's 3 M budget; 0.75 s a drawn frame there, 0.28 s at the default view.
5. `actionPotential`: 0.63 to 0.79 s a drawn frame, a quarter of that at 0.75 pixels a point: pixels again; which material was not found.

Next after these: `chromatin` (116 draw calls, the most of any level).

**Walking through all levels in one page** (down and up, 32 moves, nothing drawn): no move hung and no context was lost (with nothing drawn that says little about a phone). Memory does not come back: from the body at the start to the body at the end, typed arrays 10 to 237 MB, counted GPU memory 103 to 204 MB (a second cross-fade target), the tab's process 207 to 540 MB (583 at most). Heap snapshots after `nucleosome` and back to the body (142 MB of arrays held, 9 at the start) show two holders:
- `engine/overlay.js` `updateLabels`: each "zoom into" button's click listener keeps the first marker it was made for, and so that marker's whole scene. The first scene built of every level that showed such a button stays in memory for the session.
- `levels/nucleosome/runtime.js`: `detail.addProbe('nucleosome', ...)` is never removed (`engine/detail.js` has no way to).

With both taken out of the built file (a test only, not a change) the arrays are 10 MB again after the same trip; with only one of them out they stay at about 142 MB.

**What this setting cannot say**: how fast a phone's graphics chip draws (frame times with drawing), whether a phone kills the tab for memory, heat and battery, and how the picture feels under a finger. A 4 times slower processor is a stand-in, not a phone.

## Owner: what to try on a real phone
1. Open https://science-atlas-32.web.app/#nucleosome and count the seconds until it follows your finger. Good: under 5. Bad: over 10, a blank view, or the page reloads by itself.
2. There, drag one finger slowly for 5 seconds, wait, drag again. Good: the picture follows. Bad: it jumps in steps or catches every second or two.
3. The same (time to open, then drag) on https://science-atlas-32.web.app/#neuronCell
4. Drag, then pinch closer, on https://science-atlas-32.web.app/#nucleus and on https://science-atlas-32.web.app/#actionPotential . Good: smooth. Bad: a few pictures a second.
5. On https://science-atlas-32.web.app/#mitochondrion tap "Take the tour" and then the next-step button twice. Good: the motion is smooth. Bad: it stutters.
6. From https://science-atlas-32.web.app/#body go all the way down with the buttons on the picture ("Brain", "Hippocampus" and so on to "DNA") and back up with the arrow. Bad: it gets slower as you go, goes blank, or reloads (say at which level).
7. Open https://science-atlas-32.web.app/#mitralValve and watch the heart beat for ten seconds, then drag while it beats. Good: an even, smooth beat. Bad: it stutters, or flat spikes stand out of the cords.
8. Send back: your phone's model, and for each line "good", "slow" or "broke".

## Targets (set by step 1)
On a mid-range phone, and in the cloud setting of `scripts/perf-levels.mjs` where it can say so:

| Target | How it is checked | Now |
|---|---|---|
| A level opens in under 4 s | "nothing drawn" open time (processor and network only; the graphics part needs a real phone) | all 17 meet it: `nucleosome` 3.2 to 3.4 s after mob-9 (4.3 the same hour); `neuronCell` 3.7 s after perf-17 (4.55 the same hour; 29 December). Checked by `check-level-limits.mjs` in every full check |
| It follows a finger: 9 frames in 10 under 33 ms of script | `--drag` | all 17 meet it: `nucleosome` after mob-6 17 / 17 / 33 ms (middle, 9 in 10, longest; 3 runs, the branch's first commit 17 / 33 / 50 to 67 the same hour); `neuronCell` 17 ms |
| Nothing hitches while it is not touched: no long task in 6 s | `--drag` | all 17 meet it (mob-2: `nucleosome` and `neuronCell` have 0 long tasks; they were 4 and 3) |
| No block over 0.5 s after it has opened | "nothing drawn" run | all 17 meet it: `chromatin` and `dna` 0.2 to 0.3 s after mob-9 (were 0.8 to 1.5 s: the nucleosome, their neighbour, built in an idle moment) |
| Memory comes back: after walking all levels and back to the body, typed arrays under 50 MB | `--walk` | met (`mob-3`): 15 MB after one lap and after two (9 MB at the start; 237 and 369 MB before); no cross-fade target at rest; the `nucleus` textures (about 5 MB a visit) are freed since mob-6 (tested; the walk not run again); it had come undone between 26 and 27 December (147 MB after a lap: a setter on one attribute of `kit/impostor.js` held the nucleosome's scene through V8's shared hidden classes) and holds again since `mob-8`: body, nucleosome, body gives 14, 145, 14 MB (149 before) |
| 30 frames a second, with the drawing | **cannot be set from here** (no graphics chip): the owner's phone answers first, then a triangle and shaded-pixel limit can be put on the levels that fail | not known |
| No crash or lost picture walking through all levels | **real phone only** | not known |

## Steps proposed after step 1 (in this order; plans not written)
1. **mob-2: the free camera's probe. Done, 26 December** ([plan](mob-2-camera-probe.md)). A ray tests impostor spheres and instanced copies in blocks (`kit/rayblocks.js`), with the same hits as before. In Node one probe went from 22 to 0.3 ms on `nucleosome` and 17 to 1.6 ms on `neuronCell`; `nucleosome`'s drag is still over the target: of the busy time of a frame about 1 in 10 (90 ms under the profiler, probe 24 ms of it) the rest is the tails of the copies drawn as atoms (`updateTails`, every frame) and sending them to the graphics chip, and its longest frames (200 ms) are linker atoms built in the page (`buildAtoms`). Those are other steps.
2. **mob-3: memory comes back.** Done ([mob-3-memory.md](mob-3-memory.md)): the two holders (below) are gone, the cross-fade targets (80 MB each) live only during a move, and shaders are compiled for them against a 4x4 target. No picture changes.
3. **mob-4: the phone budget** (step 2 above), after the owner's checklist. The detail pass measures "pixels" as the view's height times the pixel ratio (`engine.js`, `drawScene`), so a phone at ratio 2 asks for finer forms than a laptop at ratio 1; `mitochondrion` (3.3 M triangles in its tour) and `nucleosome` (3.2 M) are over even the laptop's 3 M budget at their tour views. `nucleus` and `actionPotential` cost the most for their triangles (pixel work): look at them only if the phone says they are slow.
4. **mob-5: the nucleosome follows a finger. Done, 26 December, targets partly met** ([plan](mob-5-nucleosome-finger.md)). The tails of the copies drawn as atoms sway in the impostors' shader, the linker atoms are made in a worker (the page holds no DNA generator), a change of links writes only those that come and go, and copies arriving at once are filled 34 a frame. Phone setting, `nucleosome`, finger drag with nothing drawn, middle / 9 in 10 / longest: 50 to 67 / 167 to 333 / 400 to 550 ms before, 17 to 33 / 50 to 100 / 100 to 167 ms after (6 runs); no long task untouched; opening 6.1 s (was 11.2 to 13.2); the largest block after the first frame 0.2 s (was 1.0 to 1.5). Not reached: 9 in 10 under 33 ms and longest under 100 ms. A dragged frame's script is now mostly the churn of which copies are atoms (copies come and go as the camera turns): their picking blocks made again (`fillRayBlocks`, about a fifth of the busy time), coarse beads rewritten and sent (`writeBeads`, `bufferSubData`), tiles taken in (`addCopy`, `boundsFromReady`, which makes the camera's box anew at every read) and garbage collection. Next (`mob-6`, plan not written): less churn (keep a copy in atom form until it is clearly farther), at most one tile a frame, `boundsFromReady` kept until the tiles change. Also found: under "Pause motion" nothing asks for a frame when the worker answers, so a link stays a tube until the next move (needs a way for a level to ask the engine for a frame); the arrival of the level still has one block of about 0.8 to 1.0 s on the phone setting (shaders and the first build), of which the copies' atoms are about 0.1 s.

   **mob-6: the rest. Done, 27 December** ([plan](mob-6-nucleosome-churn.md)). A copy keeps its atoms until another is nearer by more than 20 nm, a tile its place until another is nearer by more than half a tile (and a tile the store lets go stays up to 260 nm), one tile is taken a frame once the visitor has moved, `nav.bounds` is kept until the tiles change, and a level can ask for a frame (`ctx.redraw`), so a paused scene finishes what is on its way. The nucleus frees its three textures. In Node (5 s of a finger sweeping 60 degrees to and fro): copies turned to atoms 215 to 31, back within a second 92 to 4, tiles in 92 to 18. Phone setting, finger drag, nothing drawn: 17 / 17 / 33 ms. Still over 100 ms on arrival: one block of about 0.1 to 0.2 s for a neighbour being built in an idle moment, and now and then a first fill of atom copies (about 0.1 s). Of the busy time of a dragged frame: choosing the copies (`reselect`, sorted every frame) 9 %, the tile store's `want` (its `includes` over about 280 keys) 7 %, picking blocks 9 %, buffer uploads 6 %, garbage collection 6 %.
5. **perf-14, perf-15, mob-7, mob-8. Done, 27 December.** The picking trees are made in a worker ([plan](perf-14-trees-in-worker.md)), the files are smaller ([plan](perf-15-smaller-files.md)), the page's boxes and default views fit a phone ([plan](mob-7-phone-layout.md); a level that is a patch of something endless says `fills: true` and fills the screen, `labels.js` `defaultPose`), and memory comes back again (the table above).

6. **perf-16, mob-9, mob-10. Done, 28 December.** The neuron's branches are sent as lines and swept by the decoder ([plan](perf-16-branches-as-lines.md); `neuronCell` 2.47 to 1.86 MB, `neuron` 1.07 to 0.46 MB), the nucleosome's empty stores are made without a loop per sphere ([plan](mob-9-nucleosome-first-build.md)), and every level has a limit in the full check (step 4 above; [plan](mob-10-level-limits.md), `docs/CHECKS.md` 11b).

7. **perf-17. Done, 29 December** ([plan](perf-17-neuroncell-shaders.md)). `neuronCell` opens in 3.7 s (was 4.55 the same hour): a level opened by a link has its shaders compiled while its file is on its way (a level's runtime may export `standIns()`; only `neuronCell` does so far), and four of its variants are merged.

Next: any other level whose first frame links many shaders can export `standIns()` (measure first: a level under 4 s gains little). In the nucleosome, about 105 MB of instance buffers are sent in its first frame, at full room and not what is used (mob-9, "Results"). The phone budget (`mob-4`) still waits for the owner's try on a phone.

## Rules
- The owner's rule of complete detail stands ("All levels should have complete detail", 7 Dec 2026): simpler forms only where the difference cannot be seen on a phone's screen; if that cannot be kept on some level, it is a question for the owner, with pictures.
- A laptop's picture does not change.
