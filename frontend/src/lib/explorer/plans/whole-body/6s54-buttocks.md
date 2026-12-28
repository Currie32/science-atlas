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

## Result (28 Dec 2026)
Done, with these changes from the plan.
- `kit/body/torso.js`: the gluteal ellipsoid is replaced by a slab of each side (`GLUTE_BAND`, built like the armpit bands; `bandSd` measures its face on its own, `faceOnly`, since the bands' formula puts a steep face up to 4 cm beyond its table). `index.js` unites it after the legs (within the leg's blend of 4.5 the fold would smear), with its own blend (`gluteBlend`) and a fade to the side and the top (`gluteWeight`). The cleft comes from the slab's inner edge; `TORSO_RIDGES` and the cleft groove are unchanged.
- The hollow behind the hip is a shallow ellipsoid carve (`HIP_HOLLOW`); deeper ones read as an oval patch, so it is faint.
- `kit/body/leg.js`: the rows' backs from y 83.5 to 97 are low (the thigh's line), the level fold carve is gone, and every solid and carve ends in a cubic ramp (window `r[1] + 8`, ramp from `+3`).
- Found on the way: a line across the backs of the thighs at y 80 (the trunk core's lower end); fixed with a first core row at y 79 like the one at 80 and a smooth inner cap.
- The inguinal groove is split so that only its upper end tapers.

| | before | after | limit |
|---|---|---|---|
| y 90: fullest at z; lower at z 11 / 12 / 14 (cm) | 8; 0.50 / 0.91 / 2.34 | 7.5; 1.54 / 2.51 / 4.23 | fall to z 14 at least 1.5 |
| back step, y 88 to 82, at z 6 / 14 (cm) | 2.21 / 1.67 | 2.45 / 0.35 | z 14 under 0.8 |
| fold: deepest at z; lowest at y; chord depth at z 5 / 13 (cm) | 10 to 11; level at 82.7; 0.31 / 0.60 | 5; 81.6 at z 5 rising to 84.6 at z 11; 0.73 / 0.23 | z under 7 |
| groin turn (degrees per cm, 0.1 cm samples) | 101 | 37 | 40 |
| leg field's largest step (cm) | 0.076 | 0.0002 | 0.002 |
| buttock depth (cm; survey 24.58) | 25.30 | 25.30 | within 1 |
| skin triangles | 38,762 | 39,086 | 40,000 |
| package (bytes) | 358,298 | 360,306 | 409,600 |

Time: `bodySd` in the hip and leg box about 9 percent slower (2.06 to 2.24 µs a call), `legSd` unchanged within noise. Skin scan: hips, thigh and back have no count over a limit outside the allow-list except 3 sliver edges in the left back at y 108.5 (the simplifier's; the field above y 106 is the same as before); no allow-list change.

Left: the fold's outline is a smooth arc, simpler than a real gluteal fold; the lower back above the buttocks still has faint shading patches; a faint line across the outer thigh at about y 80 was there before.

Coordinator's look at the merge (28 Dec): the smudge at the front of each hip is softer and a little lower, not gone (`crotchlow`, `side3q`, solid), so item 4 is only partly done.
