# Step camera-feel: turning feels the same, and not too fast, at every level

The owner (14 Dec 2026, chat): "fix the camera movement on the body level. The rotating is bad and too fast at times. The camera movement code should generalize well at all levels." One subagent turn. **Visible** everywhere (engine).

## What the coordinator found (read the code; prove or disprove each with measurements)
- `nav.js` line 87: a **mouse** drag turns `MOUSE_ORBIT_TURN = 2π` radians per canvas height (a finger turns π since touch-feel). A 400 px drag in an 820 px view turns about 176°: easy to overshoot.
- `engine/freecam.js` line ~180: a mouse turns about the **surface point under the cursor** (`pointUnder`), not the view target. At the body level a press on a hand, an arm or the edge of the body makes the whole body swing across the screen and out of view; a press on the background turns about the target. So the same drag feels calm or wild depending on where you press: "too fast at times".
- A mouse turn is also slid into the camera box (`NAV.fitOrbit`, the box at the body is a sphere of radius 600 cm round [0, 88, 0]); a touch turn is not.
- Every level uses the same code, so the fix must be one rule, not a body-only constant.

## What to build
1. **Measure first** (a headless script, CDP mouse drags and one-finger touch drags, logging `window.__explorer.navInfo()` / the camera pose): for `#body`, `#brain` and one cell level (e.g. the CA1 neurons or "Inside a neuron"), drags of 100 and 300 px horizontally and vertically, pressing (a) in the middle of the object, (b) on its edge or a thin part (the hand at the body), (c) on the background. Report per case: degrees turned, how far the object's centre moved on screen (px), and whether it left the view. This is the "before" table.
2. **One rule for every level**, chosen from what the measurements show; the coordinator's suggestion:
   - the same turn per pixel for mouse and finger (π per canvas height; one constant);
   - turn about a pivot that keeps the object in view: the view target, or the point under the cursor only when it is near the view axis (e.g. inside the middle third of the screen) or the target re-centred toward it smoothly; never a point near the edge of the screen;
   - no sudden jumps: the turn per event capped (e.g. 0.2 rad) so a dropped frame does not throw the view.
   Keep: the elevation clamp, the touch dead zone, pinch and wheel as they are, the reversible "ideal" pose, double-click framing.
3. **After table** with the same script; the object's centre stays within the middle half of the view for every case where it started there, at every level.
4. Unit tests for the rule in `nav.test.js` (pure functions).

## Files it may touch
`src/lib/explorer/nav.js`, `nav.test.js`, `src/lib/explorer/engine/freecam.js`, `src/lib/explorer/engine/camera.js` only if needed, a new script under `scripts/` for the drag measurements (if it is worth keeping; otherwise in the checks folder), `docs/` lines that state the gains (`SPEC.md` "free camera" section, if it names them). Not the levels' data. If anything else must change, stop and say why.

## Acceptance
- The before and after tables in the report, for both mouse and touch (`devices['iPhone 13']` for touch).
- Shots or frame strips of one 300 px mouse drag pressed on the body's hand, before and after; and one at the brain; absolute paths; looked at.
- `npm run heavy -- npx vitest related --run src/lib/explorer/nav.js src/lib/explorer/engine/freecam.js`; eslint clean; `scripts/check-explorer-bounds.mjs --only=body,brain` (say if the known brain "wheel out ... OUTSIDE after release" failure is still the only one).
- Dropped: label checker (no layout change), build.

## Numbers checked (14 December 2026)
- `nav.js` 245 lines: `NOTCH` 0.15 line 10, `MOUSE_ORBIT_TURN` 2π line 87, `TOUCH_ORBIT_TURN` π line 88, `orbitGain` line 90, `orbit` line 104, `fitOrbit` line 124.
- `engine/freecam.js` 387 lines: `startGesture` pivot line ~180, orbit move lines ~234-246, `orbitOut` line 32.
- Body: `nav.bounds` `{ center: [0, 88, 0], radius: 600 }` (`levels/body/bake.js` line 80), `VIEWS.body` view([-93.4, 97.3, 311.2], [0, 88, 0]). Brain bounds `min [-22, -17, 0]`, `max [22, 17, 38]`.

## Rules
The brief rules (the explorer-step agent type has them). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.

## Later change (step turn-jumps, 19 December 2026)
The pivot no longer uses the surface under the press (the first version here did: the target moved toward the hit point, 0 for a press on the background). That point jumped by up to `PIVOT_REACH` x the camera's distance between a press on the edge of the head and one a pixel beside it, and the object then turned about a different point. `NAV.orbitPivot(pos, target, nx, ny, centre, aspect)` now moves the target toward the press in the target's own depth plane, so the pivot is a smooth function of the press position and the view. Plan: `plans/free-exploration/turn-jumps.md`; measuring script: `scripts/measure-turn-jumps.mjs`.
