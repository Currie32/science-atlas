# Step touch-orbit-feel-2: no zoom while rotating; the same zoom speed wherever you pinch

The owner (14 Dec 2026, chat, after `touch-orbit-feel` went live): "The camera movement could still be improved. Sometimes it zooms when I rotate, and the zoom speed seems to depend on where I'm zooming into". Follows `touch-orbit-feel.md` (merged: touch gain π per canvas height, 6 px dead zone, touch orbit about the view's target, pinch dollies then pans). One subagent turn, about an hour. **Visible** on touch screens; the mouse must not change unless item 3 says so.

The owner added: "I noticed that most when looking at the CA1 neurons" (place `neurons`, `#neurons`, 30 µm a unit, under `hippocampus`). **Reproduce on `#neurons` first**; it is a field of many thin cells with gaps between them, so the point under the fingers (and the retarget at the centre of the view) can jump between a near dendrite and a far cell body or the background from one touch to the next.

## Suspects (from reading the code; not proven, reproduce first)
**Zoom while rotating** (one finger):
- `NAV.fitOrbit` (`nav.js` line ~80, called in `engine/freecam.js` orbit): an orbit that leaves the camera box slides the camera toward the pivot. On a phone the default poses sit near the box's wall (brain: pos z 38 = the box's max z), so a turn = a zoom-in.
- The spring after release (`NAV.pushOut`, the camera springing back inside the bounds) looks like a zoom.
- A brief second finger (palm, thumb base) turning the gesture into a pinch for a few frames, or the one finger left after a pinch.
- The retarget after the gesture (`probe(true)`, the target jumps to the surface at the centre of the view), so the next turn's pivot is nearer or farther.
**Zoom speed depends on where you pinch:**
- `NAV.dollyLog(pos, point, dlog)` multiplies the distance to the point under the fingers (`pointUnder(mx, my)`; no hit → the target). Pinching over a near surface (the translucent skin, a lobe's edge) moves the camera a little; pinching over the background or a far surface moves it a lot. The same holds for the wheel (`wheelPoint`).

## What to do
1. **Reproduce** on Playwright `devices['iPhone 13']` with CDP `Input.dispatchTouchEvent` (reuse `.claude/worktrees/checks/touch/touch.mjs` from the last step) on `#neurons` (first), `#body`, `#brain` and `#hippocampus`: (a) one-finger swipes of 100, 200, 400 px from the default pose, horizontal and vertical, logging the camera's distance to the target and to the place's centre every move and for 1 s after release; (b) a one-finger swipe that starts with a second finger touching for 2 or 3 events; (c) pinches with the same finger spread (e.g. 100 → 200 px) with the midpoint over the object's middle, over its edge, over the skin only (body), and over the background, logging the camera's distance to the target before and after. Give a table.
2. **Fix** what the reproduction shows, touch only:
   - **A one-finger orbit never changes the distance to the pivot.** If the box would force it, stop the turn at the wall (as for a too-far turn today) or let the camera go out of the box for the gesture and keep the distance — say which you chose and why, and keep `bounds.test.js` passing. No spring that pulls the camera in after a turn.
   - **A pinch zooms at the same rate wherever it is:** the distance the camera moves for a given finger spread is a fraction of the distance to the view's target (`focus()`), not to the point under the fingers; the camera still moves toward the point under the fingers (so it stays under them), and never past `stopDistance()` from the surface. Put the rule in `nav.js` as a pure function with tests.
   - A second finger for fewer than ~3 events (or under ~80 ms) does not start a pinch, if (b) shows it matters.
3. **The wheel:** measure the same pointing-dependence for the mouse wheel at 1440x900 (over the middle, the edge, the background). Report it; change it only if it is the same rule and the same one-line change, and then say so clearly (the mouse is the owner's other way in).
4. Do not change the default poses or the bounds rules.

## Files it may touch
`src/lib/explorer/engine/freecam.js`, `src/lib/explorer/nav.js`, `src/lib/explorer/nav.test.js`. If anything else must change, stop and say why.

## Acceptance
- Before/after table from the same scripts: distance to the target and to the place's centre after each swipe (must not change for a one-finger turn) and after each pinch (same ratio within 10 % wherever the midpoint is).
- Frames at iPhone 13 before/after for one swipe and one pinch on `#neurons`, `#body` and `#brain`, looked at by you, absolute paths.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; `check-explorer-bounds.mjs --only=brain` (known pre-existing "wheel out ... OUTSIDE after release" failure: say if anything else changes).
- Dropped: labels, other places' shots, build.
- Not tried on a real phone; the owner will.

## Numbers checked (14 December 2026)
- `nav.js`: `dollyLog` line 47 (distance to `point` times `exp(-dlog)`, not nearer than `stop`), `MOUSE_ORBIT_TURN`/`TOUCH_ORBIT_TURN`/`TOUCH_DEAD_ZONE_PX`/`orbitGain`/`deadZone` lines ~59-74, `orbit` ~80, `fitOrbit` ~97.
- `engine/freecam.js`: `stopDistance` line 50; pinch in `pointermove` (dolly toward `gesture.point`, then pan at its new depth); `endPointer` (one finger left of a pinch carries on orbiting; else `probe(true)`); wheel line 223 (`wheelPoint` from `pointUnder`, `NAV.wheelToLog`).
- Last step's numbers (iPhone 13, 390x664): touch orbit 29.2° per 100 px; pinch-out midpoint off-centre moved the centre about 60 px sideways.

## Rules
The brief rules (the explorer-step agent type has them). Port 5247; a main-checkout server for "before" runs on 5249 (stop it after). Another worker may be using 5243 and 5245. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy. Stop every server and Chrome you start.
