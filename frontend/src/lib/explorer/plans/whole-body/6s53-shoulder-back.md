# Step 6s53: the back of the shoulder (body level)

Planned by the coordinator, 28 December 2026, from whole-body review 9 ([realism-loop.md](realism-loop.md), fault 1). Not at the same time as another step that changes the skin.

## What is wrong now
From behind (`backclose`, `shoulderback`, `axilla`, `back3ql`) the trunk is a barrel and the arm hangs beside it, with a deep trench between. On a real back (`trovato-2022-f2c`, `snodgrass-2021-f1b`) the teres major and the latissimus run from the blade to the back of the arm as one thick fold, the back wall of the armpit, and the rear deltoid runs in to the spine of the blade. 6s49 did the same repair in front (the trench was 4.8 cm there).

## Numbers checked (review 9, on the field `bodySd` at `20a814f5`; cm; y height, z out from the midline, +x the back)
- From y 130 to 138 the skin lies 5.5 to 6.5 under the straight line from the blade (x 11.7 to 12.9) to the back of the arm (x 6.0 to 6.2), deepest at z 15 to 17.
- A short bright edge at y 140, z 16 to 18.5, turns 171 degrees per cm: the flat top end of the arm's loft (`kit/body/arm.js`, the first knot of `rows`). With that knot's rear depth x 0.7 it turned 20 (tried).
- Skin 38,796 of 40,000 triangles; package 358,229 of 409,600 bytes.

## What to build
1. **The back fold of the armpit**: a flat thick band from the blade's outer part to the back of the upper arm, the mirror of `PEC_BAND` (`kit/body/torso.js`; built by `pecBand`, used in `trunkOnly`). Its lower edge is the fold; the armpit stays open between the two folds. Share the code of the band, do not copy it.
2. **The rear deltoid** (`kit/body/arm.js`, the third of `deltoid`) runs in toward the blade's spine instead of ending as a cap.
3. **The loft's end** no longer shows (the knot above, or whatever works without a sliver at the shoulder's top: see its comment).
4. If the blade's own swelling (`TORSO_RELIEF`, the shoulder blade) looks wrong beside the new band, adjust it; not the spine side of the back.
5. Tests: the depth under the straight line at y 130, 134 and 138 at most about 2 cm (say what you reach and why), the turn at y 140 under 40 degrees per cm, the armpit still open (the 6s43 tests stay). The old code must fail the new ones.

The section shapes are ours ("shape" in the code): no source gives them, so cite none. Chest breadth and depth, shoulder breadth and the arm's girth are surveyed: their tests stay.

## Files it may touch
`kit/body/torso.js`, `kit/body/arm.js`, `kit/body/index.js` (only the join), their tests, `levels/body/skin.test.js`, `skin-scan.baseline.json` / `.allow.json`, `levels/levels.json`, `src/assets/first-body.*` (remade by its script if the body's first picture moves), this plan.

## Acceptance
- Before/after grids and reference compares of the shoulder, back, chest and upper arm regions, both looks; the views `backclose`, `shoulderback`, `axilla`, `back3ql`, `shoulderfront`, `chest`, `side`, the default view. The front must not change by eye.
- The numbers above, after. The skin scan of `shoulder`, `back`, `upperArm`, `chest`: no new hot spot.
- Triangles and package inside the limits. Related tests, eslint, the label check of `body` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). The skin stays see-through; nothing inside is hidden to solve a fault. One extra round of your own at most.

## Result (28 Dec 2026)
Done. `kit/body/torso.js`: the pectoral slab's code now builds both bands (`bandSd`, `makeBand(def, dir, s)`); `BACK_BAND` is the new one. `kit/body/arm.js`: the rear deltoid has a tube to the blade's spine (`rear`), and the loft's first knot is 3.4 deep behind (was 4.9). The blade's relief and `index.js` are unchanged.

| | before | after | limit |
|---|---|---|---|
| under the line from blade to arm, y 130 / 134 / 138 (cm) | 6.80 / 6.46 / 5.64 | 1.73 / 0.49 / 0.49 | 2 |
| sharpest turn over the shoulder, z 16 to 18.5 (degrees per cm) | 208 | 27 | 40 |
| armpit top (6s43, y) | 129.25 | 129 | 129 to 132 |
| chest tape (cm) | 105.2 | 106.0 | 105.9 within 1.5 |
| skin triangles | 38,796 | 38,762 | 40,000 |
| package (bytes) | 358,229 | 358,298 | 409,600 |

Skin scan: shoulder facet 4 to 0 and crease 11 to 0 (left and right together); upper arm crease 0 to 7 and facet 0 to 1 (the corner where the new fold meets the arm, at y 129.5, z 17: a real corner, under the margin and under the high limit, so no allow-list entry); back and chest unchanged. The arm has more because the corner of the armpit moved onto it.

Left: at y 134 to 138 the line from blade to arm is nearly filled (0.5 cm), so there is little groove between the blade's muscles and the fold; faint shading patches on the upper back.
