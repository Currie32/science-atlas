# Step touch-orbit-feel: the phone camera too sensitive and moving unexpectedly

The owner (14 Dec 2026, chat): "moving the camera on my phone can be too sensitive and not move in the expected way". Follows `touch-orbit-wall.md` (merged 13 Dec: an orbit that hits the camera box slides toward the pivot instead of losing the brain). One subagent turn, about an hour. **Visible** on touch screens only; mouse and keyboard must not change.

## What the code does now (`engine/freecam.js`, lines 152-208)
- One finger = orbit, with gain `k = 2π / H` (a full canvas-height swipe turns 360°; on a phone canvas about 600 px high that is 0.6° a pixel, a 60 px swipe 33°). Same gain as the mouse.
- The pivot is the surface point **under the finger** (`pointUnder`), not the centre of the view: touching near the edge of the object turns the view about that point, so the object swings across the screen. With the translucent body skin, the point under the finger may be the skin or something behind it.
- No dead zone: the first pixels of a tap already orbit; no smoothing of finger jitter.
- Two fingers: pan with the midpoint and dolly toward the point under it, both at once.
- `fitOrbit` slides an out-of-box orbit toward the pivot (reversible per gesture).

## What to do
1. **Reproduce first** on Playwright `devices['iPhone 13']` with one-finger drags by CDP `Input.dispatchTouchEvent` (the 13 Dec scripts were lost with the machine; rewrite a small one under `.claude/worktrees/checks/touch/`), on `#body` and `#brain` and one deep place (`#hippocampus`): slow and fast horizontal and vertical swipes, a swipe starting on the object's edge, a swipe starting off the object, a tap, a pinch. Log `window.__explorer.cameraPose()` and shoot before/after frames. Say what is "too sensitive" (degrees per cm of finger travel) and what moves unexpectedly (pivot jumps, view swinging off, slide, pinch drift).
2. **Fix** what the reproduction shows, touch only (`e.pointerType === 'touch'`), keeping the mouse exactly as it is. Expected, unless the reproduction says otherwise:
   - a lower touch gain: about 180° per full canvas height (half today);
   - a small dead zone (about 6 px) before a one-finger orbit starts, so a tap or a touch-and-hold does not nudge;
   - touch orbits about the view's centre target (as a phone user expects: the thing in the middle turns in place), not the point under the finger;
   - pinch: keep the dolly toward the point between the fingers, but do not let the pan and the dolly fight (say what you saw);
   - any light smoothing only if jitter shows.
   Put the gains and the dead zone as named constants in `nav.js` with a comment; test the maths in `nav.test.js`.
3. Do not change the bounds rules (`bounds.test.js`), the default poses or the mouse.

## Files it may touch
`src/lib/explorer/engine/freecam.js`, `src/lib/explorer/nav.js`, `src/lib/explorer/nav.test.js`, a freecam test if there is one. If anything else must change, stop and say why.

## Acceptance
- Before/after numbers from the same scripted swipes: degrees per 100 px, where the object's centre lands on screen after each swipe, the tap's camera movement (must be 0).
- Before/after frames at iPhone 13 for `#body` and `#brain` (absolute paths), looked at by you.
- A mouse drag (desktop 1440x900) gives the same pose before and after (scripted, numbers).
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean. `check-explorer-bounds.mjs --only=brain` (it has a pre-existing "wheel out ... OUTSIDE after release" failure on `main`: say if anything else changes).
- Dropped: labels (no overlay change), other places' shots, build.
- Not tried on a real phone (say so); the owner will.

## Numbers checked (14 December 2026)
- `engine/freecam.js` 343 lines: `startGesture` line 152 (pivot `pointUnder(a.x, a.y)` or the target), orbit gain line 194 `k = 2 * Math.PI / H()`, `fitOrbit` call line 197, pinch lines 184-191.
- `nav.js`: `orbit` line 60, `fitOrbit` line 80, `pan` line 95, `ELEV_MAX` 86° line 12.
- 13 Dec (`touch-orbit-wall.md`): phone default pose for brain pos `[0, 1.12, 38]` target `[0, -0.73, 5.44]` (iPhone 13, 390x664).

## Rules
The brief rules (the explorer-step agent type has them). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy. Stop every server and Chrome you start.
