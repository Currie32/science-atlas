# Step 6s54: the buttocks and the groin's bright line (body level)

Planned by the coordinator, 28 December 2026, from whole-body review 9 ([realism-loop.md](realism-loop.md), faults 2 and 7). After 6s53 (both change the skin and its scan).

## What is wrong now
From behind (`backlow`, `back3ql`, `crotchupb`, `back`) the buttocks are a flat slab that ends in a level ledge from side to side. A real buttock is round, fullest at mid height and toward the midline; its fold is deepest near the midline, curves, and fades before the outer side. No reference shows a bare buttock from behind (`maalin-2020-f4side` is the side; `trovato-2022-f2c` wears briefs), so the fold's course follows general anatomy and is ours ("shape"): cite nothing for it.

## Numbers checked (review 9, on the field `bodySd` at `20a814f5`; cm; y height, z out from the midline, +x the back)
- At y 90 the back lies within 0.5 from z 5 to 11.
- From y 88 to 82 it steps in 2.2 to 2.5 at z 6 to 10 and still 1.7 at z 14, all at one height. Without the cut in `LEG_CARVES` (`legCut('B', 83.0, 8.5, 2.5, 2.4, 8.0, 2.6, 1.0)`, half width 8, level) the step is 1.7 and spread out.
- Buttock depth is surveyed: 24.58 (its test is in `kit/body/torso.test.js`); it stays.
- Groin: a short bright line each side at y 86, z 4 to 5.5, 95 degrees per cm: the rectus femoris bulge is cut off by the test `Math.abs(Y - e.c[1]) < e.r[1] + 6` in `legSd` (`kit/body/leg.js`), a step of 0.01 in the field. Without the bulge the turn there is 26.
- After 6s53 (merged 28 December): skin 38,762 of 40,000 triangles, package 358,298 of 409,600 bytes. The numbers above were not changed by it (it stops above y 116).

## What to build
1. **The gluteal mass** (`kit/body/torso.js`, the first of `solids`): round from side to side and from top to bottom, with a clear fullest point; the outer side slightly hollow behind the hip, as in a standing man. The cleft (`TORSO_RIDGES` / relief near y 85 to 95) may follow.
2. **The fold**: shorter, curved, deepest near the midline, gone by about z 12; the buttock's lower outline passes into the outer thigh without a ledge.
3. **The bulge's cut-off** in `legSd`: no step in the field (a wider window or a smooth end), for every solid it can touch, not only this one; say what it costs in time.
4. The blunt start of the groin fold at the front of each hip (`TORSO_RELIEF`, the inguinal groove), only if it is a small change of its first points.
5. Tests: the back at y 90 falls by at least 1.5 from its fullest point to z 14; the step from y 88 to 82 at z 14 under 0.8; the fold deepest at z under 7; the turn at the groin under 40 degrees per cm. The old code must fail them. The gap between the thighs (6s21) and the hips' girth and breadth stay.

## Files it may touch
`kit/body/torso.js`, `kit/body/leg.js`, their tests, `levels/body/skin.test.js`, `skin-scan.baseline.json` / `.allow.json`, `levels/levels.json`, `src/assets/first-body.*` (remade by its script if the first picture moves), this plan.

## Acceptance
- Before/after grids and reference compares of the hips, thigh and back regions, both looks; the views `backlow`, `back3ql`, `crotchupb`, `crotchup`, `back`, `side`, `side3q`, the default view.
- The numbers above, after. The skin scan of `hips`, `thigh`, `back`: no new hot spot.
- Triangles and package inside the limits. Related tests, eslint, the label check of `body` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). The skin stays see-through. One extra round of your own at most.
