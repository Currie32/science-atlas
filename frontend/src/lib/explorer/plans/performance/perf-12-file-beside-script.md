# Step perf-12: a level opened by its link asks for its file beside the script

First part of step 5 of [instant-levels.md](instant-levels.md). Sibling steps at the same time: `perf-13` (loading ahead; `engine/instances.js`, `kit/raycast.js`) and `mob-6` (the nucleosome). The files do not overlap.

## Why
Opening a level is a chain of requests, each waiting for the one before: `index.html`, the entry script, the `BodyExplorer` chunk (about 500 kB packed), then `manifest.json`, then `data.bin` (asked for by the decode worker, whose own script must load first) and the level's runtime chunk. So `#neurons`, `#neuron` and `#dendrite` got 0.4 to 0.8 s slower on the phone setting when they became files (`docs/LOOSE-ENDS.md`), and the body waits the same way.

## Numbers checked (27 December 2026, `f1f8253c`)
- Data + manifest, kB: body 378 + 18, dendrite 43 + 7, neurons 135 + 7, neuron 1,120 + 23, hippocampus 2,119 + 43, neuronCell 2,613 + 58; the other 11 between 72 and 875.
- `index.html` has no preload of any script or level (`scripts/first-picture-plugin.mjs` preloads only the still picture). Firebase serves `/explorer/levels/**` and `/assets/**` as immutable.
- `levels/loader.js` `load()` fetches the manifest as text, checks it, then `decode()` posts a URL to `decodeWorker.js`, which fetches `data.bin` itself.

## What to build
1. **A small head script** put into `index.html` by a Vite plugin (a new `scripts/level-ahead-plugin.mjs`, or beside the first-picture plugin; same style, `order: 'post'`, works in `dev` and `build`): it reads `location.hash` by the same rule as `BodyExplorer.jsx` (first piece before `&`; unknown or empty means `START_PLACE`), looks the level's `dir` up in a small table written from `levels.json` at build time, and starts `fetch` of its `manifest.json` and `data.bin` at once, keeping the promises on one global (`window.__levelAhead = { id, dir, manifest, data }`). A `fetch` rather than `<link rel=preload>`: a preload is not shared with the worker's own fetch, and the perf scripts turn the HTTP cache off. No unhandled rejection when a fetch fails.
2. **`loader.js` uses it once**: if the global is for this `id` and `dir`, `load()` takes the manifest text and the bytes from it and hands the bytes to the worker (transferred, no copy); `decodeWorker.js` accepts bytes instead of a URL. A failed or non-OK answer falls back to the normal fetch, so the error the reader sees is today's. The global is cleared once taken (or when another level is asked for first), so the bytes do not stay in memory. The Node source route is untouched.
3. **The scripts**: in a build, `modulepreload` for the `BodyExplorer` chunk and its static imports, and (by the same head script, since it depends on the hash) for the level's runtime chunk. File names come from the bundle in `transformIndexHtml`'s `ctx.bundle`; build fails loudly if the chunk cannot be found. Watch the order: the still picture of the body (`fetchpriority=high`) must not come later than now, and the 9 Mbit/s line is shared, so if `data.bin` in parallel makes the *script* later by more than it wins, say so and give `data.bin` `priority: 'low'` or start it after the script: measure, do not guess.
4. Nothing here depends on "save data": the level the link names is needed anyway.

## Files it may touch
`frontend/vite.config.js`, a new plugin file and its test in `frontend/scripts/`, `scripts/first-picture-plugin.mjs` only if the two must share something, `levels/loader.js`, `levels/decodeWorker.js`, `levels/loader.test.js`, the loader paragraph of `SPEC.md`, `plans/performance/first-load.md` (a section with the figures), `plans/performance/instant-levels.md` (step 5). Not `engine/`, `kit/`, `levels/nucleosome/`, `levels/genWorker.js`, `tracker.json`, `docs/LOOSE-ENDS.md`.

## Acceptance
- Tests: the head script run against made-up hashes (`''`, `#body`, `#neuron`, `#neuron&tour=2`, `#nowhere`) asks for the right two files; the loader takes the ahead bytes once, falls back when they fail, ignores another level's.
- A production build opened at `#body` and `#neuron` asks for each file **once** (list the requests), has no console error, and shows the level; the dev server too.
- `scripts/perf-load.mjs --profile=phone --runs=3` for `--place=body`, `neurons`, `neuron`, `dendrite`, `hippocampus`, production builds of this branch's first commit and its last, one after the other in the same hour: the middle "turnable" is better for `neurons`, `neuron` and `dendrite`, and not worse (beyond the runs' spread) for `body`; its still picture is not later. If a target is missed, say what holds it.
- Related tests, eslint on the changed files, `npm run build`.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Timings only while you hold the heavy-job lock; keep each command short (one place or two per command), and run what does not need the lock side by side.
