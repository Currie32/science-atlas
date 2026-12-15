# Step 6s9: real legs (thigh, knee, calf)

From the realism-loop review of 15 Dec 2026 (`plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/review-1215/r-*.png`, git-ignored, may be gone). Seen at the default view. One subagent turn. **Visible** at `#body`. After 6s8 and 6s7 (one skin mesh).

## What is wrong now
- `kit/body.js` `pieces.leg` (line ~720) is one round tube through knots (buttock fold, mid thigh, above the knee, knee, calf, the sampled shin, ankle). From the front (`thighfront`, `kneefront`), the side (`thighside`, `kneeside`, `calfside`) and the back (`kneeback`, `calfback`) the thigh is a cone, the knee a hard kink between two tubes with no kneecap, and the lower leg a near-straight pipe (no calf belly, no taper into the Achilles; 6s5b left the back of the ankle a smooth column).
- A faint mottled band across the lower legs (`kneefront` bottom, `calfside`, `calfback` middle). Find out whether it is geometry (a knot of the leg tube, the shin samples) or shading (normals, the simplifier) before changing shapes.

## What to build (`kit/body.js`, the leg from the buttock fold to the ankle; pure, symmetric in z)
1. Keep the joint positions (`hip`, `knee`, `ankle`, `kneeHeight`, `crotchHeight`) and the foot of 6s5b. Build the surface from the bones and muscles, with `smin` blends small enough that the forms read:
   - **Thigh**: the quadriceps in front (rectus femoris down the middle, vastus lateralis broad on the outside, vastus medialis as the teardrop above the inner knee), the adductors filling the inner thigh high up, the iliotibial band as a flat groove down the outside, the hamstrings behind dividing above the knee. Cross-sections not round: the thigh is flatter on the inside.
   - **Knee**: the kneecap as a rounded plate, the patellar tendon below it to the tibial tuberosity, soft hollows either side of the tendon, the femoral condyles making the knee wider than the leg above and below; behind, the hollow (popliteal fossa) between the hamstring tendons.
   - **Calf**: the two heads of the gastrocnemius (the inner lower and bigger), the soleus showing at the sides below them, the belly narrowing into the Achilles tendon (join the 6s5b Achilles so the back of the ankle is a tendon with hollows beside it, not a column); in front, the shin bone's sharp inner edge and the muscles on its outer side.
2. Sizes: keep `upperThighCircumference`, `lowerThighCircumference`, `calfCircumference`, `ankleCircumference` (ANSUR II, `figures/body.json`) within 1 cm measured on the skin at their heights (add or keep a test). Every other size is "shape". Never invent a figure or a source.
3. Meshing: closed mesh, same bytes twice; triangle limit as 6s8 left it (up to 34,000 if needed, package under 400 KB; say so).
4. The skin stays see-through (owner, 15 Dec).

## Files it may touch
`src/lib/explorer/kit/body.js` (leg, the foot only where it meets the ankle), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js` (triangle limit as above), `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the circumference test.
- Shots at 1100x820, UI hidden, with `frontend/scripts/shoot-body.mjs`, before and after: `front`, `back`, `side`, `sider`, `thighfront`, `thighside`, `hips`, `kneefront`, `kneeside`, `kneeback`, `calfside`, `calfback`, `footback`, `ownerside`; add an inner-knee view. One line each of what still looks wrong compared with photos of a lean adult man's legs. Do not report done while the leg reads as tubes from any of them.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (15 December 2026, re-checked on `main` after 6s7, merge `06e3eec`)
- `kit/body.js` (1143 lines): `hip`, `knee`, `ankle` line 998; the shin samples 1017 to 1019; `pieces.leg` from line 1029; `FOOT_TOP` 539 and `footSd` 625 (6s5b's foot: change only where it meets the ankle); the leg's tube in `bodySd` line 1078 (the oval squeeze `kx` line 1077, the foot blend and the Achilles hollows 1079 to 1083).
- ANSUR II: `upperThighCircumference` 62.51, `lowerThighCircumference` 40.93, `calfCircumference` 39.23, `ankleCircumference` 22.93, `kneeHeight` 49.17 cm.
- Skin after 6s7: 29,750 triangles, `levels/body/body.test.js` cap 30,000 (raise up to 34,000 if needed, package under 400 KB; say so). 6s7 met closed-mesh failures from features thinner than about 2 cells (0.5 cm): keep relief at least that thick.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
