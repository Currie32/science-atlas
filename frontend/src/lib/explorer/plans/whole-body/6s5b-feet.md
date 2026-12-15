# Step 6s5b: feet and ankles, second pass

6s5 (merged 15 Dec 2026) gave separate fingers and five separate toes, but the coordinator's review of its last shots (`.claude/worktrees/checks/shots/hands-after/r4-*.png`, git-ignored, may be gone) found the feet still model-like. The owner's rule (`docs/DECISIONS.md` 2026-12-14): verify from many directions and do not call it done while it looks wrong. One subagent turn. **Visible** at `#body`. Before 6s6 (same skin mesh).

## What is wrong now
- From the side the foot is a long wedge with a flat sole and a squared heel, like a shoe; a real foot has a heel that rounds up behind, a medial arch lifted off the floor, the ball of the foot, and the toes resting on the floor with a slight curve.
- From behind the heel is a block with a flat back; the hollows beside the Achilles look gouged.
- The lesser toes are short pegs of one thickness; real toes have a rounded pulp, a visible joint, and touch each other; the fifth toe curls in.
- A thin ring round each lower leg at a fixed height (about y 23 to 24), already on the live site before 6s5. The 6s5 worker showed it is not the leg field (no kink), not a slab seam (moving SLAB did not move it) and not the simplifier. Find the cause first (another mesh or object at that height, a clipping plane, the skin's depth pre-pass, a level package's ground or shadow) with a shot of the leg with the skin's other passes switched off one at a time; fix it wherever it is, or stop and report what it is if the fix is outside the body level.

## What to build
1. The ankle ring: cause, then fix.
2. The foot from its bones outward (shape): calcaneus (heel rounding up behind, narrower than the forefoot), the medial arch (the inner border lifted 1.5 to 2 cm between heel and ball), the lateral border on the floor, the ball pad, the metatarsal heads' arc, the malleoli (the inner one higher and more forward), the Achilles tendon as a soft cord into the back of the heel.
3. Toes: rounded pulps, a visible joint, toes touching side by side, the fifth curling in, nails set in the toe with a rounded edge.
4. Tests: the existing foot tests (foot length, ball breadth, bimalleolar breadth, five toes) pass; a new test that the inner border is off the floor at mid-foot; closed mesh; same bytes twice.

## Files it may touch
`src/lib/explorer/kit/body.js` (foot, ankle, lower leg only), `kit/body.test.js`, `levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake), `scripts/shoot-body.mjs` (views). For the ankle ring, whatever file holds its cause, after saying what it is in a commit message.

## Acceptance
- Shots at 1100x820, UI hidden, with `frontend/scripts/shoot-body.mjs`, before (your worktree first) and after: `foottop`, `footouter`, `footback`, a new inner view that sees the arch (place the camera low between the feet, or hide the other foot by moving the camera under the floor plane's edge), `footfront`, `ownerside`. Look at every one yourself; one line each of what still looks wrong compared with photos of a real adult man's bare foot.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (15 December 2026)
- Body package after 6s5: `body.7068016c6b`, data 286 KB (limit 400 KB); skin `ERROR` 0.04 cm, `CELL` 0.25 cm, about 27,000 triangles (the test's limit 30,000).
- Shot views in `scripts/shoot-body.mjs`: `ownerside` [[0,98,330],[0,90,0]], `footinner` [[-60,3.2,0.2],[-6,3.4,4.5]] (sees only the toes).

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
