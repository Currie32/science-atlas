# Step perf-1: measure the start and find the cause of the 14 s block

Step 1 of [first-load.md](first-load.md) (owner, 24 December 2026, chat: "The site takes a long time to load the first body level. Add speeding this up to the plan."). It measures and explains; it does not speed anything up.

## Why
One run by a coordinator (24 Dec) found a single block of 14 s on the main thread between the explorer's script arriving (2 s) and the body's package being asked for (16 s). What runs in it is not known.

## What to build
1. `scripts/perf-load.mjs <baseUrl> [--profile=phone|laptop] [--runs=3] [--place=body] [--cpu]`: a fresh headless Chrome with no cache per run, and the middle run's figures:
   - phone: 412x915, processor slowed 4 times, 9 Mbit/s, 150 ms delay, touch; laptop: 1440x900, not slowed, 50 Mbit/s, 20 ms;
   - the times (from navigation) of: the first picture (first contentful paint), the explorer's script loaded, the package's manifest asked for, the package loaded, the first drawn frame of the body, a body that can be turned (the engine answers and no long block follows for 1 s);
   - bytes sent, per file for the ten largest; every block over 200 ms, with its start and length;
   - `--cpu`: a processor profile of the longest block, the twenty functions with the most own time and with the most inclusive time, by source file and line.
   It takes the heavy-job lock itself, prints a short table (the ctx-3 rule: little output, the rest in the checks folder) and runs on the live site or on a local production build served by `vite preview`.
2. **The cause**: the profile of the block on a production build with source maps (a local build only: do not change what is deployed). Name the functions, their files, and why they run before the body is asked for.
3. The answer to one question that decides the later steps: how much of the block is (a) loading and starting the script's code, (b) work done when a module loads, (c) building places that are not shown, (d) compiling shaders and drawing in the software renderer (which a real phone's GPU does not pay)? Measure (d) by a run in which nothing is drawn, or by another way that you explain.
4. Into `first-load.md`: the table for the phone and the laptop, the cause, the targets set from it, and steps 2 to 4 reordered if the profile says so. Into `docs/CHECKS.md`: the command, three lines.

## Files it may touch
`scripts/perf-load.mjs` (new) and a test of its pure parts, `plans/performance/first-load.md`, `docs/CHECKS.md`. No file of the page.

## Numbers checked (24 December 2026, on `main`)
- The `BodyExplorer` chunk is 1,939.63 kB (595.31 kB gzip). It holds every place: `places/index.js` imports them all, and `App.jsx` loads the page with one lazy import. Only the WebP decoder, the meshopt decoder and one DNA kit are loaded later.
- The generator code of the body is in the page, although the body is a baked package: `places/brain.js` imports `bodyFrame` and `brainAnchor` from `kit/body.js` (found by ctx-1). See if the block runs them when the module loads.
- `scripts/explorer-prof.mjs` already profiles a zoom by self and inclusive time: take its profile code, do not write it again. `scripts/check-places-load.mjs` knows when a place has loaded.
- Not measured: which functions run in the block; anything on a real phone.

## Acceptance
- Two calls in a row on the same build give middle times within 15 % of each other, or the report says how far apart and why.
- The functions named for the block account for at least 80 % of its time.
- The table holds the live site and the local build for the phone setting; a large difference is explained.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker.
