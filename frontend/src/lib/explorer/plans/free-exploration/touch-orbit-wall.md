# Step: one-finger rotate on a phone keeps the object in view

Owner, 13 December 2026 (chat): "When I'm using my phone, using one finger to rotate doesn't work well. Fix this." One subagent turn, under an hour, a small diff. **A visible change** to how dragging feels everywhere, mostly on phones.

## The problem (found by the coordinator)
Phone emulation (Playwright `devices['iPhone 13']`, 390x664) on the brain: the default camera is at `pos [0.3, 1.92, 31.0]`, `target [0.3, 0.27, 5.46]`. That z is exactly `nav.bounds.max[2] = 31` of `places/brain.js`: in a tall, narrow view `fitWidth` backs the camera off to the edge of the box. A one-finger drag of 60 px to the right then gives (pose logged every 15 px):

```
down    pos [ 0.30, 1.92, 31.00]  target [0.30, 0.27, 5.46]
move10  pos [-7.44, 1.92, 29.80]  target [0.24, 0.27, 5.45]
move20  pos [-8.33, 1.92, 27.47]  target [5.68, 0.27, 6.13]
end     pos [-7.01, 1.92, 27.19]  target [7.65, 0.27, 6.29]
```

`engine/freecam.js` `pointermove` turns the camera about the pivot with `NAV.orbit` and puts it there, outside the box; `update()` then springs the camera back with `NAV.springBack(NAV.overshoot(...))` through `translate`, which moves position and target together. So the orbit keeps turning the view direction while the position is held at the wall: the camera turns away from the brain and a 120 px swipe leaves an empty screen. A vertical drag does the same (`max y 4.5`). On a desktop the default view is nearer, so it happens only near the box's walls. The touch events themselves arrive fine (pointer events, `pointerType 'touch'`, `touch-action: none` on the canvas, nothing over the canvas).

## Change
1. **An orbit never leaves the bounds by turning away.** In `nav.js` add a pure function, e.g. `fitOrbit(pos, target, pivot, inside, minScale)`: given a pose from `NAV.orbit` and a test `inside(p)` (from `overshoot(p, b).lengthSq() === 0`), if `pos` is inside, return it unchanged; else slide the camera (and the target by the same vector) along the line to the pivot, `pivot + (pos − pivot)·s`, with the largest `s` in `[minScale, 1]` that is inside (bisection is fine; works for box and sphere bounds). Sliding toward the pivot keeps the view direction and keeps the pivot under the finger, so the object stays in view and comes a little nearer. If even `minScale` (e.g. 0.35, and never nearer than `stopDistance()` to the pivot) is outside, or the pivot itself is outside the bounds, return `null`: the caller keeps the old pose for that move (the orbit stops at the wall).
2. Use it in `engine/freecam.js` for the orbit branch of `pointermove` (mouse and touch: same code path), before `moveTo`. Pan and pinch are unchanged.
3. Nothing else changes: speed (`2π / H`), the pivot under the finger, the spring for flying and wheel, the brain's bounds.

## Files it may touch
`nav.js`, `nav.test.js`, `engine/freecam.js`. Nothing else; ask in the report if you need more.

## Acceptance
- Unit tests in `nav.test.js`: an orbit inside the box is unchanged; an orbit that leaves a box comes back inside with the same view direction (within 1e-9) and the pivot on the same view ray; an impossible one returns `null`; a sphere-bounds case.
- `npm run heavy -- npx vitest related --run src/lib/explorer/nav.js src/lib/explorer/engine/freecam.js`.
- **Phone drag** (port 5237, through the lock): the coordinator's script `.claude/worktrees/checks/touch/drag2.cjs` (repo root; `URL=http://127.0.0.1:5237/ node .claude/worktrees/checks/touch/drag2.cjs x`, then `y`) drags one finger 60 px from the centre and logs the pose; copy it into your own shots folder and point it at your server. Extend it to drag 200 px. After the change the brain must still fill most of the screen at the end (look at the screenshot), and the target must stay within the brain's extent (|x| < 8, y −7 to 5). Run it **before** the change too and keep both screenshots.
- Desktop sanity: the same drag with a mouse at 1440x900 (`page.mouse`) on the brain: the brain turns as before (screenshot).
- Bounds check: `check-explorer-bounds.mjs --only=brain`. It already fails on `main` ("wheel out ... OUTSIDE after release"): say whether that changes. Do not fix it in this step.
- Shots to `.claude/worktrees/checks/shots/touch-orbit/`.
- Dropped: label checker (no labels or picture change), bake, build, full vitest (only the camera input changes).

## Numbers checked (13 December 2026, `main` before 6-0c)
- Default phone pose above; brain `nav.bounds` `min [−7, −6.5, 0]`, `max [8, 4.5, 31]` (6-0c, merging soon, makes it `[−8.5, −8, 0]` / `[9, 5.5, 31]` and `fitWidth` 17: still `max z 31`, so the phone view stays at the wall).
- `ELEV_MAX` 86°; orbit gain `2π / canvas height` (664 px on the phone: 60 px ≈ 33°).

## Rules
The brief rules (the explorer-step agent type has them). Worktree `.claude/worktrees/cd-touch-orbit`, port 5237 only; heavy jobs through the lock; one background wait command; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after each working part. Stop your server and any Chrome you started. Don't merge, push or deploy.
