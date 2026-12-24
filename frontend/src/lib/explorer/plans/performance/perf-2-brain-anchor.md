# Step perf-2: the brain's place in the body without building the body

First part of step 2 of [first-load.md](first-load.md). It removes about 63 % of the block that a visitor waits for.

## Why
`places/brain.js:89` calls `bodyFrame()` when the module loads, to get one point: `brainAnchor(bodyFrame())`. `bodyFrame()` prepares the whole outline (the torso's relief masks: `blur2`, `insideLoop`), about 1.3 s in Node on the cloud machine and about 8 of the 12.6 s on the phone setting. `brainAnchor` reads only `frame.brain`.

## What to build
1. The part of `bodyFrame` that makes `frame.brain` becomes its own function in `kit/body/head.js`, which `bodyFrame` itself calls (one source, no copy). `places/brain.js` uses it. If `frame.brain` turns out to need more of the frame, say so and choose the smallest change.
2. The page no longer needs the outline's code at the start: check whether the torso, arm, hand, foot and leg files are still in the `BodyExplorer` chunk, and by which import. Import the head's file directly if that is what drops them; say how many kB it saves.
3. **The brain draws for ever on a narrow screen**: the camera rests 1e-14 outside the nav bounds and `engine/freecam.js` ("soft bounds and solids") reports movement in every frame. Ignore an overshoot under a small share of the bounds' radius (in `nav.js` `overshoot` or at its caller), with a test that uses the measured case (z 38.00000000000001, max 38).
4. **The site opens on the body** (owner, 24 December 2026, chat: "Open in the body"). No `#level`, or an unknown one, starts at `body` instead of `brain`: `frontend/src/pages/BodyExplorer.jsx:122` and `engine.js:524`, from one constant. `#brain` still opens the brain. The body is a package, so the "Loading" state shows at the start: look at it on a phone and a laptop size. Search the tests, the check scripts and the docs for what counts on the brain at the start (`PLAN-whole-body.md` 6c2 says "The default start stays `brain`").
5. A test that keeps it fixed without a clock: `bodyFrame` is not called while `places/index.js` loads (a spy or a counter), so a busy machine cannot make it fail.

## Files it may touch
`kit/body/head.js`, `kit/body/index.js`, `kit/body.js` (one export), `places/brain.js`, `nav.js` or `engine/freecam.js`, `engine.js`, `src/pages/BodyExplorer.jsx`, their tests, `plans/performance/first-load.md` (the new row).

## Numbers checked (24 December 2026, on `main`)
- In Node: `bodyFrame()` 1,277 ms, called again 1,335 ms (nothing is kept between calls); importing `places/brain.js` 1,595 ms; then `places/neuronCell.js` 1,448 ms; the rest of `places/index.js` 155 ms.
- Phone setting, `#body`: asked for the package at 12.5 to 14 s, can be turned at 18.4 to 20.1 s. Expected after this step: about 7 to 8 s less.

## Acceptance
- The brain's anchor is the same number, bit for bit, and the baked packages are the same byte for byte (`body.2d38f9cc58` and the others).
- `perf-load.mjs`, phone and laptop, `main` and the step measured in the same hour: the table, with the longest block before and after.
- With the phone setting `#brain` comes to rest (the script prints a time for "turnable").
- The plain address opens the body; `perf-load.mjs --place=none` gives its times, before (the brain) and after.
- The `body` and `brain` label checks pass; one shot of each looks the same.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker.
