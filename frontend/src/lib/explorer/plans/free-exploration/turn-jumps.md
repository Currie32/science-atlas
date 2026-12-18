# Step turn-jumps: turning the view never jumps, wherever the press starts

The owner, 18 December 2026 (`docs/DECISIONS.md`): "Also the rotation can be jumpy if I'm not exactly rotating on the person." Seen at `#body` with a mouse (and maybe a finger). One rule for every level (camera-feel, 14 Dec: "The camera movement code should generalize well at all levels"). Not a body geometry step: it can run beside a body step.

## What the coordinator found (prove or disprove each with measurements; do not assume)
- `engine/freecam.js` `startGesture` (about line 179): a turn's pivot is `NAV.orbitPivot(camera.position, target, hit point or null, nx, ny, place centre, aspect)` (`nav.js` about line 115). With a hit (the press is on the body), the pivot moves from the target toward the hit point, weighted by how central the press is, capped at `PIVOT_REACH` times the focus distance; with no hit (beside the body, on the background) the pivot is the target, pulled toward the place's centre. So two presses a few pixels apart, one on the edge of the body and one just off it, turn about different points: the body swings differently, which may be the "jump".
- The see-through skin: the pick ray may hit the skin's far side, the brain or the cord inside, or miss through a gap (between the arm and the trunk, between the legs), so the hit point can jump far in depth between neighbouring pixels. Check what `pointUnder` / `visibleHit` returns along a row of pixels across the body's edge, the arm gap and the legs.
- During a drag, other code may move the target or the near probe (`probeAt`, `info.dNear`, the soft-bounds spring `NAV.springBack`, `NAV.fitOrbit` sliding the turn into the camera box): any of these can make the view jump mid-turn. Check frame by frame.

## What to build
1. **Measure first** (a headless script with CDP mouse drags, and one-finger touch drags with `devices['iPhone 13']`, logging `window.__explorer.navInfo()` and the camera pose every frame): at `#body` from the default view and from two closer views (the chest, the legs), drags of 150 px horizontally and vertically pressed (a) on the trunk, (b) on the edge of the trunk, (c) 5 to 20 px off the edge, (d) in the gap between the arm and the trunk, (e) between the legs, (f) on the background far from the body. Report per case: the pivot, the degrees turned, the body's centre on screen per frame, and the largest frame-to-frame jump of the body's centre (px) and of the camera's direction (degrees). Also at `#brain` and one cell level for the same cases, fewer. This is the "before" table; a jump is a frame where the view moves much more than the mouse did.
2. **Fix it at the cause, as one rule for every level**: for example, the pivot changes continuously with where the press is (no switch between "hit" and "no hit": e.g. use the point on the body nearest to the press ray, or the target, with a weight that falls smoothly with the ray's distance from the body), never a point deep behind the near surface or inside the see-through skin; and nothing moves the target or the camera during a turn except the turn. Keep: the turn per pixel, the elevation clamp, the touch dead zone, pinch and wheel, double-click framing, levels changing only by a button.
3. **After table** with the same script: no frame jump over a small limit in any case (say the limit), and the body stays in view for every case where it started in view.
4. Unit tests for the rule in `nav.test.js` (pure functions): the pivot is continuous across the body's edge (presses 1 px apart give pivots within a small distance).

## Files it may touch
`src/lib/explorer/nav.js`, `nav.test.js`, `src/lib/explorer/engine/freecam.js`, `src/lib/explorer/engine/camera.js` only if needed, a drag-measure script (extend `scripts/measure-camera-drag.mjs` if it exists), `docs/` lines that describe the turn rule (`SPEC.md` free camera section, `plans/free-exploration/camera-feel.md` notes). Not the levels' data or `kit/`. If anything else must change, stop and say why.

## Acceptance
- The before and after tables in the report, mouse and touch.
- Frame strips (a few frames side by side) of the worst "before" case and the same case after, at `#body`; absolute paths; looked at.
- `npm run heavy -- npx vitest related --run src/lib/explorer/nav.js src/lib/explorer/engine/freecam.js`; eslint clean; `scripts/check-explorer-bounds.mjs --only=body,brain` (say which failures are known ones).
- Dropped: label checker (no layout change), build.

## Rules
The brief rules (the explorer-step agent type has them). Port 5245. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. A body geometry step (6s25) runs at the same time in another worktree: do not touch `kit/` or `levels/`. Commit after every working part and push the branch (`git push -u origin cd-turn-jumps`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID), before you report. Keep the step to about an hour.
