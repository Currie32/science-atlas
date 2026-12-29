# Step 6s57: the shoulder's top and the arm's outline (body level)

Planned by the coordinator, 29 December 2026, from whole-body review 9 ([realism-loop.md](realism-loop.md), fault 5), after 6s55.

## What is wrong now
Against the background, from the front (`shoulderfront`, `armfront`, `chest`, `elbowfront`, the default front view), the shoulder's top is a flat shelf with a corner, and the arm's outer side is straight pieces with corners. Two causes:
1. **The shape**: the top is level from z 16 to 21 (y 146.1 to 145.3) and then drops 3.5 cm in 3. On `trovato-2022-f2a` and `maalin-2020-f4front` the line from the neck slopes down over the trapezius to the acromion, makes a slight step there, and rounds over the deltoid in one full curve.
2. **The mesh**: vertices 1.2 (shoulder top), 1.6 (upper arm) and 1.7 cm (forearm) apart, against 0.6 on the vault, which got its own tier for the same fault (6s39).

## Numbers checked
Review 9's, on the field at `20a814f5`, before 6s53 changed the back of the shoulder: measure again first. Skin now: 38,932 triangles (cap 40,000), package 359,096 of 409,600 bytes (6s55). The vault's tier cost about 2,450 triangles. The cap is our own, last raised in 6s24 (`levels/body/body.test.js`); it may go to **43,000** here if the phone limits of `body` (`check-level-limits.mjs`) and the package's bytes stay inside theirs.

## What to build
1. **The shape first** (`kit/body/arm.js`: the deltoid's heads, the loft's top; `torso.js`: the outer end of the trapezius): the slope, the acromion's slight step, the round of the deltoid. Biacromial breadth, bideltoid breadth and acromion height keep their tests.
2. **Then a tier** for the strip seen as an outline from the front and back (shoulder cap and outer arm down to the elbow), as `VAULT_TIERS` does with `regularize`; both arms by `mirror`. Not the whole arm. First see what the shape alone gives.
3. A test on the outline itself: from the front, the largest turn between neighbouring pieces of the silhouette over the shoulder and the outer upper arm, in degrees; the present mesh must fail it. (The scan does not measure outlines: `docs/LOOSE-ENDS.md`, 6s32.)

Not in this step: the back fold, the ridge above the elbow, the ulnar head.

## Files it may touch
`kit/body/{arm,torso}.js` and their tests, `levels/body/skin.js`, `levels/body/{body,skin}.test.js`, `skin-scan.baseline.json` / `.allow.json`, `levels/levels.json`, `src/assets/first-body.*` (remade by its script), this plan.

## Acceptance
- Before/after grids and compares of the shoulder, chest, arm and neck regions, both looks; the views named above, `shoulderback`, `backclose`, `axilla`, the default view.
- The skin scan of those regions: no new hot spot, and none at the front fold (6s49) or the back fold (6s53).
- Related tests, eslint, the label check of `body` at 1100x820, the phone limits of `body`.

## Rules
The brief rules (the explorer-step agent type has them). The skin stays see-through. One extra round of your own at most.
