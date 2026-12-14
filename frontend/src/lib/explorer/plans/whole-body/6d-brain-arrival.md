# Step 6d: arrival in the brain (the cut shows happening)

Part of `../PLAN-whole-body.md` (6d). Needs 6c2 merged (`body` is the root, `brain` hangs under it). One subagent turn, about an hour. **Visible** only during the zoom between `body` and `brain`; neither level's resting picture changes.

## Why
6c2's report: at the switch from `body` to `brain` the skin haze and the right hemisphere vanish, the labels appear, and the temporal lobe changes from a grey-pink veil to the brain level's blue. That was judged from an *instant* jump (6c2's own scratch script), because `scripts/shoot-zoom.mjs body 1 brain` stalled before its first frame (15 minutes, 0 frames). The engine already cross-fades the parent's picture into the child's (`engine/transitions.js`, the `fade` phase, `composite`), so the real zoom may already be softer than the instant jump. **Measure first, then build only what is missing.**

## What to build
1. **Make `shoot-zoom.mjs` work from `body`.** Find why it stalls before the first frame (suspects, unchecked: `goToStep(step)` on a place with no timeline, line 31; the wait loop on `info().why` line 34; virtual time with the body's package loading). Fix it in the script (or the smallest engine change if the engine is at fault; say which). It must still work for an existing pair (`hippocampus 0 <a child>` or `brain 0 hippocampus`, one run, to show nothing broke; slow under software rendering, `gtimeout`).
2. **Frames both ways**, the real transition: `body → brain` (`shoot-zoom.mjs`) and `brain → body` (Up; if the script cannot do Up, add an option, e.g. `to = '..'` calls `window.__explorer.up()`). Look at them and say, frame by frame where it matters: does the right hemisphere and the skin fade, or pop? Does the brain jump in size or place? Does the temporal lobe's colour change smoothly?
3. **Only if** the frames show a pop (something vanishing or appearing within one frame, not dissolving): make the body's skin and right hemisphere fade out over the flight into the brain (and back in going up), before or during the cross-fade, e.g. by the body instance reading the transition's progress (opacity of the skin and the mirror group to 0; restored on arrival and on Up). Keep it in `levels/body/runtime.js` plus the smallest hook in `engine/transitions.js` if one is needed. If the cross-fade already dissolves them, build nothing here and say so.
4. **Do not** change either level's resting picture, the anchor, the brain level, or the default start.

## Files it may touch
`scripts/shoot-zoom.mjs`, `src/lib/explorer/levels/body/runtime.js`, `src/lib/explorer/levels/body/body.test.js`, `src/lib/explorer/engine/transitions.js` (a small hook only, if item 3 needs it), its test if there is one. If anything else must change, stop and say why in the report.

## Acceptance
- `shoot-zoom.mjs` gives frames for `body → brain` and for the existing pair it ran on before; list the frame folders (absolute paths) and the frames you looked at.
- Frames `brain → body` (Up) as well.
- If item 3 was built: a unit test that the body's skin and mirror opacities go to 0 at the end of a transition into `brain` and back to their resting values after Up; the body's and the brain's default shots unchanged (`shoot-steps.mjs` before from a main-checkout server on another port, after from yours, `diff` 0 %, or say what differs).
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean.
- Dropped: label checks (no label or pin changes), other places (nothing else changes), build.

## Realism
Does going from the body into the brain feel like flying into the same brain, or like a cut to a different picture? Name what still jumps (detail low to high, lighting, the temporal lobe's colour) and suggest a fix for each; build only item 3.

## Numbers checked (14 December 2026)
- `engine/transitions.js` (219 lines): `fade` phase lines 183-193 draws the parent (`rtA`, dolly 1 → 1.18) and the child (`rtB`) and composites with `smoothstep(u)`; `composite` line 202.
- `scripts/shoot-zoom.mjs` (51 lines): waits for `placeId === from` line 29, `goToStep(step)` line 31, `info().why` loop line 34, then `goTo(to)` under virtual time.
- `engine.js` line 461 `goToStep`, line 506 `isTransitioning`.
- 6c2 (merge on `main`, 14 Dec): brain anchor (0.531, 169.086, 0) cm, radius 8.29 cm; Up from `brain` lands on `body` near the head; Home goes to the body's default pose.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy. Stop every server and Chrome you start.
