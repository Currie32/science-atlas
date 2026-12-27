# The first body level opens fast

Owner, 24 December 2026 (chat): "The site takes a long time to load the first body level. Add speeding this up to the plan." It goes at the top of the queue (after `plans/context/`, owner, the same day), before the realism loop.

## Goal
A person who opens the site sees the body quickly, on a laptop and on a phone, and something of it at once instead of an empty page. The look of the body does not change.

## What is known (one run by the coordinator, 24 Dec 2026, on the live site at `5428ceb`)
Headless Chrome as a phone (412x915, processor slowed 4 times, 9 Mbit/s, 150 ms delay, no cache, **software rendering**). It is one run, not a real phone.

| From the start | What happened |
|---|---|
| 0 to 1.2 s | the page and the small first script |
| 1.2 to 2.0 s | the explorer's script `BodyExplorer-*.js`: 1.94 MB, 468 KB sent |
| **2.1 to 16.1 s** | **one block of 14 s on the main thread, before the body's package is asked for** |
| 16.1 s | the body's `manifest.json` is requested (the package is 400 KB) |
| 17.6 to 21.3 s | a second block of 3.6 s, then the engine answers |

So the download is a small part. Most of the wait is script work before the body is even requested. **What runs in that block is not known**: suspects are the code of all 17 places and their kits loaded and started at once (one script holds them all), work done when a module loads, the knowledge data, and the software renderer itself.

## Measured (step perf-1, 24 Dec 2026)
`scripts/perf-load.mjs` on a cloud machine (4 cores, software rendering), a fresh Chrome per run, the middle of 3 runs; local = a production build with source maps under `vite preview` (same code as the live site). Phone: 412x915, processor 4 times slower, 9 Mbit/s, 150 ms. Laptop: 1440x900, 50 Mbit/s, 20 ms. The phone setting is not a real phone.

| `#body`, seconds from the start | phone, local (two calls) | phone, live | laptop, local | laptop, live |
|---|---|---|---|---|
| first picture (the "Loading the explorer" text) | 0.72, 0.77 | 0.98 | 0.44 | 0.62 |
| the explorer's script loaded | 1.42, 1.47 | 1.63 | 0.56 | 0.74 |
| body's manifest asked for | 12.50, 14.01 | 15.35 | 3.49 | 3.14 |
| body's package loaded | 13.34, 14.86 | 16.18 | 3.66 | 3.40 |
| first drawn frame | 16.60, 18.58 | 19.68 | 6.97 | 6.49 |
| can be turned | **18.39, 20.12** | **21.24** | **6.97** | **6.49** |
| longest block | 10.98, 12.44 | 13.61 | 2.88 | 2.35 |
| bytes | 1.07 MB | 0.95 MB (brotli) | 1.07 MB | 0.95 MB |

- Phone, two calls in a row: 9 % apart. Later calls the same day gave 16.25 and 17.68 s, and the same block took 9.5 to 16 s: a shared machine's speed changes, so compare runs made together. Laptop runs spread about 20 %.
- Live against local (phone): the live site's script is smaller (479 kB against 596 kB) but its block ran slower; the code is the same, so the gap (about 1 to 3 s) is the machine's noise, not the site.
- Nothing drawn (`--no-draw`), phone: the part after the package (package loaded to turnable) falls from about 5.1 s to 1.2 to 1.7 s; laptop: turnable 3.76 s against 6.97 s. So software drawing is about 3.5 s of the phone's figure and 3 s of the laptop's, and a real graphics chip pays much less.

### The cause
The long block is **the script's own top-level code**, run when the module loads, before React draws the page and so before `loadLevel('body')` is called (`BodyExplorer.jsx` asks for the package in an effect; every place is imported by `places/index.js`, so all of them run first). Profile of the block (12.6 s on the phone setting): 97 % in module code, 3 % garbage collection it causes, under 1 % parse and compile.

