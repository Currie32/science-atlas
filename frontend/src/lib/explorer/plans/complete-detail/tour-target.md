# Tour steps keep their framed point

Follow-up found in 2c2 (tracker item `tour-target`, under `detail-fix`). One subagent turn, under an hour.

## The bug
`engine/freecam.js` `probe()` (around line 105) casts a ray through the centre of the view every 100 ms and, when nothing is moving, calls `retarget(centre)`: the camera target moves onto whatever surface the centre ray hits first. On a tour step whose subject sits in front of empty space with something visible far behind it, the centre ray misses the subject (or passes beside it) and hits the far object, so the target jumps there. The scale bar (`engine/camera.js` `scaleFor`, which measures at the target distance) and the turning point then refer to the far object. Seen on **nucleosome, tour step 1**: the scale bar reads **10 nm** where it should read **5 nm**, because the target lands on a far tile copy of the nucleosome chain.

## Change
- In a guided tour step, keep the step's own target unless the centre hit is **near** it: retarget only when the hit distance is within a tolerance of the current target distance (`focus()`); otherwise keep the target. Choose the tolerance from the numbers (for example within a factor of 1.5 of the current focus distance, or within the step's framed radius if the step pose has one); say what you chose and why.
- Free flight (no tour step being shown) keeps today's behaviour: the target follows the surface at the centre of the view. If you find the same jump happens in free flight and is clearly wrong, report it; do not change free flight in this step.
- Put the decision in a small pure function (for example `keepTarget(hitDist, focusDist, opts)` in `nav.js` or `engine/freecam.js`, wherever is natural) with unit tests.

## Files it may touch
- `engine/freecam.js`, and `nav.js` + `nav.test.js` if the helper goes there (otherwise a new small test file next to the helper).
- Nothing else. No place file, no level package, so no bake.

## Acceptance (only what this can break)
1. Unit tests for the helper (near hit retargets, far hit keeps, no hit keeps).
2. `npm run heavy -- npx vitest related --run <changed files>`.
3. Browser, one Chrome run under the lock, your server on **5235**: on `nucleosome`, tour step 1, after the camera settles (wait at least 2 s with no input, so `probe(true)` has run), the scale bar reads **5 nm**; read its text from the page (`components/explorer/ScaleBar.jsx` renders it). Also check that one other place's step 1 (`mitochondrion`) reads the same as before: do the same read for both places **first, before you change any code**, then again after the change. Shots to `/Users/davidcurie/Projects/science-atlas/.claude/worktrees/checks/shots/tour-target/`.
4. `npx eslint` on the changed files: clean.
- Dropped: full vitest, label checker, bake, build (the change only moves the camera target in tour steps; the related tests cover the engine files).

## Numbers checked (11 December 2026)
- 2c2's report: nucleosome step 1 scale bar 10 nm, expected 5 nm (one nucleosome is about 11 nm across, so a 5 nm bar is the one that fits).
- `probe()` runs every 100 ms when moving, and forced every 1.5 s when still (`engine/freecam.js` line ~309), so the 2 s settle wait in the check is long enough.

## Rules
- The brief rules (the explorer-step agent type has them). Port 5235 only; heavy jobs through the lock; one background wait command; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Stop your server at the end. Don't merge, push or deploy.
