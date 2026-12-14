# Step touch-pinch-neurons: pinch zoom too fast and unpredictable at the CA1 neurons

The owner (14 Dec 2026, chat, after `touch-orbit-feel-2` went live): "When I pinch to zoom on mobile, it's fine for the brain, but too fast and unpredictable at the CA1 neurons level". Follows `touch-orbit-feel-2.md` (merged: `NAV.pinchDolly` moves a share of `f0`, the distance to the view's target at pinch start, toward the point under the fingers). One subagent turn, under an hour. Touch only; the mouse does not change.

## Suspect (from reading the code; reproduce first)
`f0 = focus()` = the camera's distance to `target`. The target is put on the surface hit at the centre of the view (`probe`/`retarget`); at `#neurons` (a sparse field of thin cells with wide gaps) the centre ray often passes between cells and hits a far cell or nothing (the target then stays wherever it was, or the bounds fallback), so `f0` is several times the distance to what the user sees and differs from one pinch to the next. On the brain the centre always hits cortex, so it feels right. Possible also: the point under the fingers far behind the near cells, so the camera flies through them.

## What to do
1. **Reproduce** on Playwright `devices['iPhone 13']` with CDP touch events (reuse `.claude/worktrees/checks/touch2/touch2.mjs`): at `#neurons`, from the default pose and from three other poses (after a turn, after a pinch in, near a cell body), pinch 100 → 150 px with the midpoint over a cell body, a dendrite, a gap and the background. Log `f0`, the distance to the point under the fingers, `info.dNear` (the nearest surface over the five probe rays), and the camera's move. Same at `#brain` and `#hippocampus` as controls. Table.
2. **Fix**: base the pinch's distance scale on a distance that matches what is on screen and does not jump between pinches. The candidate: the nearest visible surface in the view (`info.dNear`, the minimum over the five probe rays, or a small set of rays round the fingers), clamped to at most `f0`; choose by the table and say why. A pinch spreading the fingers 2× must bring the nearest thing on screen about 2× closer, at the brain as now (do not slow the brain down) and at the neurons. Never past `stopDistance()`. Keep it a pure function in `nav.js` with tests.
3. If the same table shows the "zoom while rotating" or the orbit misbehaving at the neurons, report it; do not fix it here.

## Files it may touch
`src/lib/explorer/nav.js`, `nav.test.js`, `engine/freecam.js`. Anything else: stop and say why.

## Acceptance
- Before/after table from the same scripted pinches: at every pose and midpoint, the nearest thing on screen comes closer by about the same factor for the same finger spread (within 20 %), at `#neurons`, `#brain` and `#hippocampus`; the brain's rate within 10 % of today's.
- Frames before/after (iPhone 13) for two pinches at `#neurons` and one at `#brain`, looked at by you, absolute paths.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean.
- Dropped: labels, other places' shots, build, bounds checker (no bounds change).
- Not tried on a real phone.

## Numbers checked (14 December 2026)
- `nav.js` line 62 `pinchDolly(pos, point, focusDist, lnSpread, moved, stop)`: step = `focusDist * (1 - exp(-lnSpread)) - moved`, clamped to the distance to `point` minus `stop`.
- `engine/freecam.js`: `focus()` line 39 (camera to target); pinch arms with `f0: focus()` and `point: pointUnder(mx, my)` or the target (line 178); `pinchDolly` call line 208; `info.dNear` from the five probe rays (lines 115-133).
- touch-orbit-feel-2: pinch 100 → 200 px moved 0.45 of `f0` at every place (the first 3 events arm the pinch).

## Rules
The brief rules (the explorer-step agent type has them). Port 5247; a main-checkout server for "before" runs on 5249 (stop it after). Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push, deploy or move the tracker. Stop every server and Chrome you start.