| Called from the top-level code (share of the block) | Where | What it is for |
|---|---|---|
| `bodyFrame()` 63 % (`blur2` `kit/body/torso.js:41` 47 %, `insideLoop` `:33` 14 %, all under `torsoPiece` > `prepRelief` `:97` > `makeMask` `:50`) | `places/brain.js:89` `anchor: ... brainAnchor(bodyFrame())` | one point, the brain's place in the body; `brainAnchor` reads only `frame.brain`, which needs none of the torso masks |
| `makeNissl` 15 % (`growNissl` `kit/nissl.js:65`) | `places/neuronCell.js:125` | "Inside a neuron", not shown |
| mitochondrion models 7 % (`makeCrista` `kit/mitochondrion.js:244`) | `places/neuronCell.js:103` `MITO_MODELS` | the same |
| `makeCrowd` 5.5 % (`kit/cell/organelles/crowd.js:13`) | `places/neuronCell.js:126` | the same |
| `ca1()` 2.5 % (`growCA1` `kit/pyramidal.js:117`) | `places/neuron.js:27`, `neuronCell.js:47` | the neuron levels |
| `layoutCell` 1.5 % (`kit/cell/layout.js:15`) | `places/neuronCell.js:99` | "Inside a neuron" |

Split of the block: (a) loading and starting the script: under 1 % (the download, 0.8 s, comes before it); (b) work done when a module loads: 97 % (100 % with its garbage collection); (c) of that, building places that are not shown: about 95 % of the block (all of the table's rows); (d) shaders and drawing: 0 % (they come after the package: about 3.5 s on the phone setting, see above).

### Also found (not load time, but in the way)
- **The site opened at the brain, not the body** (fixed in `perf-2`; `BodyExplorer.jsx:122`, `engine.js:524`: no `#level` means `brain`). The brain is built in the page: a visitor to `/` on the phone setting gets the 11 s block, then a 7 s block building the brain (`places/brain.js` `build`, `kit/brain.js`), then drawing; first frame at 22 s (laptop 5.6 to 6 s, can be turned 10.3 s). The body numbers above are for `#body`.
- **The brain never stopped drawing on a narrow screen** (fixed in `perf-2`; phone setting): the camera comes to rest 1e-14 outside the nav bounds (z 38.00000000000001, max 38), `overshoot` in `nav.js` stays above 0 and `engine/freecam.js:353` reports movement for ever, so every frame is drawn and "can be turned" never comes. A battery fault on a real phone too. Fix: ignore an overshoot under a small fraction of the radius. Laptop size is not affected.
- The second block after the package is shader compiling and drawing (`three` `getUniforms` waiting for the link, the environment map in `createEngine`) plus the free camera's first ray (`engine/freecam.js:120` `probe`, 0.2 to 0.5 s).
- The script's bytes (about 1.93 MB minified, 596 kB gzip): three 781 kB, KaTeX 260 kB, places 245 kB, knowledge data about 175 kB (mostly `sources.json`; its bytes have no source map of their own), other generators 140 kB, engine 110 kB, body and brain generators 61 kB, three-mesh-bvh 49 kB.

## Step perf-2 (the brain's place, the drawing for ever, opening on the body; 24 Dec 2026)
`main` (`169bc51`) and the step, local production builds, the same hour on the same cloud machine, the middle of 3 runs; seconds from the start.

| | turnable, `main` | turnable, step | first drawn frame | longest block |
|---|---|---|---|---|
| phone, `#body` | 21.80 | **12.38** | 20.04 to 10.44 | 14.00 to 4.35 |
| phone, `#body`, nothing drawn | 13.78 | **8.13** | 13.78 to 8.13 | 10.20 to 4.38 |
| phone, no `#` (brain to body) | never | **11.00** | 24.01 to 9.44 | 11.31 to 4.10 |
| phone, `#brain` | never | 28.44 | 18.70 to 14.94 | 9.01 to 7.11 |
| laptop, `#body` | 6.00 | **4.33** | 6.00 to 4.33 | 2.96 to 2.49 |
| laptop, no `#` (brain to body) | 11.96 | **4.46** | 7.13 to 4.46 | 3.20 to 2.56 |
| laptop, `#brain` | 9.62 | 8.86 | 5.31 to 4.35 | 1.93 to 1.59 |

- `places/brain.js` takes the brain's box from `brainBox` (`kit/body/head.js`), which `bodyFrame` calls too. The torso, arm, hand, foot and leg files leave the page's script: 1,939.68 to 1,916.79 kB (595.35 to 585.53 kB gzip). The body package is the same byte for byte.
- What is left of the block on the phone setting (4.4 to 4.7 s, profiled) is `places/neuronCell.js`: Nissl 41 %, mitochondria 23 %, crowd 13 %, then `ca1()` 7 % and the cell layout 4 %. All of it is `perf-3`.
- The drawing for ever is gone: the spring rests within 1e-4 of the bounds' radius (`nav.js` `boundsSpring`). The phone's `#brain` still takes long after its first frame, because its default view starts outside the bounds and glides in, about 0.35 s a frame in software drawing (an open end, not changed here: once at rest the brain is cropped at both sides on a phone).

## Step perf-3 ("Inside a neuron" made on first use; 25 Dec 2026)
The branch point (`91cb1da`, perf-2 merged) and the step, local production builds, back to back on the same cloud machine, the middle of 3 runs; seconds from the start. The machine's speed drifted, so the phone's `#body` row gives the range of the three middle runs.

| | turnable, before | turnable, step | longest block before the body is asked for |
|---|---|---|---|
| phone, `#body` | 10.3 to 12.2 | **7.0 to 8.0** | 3.5 to 4.6 to **0.2** |
| phone, `#body`, nothing drawn | 8.66 | **4.18** | |
| phone, no `#` | 12.20 | **7.95** | |
| laptop, `#body` | 3.97 and 4.55 | **3.50 and 3.41** | 0.8 to none over 0.2 |
| phone, `#neuronCell` (direct link) | 30.87 | 29.75 | |

- Importing the places grows no cell and lays nothing out (`places/startup.test.js` counts `ca1`, `layoutCell`, the mitochondrion models, the Nissl sheets and the crowd). The label points are committed (`places/neuron.points.json`, `places/neuronCell.points.json`); `places/points.test.js` proves they equal the computed ones. The registration data of all 17 places and every package are unchanged.
- The cost moved to the first visit. From "A whole neuron" the engine makes the data a stage at a time in idle moments (`place.prepare`, `engine/instances.js`; no stage over 0.7 s on the phone setting). Zoom after 20 s on that level: the click freezes for 2.5 to 3.2 s, before 2.4 to 3.0 s (the scene's `build()`, not changed). Zoom at once: "Loading Inside a neuron…" shows while the stages run, then the same freeze; 8.5 to 10.4 s after the click against 3 s before. What is left of that freeze goes when `neuronCell` is a package (`instant-levels.md` step 3).
- The target "phone, can be turned under 8 s drawn" is met in two of the three middle runs (the third, on a slower spell, was 8.03 s); "under 5 s with nothing drawn" is met.

## Live after perf-2 and perf-3 (25 December 2026, `4e94245`)
Plain address, phone setting, 3 runs: package asked for at 1.69 s, first frame 5.16 s, can be turned at **6.67 s** (7.33, 6.67, 6.59), 936 kB. The live `#body` was 21.24 s on 24 December (another day, so only roughly comparable). The longest block left is 2.15 s, right after the package arrives (shaders, the environment map, drawing).

## Step perf-4 (the brain is a ready file; 25 Dec 2026)
The branch point (`55da22b5`) and the step, local production builds served in turn on the same cloud machine, the middle of 3 runs; seconds from the start. The page's script is 1,915.37 to 1,866.56 kB (585.22 to 563.59 kB gzip): `kit/brain.js`, `kit/body/` and the hippocampus kit have left it. The brain's package is 854 KB and a 10.6 KB manifest.

| | turnable, before | turnable, step | first drawn frame | longest block |
|---|---|---|---|---|
| phone, `#body` | 8.11 | 7.85 | 6.52 to 5.50 | 3.09 to 2.47 |
| phone, `#brain` | 25.49 | **18.89** | 11.37 to 5.73 | 7.22 to 2.17 |
| laptop, `#body` | 3.85 | 3.47 | 3.85 to 3.47 | 2.70 to 2.37 |
| laptop, `#brain` | 8.32 | 6.93 | 3.84 to 3.00 | 1.61 to 1.80 |

- `#body` now loads the brain ahead once it is idle (875 kB more, after the body can be turned or while it waits).
- From `#body` after a rest, the zoom to the brain: before, the click froze the page 7.7 s on the phone setting (1.4 s on the laptop, then 2.4 s of shaders) and arrived 8.5 s (4.3 s) after it; with the step there is no "Loading", the click returns at once and the brain has arrived 0.6 to 0.7 s later. The blocks of 0.25 to 0.45 s that follow are software drawing. With nothing drawn (phone) three are left: 0.27 s of shaders, 0.62 s on arrival, mostly the tree for picking that `kit/raycast.js` builds at the first ray (as before this step), and 0.37 s as the hippocampus is built ahead.
- `#brain` on a phone is still slow to settle: its default view starts outside the bounds and glides in (the open end above).

## Targets
Phone setting, `#body`, local build, `node scripts/perf-load.mjs <url>`: first picture under 3 s (already met by the loading text; step 4 makes it a picture of the body); can be turned under **8 s drawn** (software) and **5 s with `--no-draw`** after step 2, **7 s drawn** after step 3; first drawn frame under 7 s. Laptop: under 4.5 s drawn. (Without the block, today's runs would be about 7.5 s drawn and 4 s not drawn on the phone setting; 6 s on a real phone is in reach.) No later step may make the middle time more than 10 % slower **in runs made together** (the machine's own noise is about 10 to 20 %, so a fixed limit in the full check needs a margin of 25 %, or compares with `main` on the same day).

## Steps (one small plan each, written when it starts; reordered after perf-1: the start-up work is the cost)
1. **`perf-1`, measure and find the cause.** Done (above).
2. **No work when a module loads** (was 3). Two plans: [perf-2](perf-2-brain-anchor.md) (the brain's anchor and the drawing for ever) and [perf-3](perf-3-neuron-lazy.md) ("Inside a neuron"). The brain's anchor without `bodyFrame()`'s torso (compute only the head's box, or bake the point), `neuronCell.js`'s layout, mitochondria, Nissl and crowd made on first use (the bakes and anchor files under `levels/` import `LAYOUT`, so keep the names), and `ca1()` lazily. Expected: the block falls from 11 s to under 1 s, the phone's figure to about 8 s. Also the brain's drawing-for-ever fault. A test that importing `places/index.js` takes under a limit keeps it fixed.
3. **Load only what the body needs** (was 2): other places' code, KaTeX, the models and graphs and the knowledge data when they are needed; the package asked for beside the script. Saves about 0.3 to 0.5 s of download on the phone setting. The site opens on the body (owner, 24 Dec; in `perf-2`); the brain and the other eight levels move to the bake in [instant-levels.md](instant-levels.md).
4. **Something to see at once**: a light first picture of the body (our own, made at build time) or its coarse form, replaced by the full one with no jump, and an honest progress sign.

## Rules
- The body looks the same when it has loaded (shots before and after).
- The label and live checks of every place still pass: loading late must not break a direct link to any level.

## Step perf-5 (the body is there at once; 25 Dec 2026)
A still picture of the body (our own render, `src/assets/first-body.webp`, 37.6 KB, 327x1542) is in `index.html` from the start and the live view fades in over it when its first frame is drawn (`docs/CHECKS.md`, section 12). `main` (`fe15fed4`) and the step, local production builds, the same hour on the same cloud machine, the middle of 3 runs; seconds from the start.

| | body on screen, `main` | body on screen, step | turnable, `main` | turnable, step |
|---|---|---|---|---|
| phone, `#body` | 6.84 | **0.65** (with the first paint) | 8.73 | **7.98** |
| laptop, `#body` | 4.00 | **0.46** (with the first paint) | 4.16 | **4.02** |

- ("Body on screen" for `main` is its first drawn frame.) Two more pairs in another hour: phone turnable 7.30 and 7.42 against `main`'s 7.01 and 7.57. The page is 39 kB bigger (1,091 kB).
- The canvas waits at opacity .01, not 0: a canvas that is not shown at all is not held back by the screen, so the engine's frames piled up on the GPU and landed as one block of about 1.7 s after the body seemed ready (and `perf-load` then reported a turnable time about 2.5 s too early). The picture goes on `transitionend`, not after a time: on the phone setting a timer took it away before the fade had started, and the body flashed.
- Picture and live view lie within 1.5 device pixels (under 1 CSS px) at head, hand and toes at 1440x900, 1100x820, 820x1180, 412x915 and 915x412.

## Step perf-6 ("CA1 neurons" and "A whole neuron" are ready files; 25 Dec 2026)
`main` before the merge (`ad25d627`) and the merged tree, local production builds, phone setting, the same ten minutes on the same cloud machine; seconds. The merged tree also holds `syn-labels` and `glow-1`.

| Zoom, after 20 s of rest (two runs each) | arrived, before | arrived, after | longest block, before | after |
|---|---|---|---|---|
| hippocampus to "CA1 neurons" | 1.71, 1.54 | 1.41, 1.32 | 0.95, 0.90 | 0.90, 0.82 |
| to "A whole neuron" | 1.77, 1.72 | **0.68, 0.63** | 1.17, 1.13 | **0.32, 0.28** |
| to "Inside a neuron" (still built in the page) | 2.14, 1.97 | 2.09, 2.01 | 1.58, 1.52 | 1.54, 1.53 |

No "Loading" in any of them. **Opened directly by a link, both are slower**, because the file must come first (middle of 3, can be turned): `#neurons` 2.97 to 3.52, `#neuron` 3.61 to 4.39 (1,120 kB of data at 9 Mbit/s). Asking for the package beside the script (`instant-levels.md`, step 5) would win part of it back. The laptop setting was not measured.

## Step perf-8 ("Inside a neuron" is a ready file; 26 Dec 2026)
This branch's first commit (the page still builds the cell) against this branch, local production builds on the same cloud machine, phone setting, two runs each, one after the other under one heavy-job lock; seconds.

| Zoom | arrived, before | arrived, after | longest block, before | after |
|---|---|---|---|---|
| "A whole neuron" to "Inside a neuron", after 20 s of rest | 2.22, 2.11 | **1.08, 1.28** | 1.56, 1.49 | **0.74, 0.76** |
| the same, clicked as the whole neuron's first frame appears | 5.4 to 5.7 (5 runs) | **4.0 to 4.4** (17 of 20 runs; 5.9 to 6.1 in the other 3) | 1.46 to 1.53 | **0.34 to 0.45** (2.1 to 2.3 in the other 3) |
| to "Inside a mitochondrion" | 1.76, 1.76 | 1.58, 1.58 | 1.23, 1.23 | 1.06, 1.05 |
| to "Inside the nucleus" | 2.26, 2.24 | 2.20, 2.27 | 1.75, 1.73 | 1.69, 1.75 |
| to "Transport on a microtubule" | 0.62, 0.62 | 0.61, 0.61 | 0.60, 0.60 | 0.59, 0.59 |

No "Loading" after a rest, before or after; clicked at once, "Loading" shows both before and after (the file, 2,613 kB at 9 Mbit/s, is still coming). The 3 slow runs have one block of synchronous shader compiling (`getProgramInfoLog`) on the first transition frame, in the engine's drawing, which the software renderer pays; it is not the level's `build`. Opened by its link (`#neuronCell`, can be turned): 25.27, 25.41 before and 24.45, 24.66 after. The page's script: 1,866 kB (562 kB packed) before, 1,769 kB (520 kB) after, plus a 10.8 kB (5.1 kB) chunk for the level. `kit/sdf.js` is still in it, only through the `kit/index.js` barrel that the engine hands whole to every place's `build`; no place brings it in. The laptop setting was not measured.

## Step perf-12 (the level's file is asked for beside the script; 27 Dec 2026)
A head script in `index.html` asks for the `manifest.json` and `data.bin` of the level the link names at once, and the build modulepreloads the explorer's script and the level's runtime chunk (`SPEC.md`, "Level packages"). The branch's first commit (`50e5c162`) against the step, local production builds under `vite preview`, phone setting, the same half hour on the same cloud machine; seconds from the start, the middle of 3 runs (`body`: 6 runs of each, the two builds in turn).

| Opened by its link | package loaded, before | after | turnable, before | after |
|---|---|---|---|---|
| `#body` | 2.29 | 1.25 | 6.6 (5.0 to 7.7) | 5.7 (4.3 to 7.5) |
| `#neurons` | 2.14 | 0.64 | 4.04 | **3.09** |
| `#neuron` | 2.94 | 1.95 | 4.84 | **3.71** |
| `#dendrite` | 1.93 | 0.47 | 3.61 | **2.73** |
| `#hippocampus` | 3.82 | 2.84 | 16.48 | 15.82 |

- The explorer's script is not later (1.28 to 1.39 s before, 0.89 to 1.37 s after; `#hippocampus`, 2.1 MB of data: 1.33 to 1.37 s), so `data.bin` keeps the default priority. The body's still picture is not later (middle 0.64 and 0.62 s). `#body`'s first drawn frame is 5.16 to 4.35 s; its turnable time swings by the software renderer's frames of about 0.2 s, so only "not worse" can be said.
- Each file of the level is asked for once (`#body`, `#neuron`; build and dev server).
- Not measured: the live site (HTTP/2, where the browser's priorities count; `vite preview` is HTTP/1.1) and the laptop setting.

## Step perf-14 (the picking trees are made off the page; 27 Dec 2026)
A level's picking trees are now made in a second worker (`levels/treeWorker.js`, 139 kB, 39.7 kB packed; the decode worker stays at 15.6 kB) from copies the decode worker makes, and the free camera's probe waits for them instead of making them in the first frame (`SPEC.md`, "Loading in the page"). The branch's first commit (`9411bc99`) against the step, local production builds, phone setting, nothing drawn, opened by the link, the two builds in turn under one lock, 3 runs each, the middle run; seconds until turnable.

| Opened by its link | before | after | blocks over 0.2 s before the first frame, before | after |
|---|---|---|---|---|
| `#neuronCell` | 5.67 | **5.12** | 0.66 + 1.40 | 0.66 + 0.83 |
| `#hippocampus` | 4.67 | **4.34** | 0.53 + 0.70 | 0.48 + 0.43 |
| `#body` | 2.87 | 2.71 | 0.47 + 0.64 | 0.46 + 0.54 |
| `#nucleosome` | 4.87 | 4.73 | 2.10 + 0.76 | 1.79 + 0.89 |

- Other rounds the same evening (the machine shared with two other steps): `neuronCell` 5.99 to 5.23 and 5.78 to 5.44, `hippocampus` 4.57 to 4.38 (before the decode worker made the copies) and 5.10 to 4.71.
- The longest block of "Inside a neuron" is now the first drawn frame (shaders linking, 0.8 to 1.1 s); of the hippocampus, making the engine (about 0.5 s). The nucleosome's long block is not trees and is unchanged.
- Opened on "A whole neuron" and left 20 s: tree building on the page's thread 788 to 22 ms, and no block over 0.15 s holds any (before: one of 0.41 s); "Inside a neuron": 939 to 0 ms.
- The camera's distance to the surface (`dNear`) and pose are the same as before on body, brain, hippocampus, neuron, neuronCell and nucleosome, and the pictures at arrival and 8 s later differ from each other exactly as before (the nucleosome's atoms still fill in).
- A walk through all levels (`perf-levels.mjs --walk`) ends with 147 MB of typed arrays, the same as before the step (not the 15 MB `mob-3` measured): the jump is at "nucleus to chromatin", in both builds.


## Step perf-15 (smaller level files; 27 Dec 2026)
Positions of indexed meshes are on one grid per mesh (`levels/grid.js`), and the hippocampus fibres are sent as their centre lines and swept by the decoder (`levels/sweep.js`, codec `tube`, format 2). All 17 files together 12.44 to 10.72 MB (data and manifest). `hippocampus` data 2,119 to 1,027 kB, `neuronCell` 2,613 to 2,472 kB; the whole table is in [perf-15-smaller-files.md](perf-15-smaller-files.md).

The branch's first commit (`9411bc99`) against the step, local production builds under `vite preview` in turn, phone setting, nothing drawn, opened by the link, one heavy-job lock per level; seconds, the middle of 3 runs.

| Level | package loaded, before | after | turnable, before | after |
|---|---|---|---|---|
| `#hippocampus` | 2.84 | 1.87 | 4.66 | **3.62** |
| `#neuronCell` | 3.29 | 3.17 | 5.51 | 5.39 |

The decode in the worker (a desktop processor, not slowed): about the same, 0.09 to 0.11 s before and after for the hippocampus (middle of 9, two sets each).

## Closed (27 December 2026)
Measured on the live site at `56cbc901` (plain address, phone setting, middle of 3 runs): something of the body on screen at 0.91 s, the body's file there at 1.48 s, first drawn frame 4.72 s, can be turned at 7.26 s (7.22 to 7.52), 1.78 MB with the brain loaded ahead. The start of 24 December was 21.24 s. A local build the same hour: 5.24, 6.82 and 7.20 s. The targets are met but for the turnable time, 7.3 s against 7: the rest is one block of 2.2 s in which the software renderer makes the shaders and draws, which a phone's graphics chip does another way; only a real phone can say more. Level times go on in [mobile-levels.md](mobile-levels.md).
