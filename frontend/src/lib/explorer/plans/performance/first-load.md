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

## Steps (one small plan each, written when it starts)
1. **`perf-1`, measure and find the cause.** Commit a script `scripts/perf-load.mjs` (phone and laptop settings, the live site or a local production build): the time to the first picture and to a body that can be turned, bytes, the long blocks, and a processor profile of the block that names the functions. Three runs, the middle one. Write the table here and set the targets of point "Targets" from it.
2. **Load only what the body needs.** Every other place's code, the text panels' heavy parts (formulas, models, graphs) and the knowledge data come when they are needed. The page asks for the body's package at once, beside the script and not after it.
3. **No heavy work at start.** Whatever the profile names moves to the bake, to a worker, or to after the first picture.
4. **Something to see at once**: a light first picture of the body (our own, made at build time) or its coarse form, replaced by the full one with no jump, and an honest progress sign.

## Targets (first guess, to be set by step 1)
On the phone setting above: first picture under 3 s, a body that can be turned under 6 s. No step of a later plan may make it more than 10 % slower: step 1's script gets a limit in the full check.

## Rules
- The body looks the same when it has loaded (shots before and after).
- The label and live checks of every place still pass: loading late must not break a direct link to any level.
