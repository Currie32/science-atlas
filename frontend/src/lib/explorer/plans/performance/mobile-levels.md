# Every level works on a phone

Owner, 24 December 2026 (chat): "Some levels are too slow and basically unusable on mobile. Add fixing this to the plan." It goes at the top of the queue (after `plans/context/`, owner, the same day), right after the first load (`first-load.md`), before the realism loop.

## Goal
Every one of the 17 levels opens and turns smoothly on an ordinary phone. The owner did not name the slow levels, so step 1 finds them.

## What is known (read in the code, 24 Dec 2026; no level was timed)
- **A phone gets a laptop's budget.** `engine/detail.js`: `LAPTOP_BUDGET` is 3,000,000 triangles and 300 draw calls for everyone; the only smaller one (400,000 and 100) is for our software check (`?detail=low`) and is not offered to users.
- **9 of the 17 levels are built in the browser** when they are opened, on the phone's own processor: `brain`, `neurons`, `neuron`, `dendrite`, `synapse`, `actionPotential`, `membrane`, `ampa`, `neuronCell`. The other 8 come as baked packages (`body`, `hippocampus`, `mitochondrion`, `nucleus`, `chromatin`, `nucleosome`, `dna`, `transport`; `docs/PLACES.md`).
- **The one thing that adapts** is the sharpness of the picture (`engine.js`, `tuneQuality`: from 2 down to 0.75 pixels per point when frames are slow). It does not cut triangles, draw calls or shader work.
- The body's skin shader got 10 to 25 % slower in software rendering with 6s50 (`docs/LOOSE-ENDS.md`).

## Steps (one small plan each, written when it starts)
1. **Measure all levels.** With `perf-1`'s script at the phone setting, one table for all 17: time to open, longest block, triangles, draw calls, memory, frame time. Rank them. The cloud has no real graphics chip, so frame times only rank the levels; a short list of what to look at on a real phone goes to the owner as one checklist.
2. **A phone budget**: the engine chooses a budget from the device and from the measured frame time, and lowers it (triangles, draw calls, far forms sooner) before it blurs the picture. What is near the camera keeps its full detail as far as the budget allows.
3. **The worst levels, one step each, worst first**: baked packages instead of building in the browser (all nine: [instant-levels.md](instant-levels.md)), building in a worker, fewer draw calls, cheaper shaders, less memory.
4. **A limit per level** in the full check, so that a later step cannot make one slow again.

## Targets (first guess, to be set by step 1)
On a mid-range phone: a level opens in under 4 s, turns at 30 frames a second or more, no block over 0.5 s after it has opened, no crash or lost picture when walking through all levels.

## Rules
- The owner's rule of complete detail stands ("All levels should have complete detail", 7 Dec 2026): simpler forms only where the difference cannot be seen on a phone's screen; if that cannot be kept on some level, it is a question for the owner, with pictures.
- A laptop's picture does not change.
