# Step 6s8: real arms (shoulder cap to wrist)

From the realism-loop review of 15 Dec 2026 (`plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/review-1215/r-*.png`, git-ignored, may be gone). The worst fault a person sees at the default view. One subagent turn. **Visible** at `#body`. Body steps run one at a time (one skin mesh).

## What is wrong now
- `kit/body.js` `pieces.arm` (line ~714) is one round tube through six knots (joint centre, deltoid, biceps, elbow, forearm bulge, wrist) with circular radii: from the front (`front`, `armfront`), the side (`armside`, `side`) and the back (`armback`, `back`) the arm is a smooth pipe of nearly one width from the shoulder to the wrist.
- No deltoid cap (the shoulder's round from the front and the V of its insertion half way down the arm), no biceps belly in front or triceps mass behind, no elbow (olecranon point behind, the two epicondyles, the hollow in front), no forearm shape (the flexor-extensor bulk just below the elbow, flatter and wider front to back than side to side, tapering to a flat, wider-than-deep wrist).
- Small dark tick marks at the wrist where the hand meets the forearm (`backlow`, `thighfront`, `armback`, `abdomen`).

## What to build (`kit/body.js`, the arm from the shoulder joint to the wrist; pure, symmetric in z)
1. Keep the arm's axis, joint positions and lengths (`bodyFrame`: `P0`, `elbow`, `wrist`, `upperArmLength`, `forearmLength`); build the surface round them from the bones and muscles, joined with `smin` blends small enough that the forms read:
   - **Deltoid**: a cap over the shoulder joint, from the collarbone, acromion and shoulder blade's spine to a pointed insertion about half way down the upper arm on the outside; replace or reshape `pieces.deltoid` so it joins the trapezius and pectoral sheet of 6s4 without a crease.
   - **Upper arm**: biceps as a long belly in front (highest about two thirds down), triceps behind (its long head toward the body, a flatter tendon plate above the elbow), the brachialis showing at the sides near the elbow. Cross-sections oval (deeper front to back than side to side), not round.
   - **Elbow**: the olecranon as a blunt point behind, the medial epicondyle as a small knob on the inner side, the lateral one fainter, a soft hollow in front (the cubital fossa).
   - **Forearm**: the brachioradialis and extensor mass on the outer side and the flexor mass on the inner side bulging in the upper third; the lower half flatter and tapering to the wrist; the wrist wider (side to side across the palm) than deep, with the ulna's head a small knob on the little-finger side.
2. Fix the dark ticks at the wrist (find whether they are the hand's tendon tubes, a thin sliver of the hand piece outside the forearm, or the simplifier; say what in a commit message).
3. Sizes: keep `bicepsCircumference`, `forearmCircumference`, `wristCircumference` (ANSUR II, `figures/body.json`) within 1 cm when measured on the skin at their heights (add a test that measures them). Every other size is "shape" in a comment. Never invent a figure or a source.
4. Meshing: `levels/body/skin.js`, closed mesh, same bytes twice. The skin is at 27,856 triangles against the test's limit of 30,000; the limit in `levels/body/body.test.js` may go up to **34,000** if the arms need it (reason: arm relief; the package must stay under 400 KB) — say so in the report.
5. The skin stays see-through (owner, 15 Dec): do not change its opacity or make it solid.

## Files it may touch
`src/lib/explorer/kit/body.js` (arm, deltoid, the hand only where it meets the wrist), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js` (the triangle limit, as above), `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new circumference test.
- Shots at 1100x820, UI hidden, with `frontend/scripts/shoot-body.mjs`, before (your worktree first) and after: `front`, `back`, `side`, `sider`, `armfront`, `armside`, `armback`, `shoulder`, `shoulderside`, `shoulderback`, `hand`, `handback`; add an `elbow` close view from behind and one from the inner side. Look at every one yourself; one line each of what still looks wrong compared with photos of a lean adult man's arm. Do not report done while the arm reads as a pipe from any of them.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (15 December 2026)
- `kit/body.js` 838 lines: `bodyFrame` 668, arm axis 673 to 684, `pieces.deltoid` ~713, `pieces.arm` 714 to 718 (`R`: 5.0 s, 4.8 s, biceps/TAU·0.96, 4.3 s, forearm/TAU·0.96, wrist/TAU), `bodySd` 762, the arm's tube 791.
- Body package `body.96b9e6dc8b` (after 6s5b), data 275 KB; skin `ERROR` 0.042 cm, 27,856 triangles, test limit 30,000 (`levels/body/body.test.js` line 74).
- ANSUR II figures in `figures/body.json`: `bicepsCircumference` 35.81, `forearmCircumference` 31.01, `wristCircumference` 17.59, `upperArmLength` 33.52, `forearmLength` 26.79 cm.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
