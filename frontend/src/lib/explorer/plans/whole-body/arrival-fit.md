# Step arrival-fit: no size jump at the end of a zoom-in

Found in 6d (see `6d-brain-arrival.md`, frames 11 to 12 of `zoom-body-brain`): at the end of every zoom-in the child appears about 6 % smaller and a little shifted for one frame. One subagent turn, about an hour. **Visible** on every zoom-in (engine).

## What is wrong now
`engine/transitions.js` `startIn` (line 37):
- the fade draws the child from `c.tr.childPose`, which is the child's **raw** camera `cDef` (`child.camera.pos/target`, line 42), dollied from 1.18 to 1 (render, lines ~174-177);
- arrival (`finishTransition`, line ~115) calls `c.enter(id)` with no pose, so `engine.js` line 199 uses `c.defaultPose(p, aspect, c.fitAspect())`: the raw pose pushed back by `fitWidth` (`labels.js` `defaultPose`, line 121) and fitted to half the width when the side panel is open (`engine/camera.js` `fitAspect`, line 90);
- `childFit` (line 68) is computed with `c.size.w / c.size.h` as its fit aspect (not `c.fitAspect()`) and never used;
- the parent-side end of the fly (`camEnd`, from `mapped`) is also made from `cDef`, so it matches the fade's start, not the arrival.

## What to build
1. Make the last fade frame and the arrival frame the same picture: the fade draws the child from the pose arrival will use (`c.defaultPose(child, aspect, c.fitAspect())`), and the parent's fly end (`camEnd`, via `TR.poseToParent` with the same `s`) is made from that same pose so the cross-fade still lines up (the parent and child pictures in the middle of the fade show the same object at the same size: check it in frames). Decide whether `s` (`TR.childScale(anchor, viewHeight)`) should use the fitted pose's view height or stay on the raw one; say why in the report.
2. Keep the "here" path (`o.here`, approaching a child) as it is: it already arrives at `t.childPose`.
3. The zoom-out (`startOut`) is not in scope unless the same jump shows there in frames; if it does, report it, don't fix it.
4. Remove `childFit` if nothing uses it after the change.

## Files it may touch
`src/lib/explorer/engine/transitions.js`, `src/lib/explorer/engine/transitions.test.js` or a new small test beside it, `src/lib/explorer/transitions.js` (TR helpers) only if needed. Nothing else; if anything else must change, stop and say why.

## Acceptance
- Frames with `scripts/shoot-zoom.mjs` before (on your worktree before any change) and after, for `body 1 brain` and `brain 0 hippocampus` at 1100x820 (`[WxH]` arg) and once at 390x664 for `body 1 brain`: the last transition frame and the first arrival frame differ by under 1 % in the object's size (measure the object's pixel extent, e.g. the bounding box of non-background pixels, and give the numbers before and after); the middle of the fade still shows the parent and child picture lined up (no double image). Look at them; absolute paths in the report. Run each `shoot-zoom` through the lock it takes itself, wrapped in `gtimeout 2400`.
- A unit test if the pose arithmetic can be tested without a browser (e.g. the fade's end pose equals `defaultPose(child, aspect, fitAspect)`).
- `npm run heavy -- npx vitest related --run src/lib/explorer/engine/transitions.js`; eslint clean on the changed files.
- Dropped: label checker (no label or layout change), build, other places' shots (the change is the same for every zoom-in; the two pairs cover a narrow and a wide `fitWidth`).

## Realism (in the report)
Zooming must feel continuous: does the child read as the same object as the parent through the whole fade, with no pop at the end?

## Numbers checked (14 December 2026)
- `engine/transitions.js` 219 lines: `startIn` line 37, `childPose` (fitted, unused) line 41, `cDef` line 42, `childFit` line 68, `finishTransition` `c.enter(...)` line 115, fade render lines 172-178 (dolly 1.18 → 1).
- `engine.js` line 199: `o.pose || c.defaultPose(p, c.size.w / c.size.h, c.fitAspect())`.
- `labels.js` `defaultPose` line 121: pushes back by `k = max(1, need / dist)`, `need = fitWidth / 2 / (tan(FOV/2) * fitAspect)`.
- `fitWidth`: brain 17 (`places/brain.js` line 97), body 90 (`levels/body/bake.js` line 82).
- 6d frames: transition 550 ms at speed 2; the jump is between frames 11 and 12 at `everyMs` 150 (about 6 % smaller).

## Rules
The brief rules (the explorer-step agent type has them). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start.
