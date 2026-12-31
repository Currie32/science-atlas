# Step 6s58: the spinal cord's own smooth line (body level)

Planned by the coordinator, 30 December 2026, from whole-body review 10 ([realism-loop.md](realism-loop.md), fault 2). Small: no skin, no triangles.

## What is wrong now
From the side (`profile`, `neckside`, `face3q`, `side3q`, whole body `side`) the cord hangs straight down from the brainstem and then turns 31 degrees backward within 1.5 cm at y 155.4 (26 degrees per cm), with a second small S at y 146. `cordLine` (`levels/body/anchor.js`) places it at a depth under the skin of the back, so it copies the corner of the nape and would copy every later change of the back (6s59 changes the loin next).

## Numbers checked
Review 10's, on package `body.09887f32bb`; the script is `.claude/worktrees/checks/review10/cord.mjs` in the main checkout. Top (3.12, 160.20), length 42.3 cm, tip near y 118.7. The cord's depth has no measured source (`docs/LOOSE-ENDS.md`, 6-0d); the shape is our estimate and the text must not say otherwise.

## What to build
1. The cord follows **its own line in the body's frame**, one smooth curve through a few knots, not the skin: from the brainstem's end, in the direction in which the brainstem ends, a gentle forward bow through the neck (deepest forward about the middle of the neck), a gentle backward bow in the chest, and forward again toward the tip. The knots are placed by looking at where the present line lies between the bends, so it stays as deep under the skin as now where it does not bend.
2. No step in direction where it leaves the brainstem.
3. `DEPTH` and `depthAt` go if nothing else uses them; `backX` stays for the tests.

## Tests
No turn over 6 degrees per cm anywhere along the line, the join with the brainstem included (the present line must fail it); length, tip height and top as they are now; the middle of the cord 2.5 to 6 cm from the skin of the back all the way; no part of the cord outside the skin. The present cord tests stay.

## Files it may touch
`levels/body/{anchor.js,body.test.js}`, `levels/body/bake.js` only if it calls what goes, `levels/levels.json`, `src/assets/first-body.*` (remade by its script), this plan.

## Acceptance
Before/after of `profile`, `neckside`, `face3q`, `side3q`, `side`, `back`, `nape` (see-through; the skin's mesh must be unchanged to the byte, so no scan and no solid look). Related tests, eslint, the label check of `body` at 1100x820.

## Rules
The brief rules.

## What was built (31 December 2026)
`cordLine` is a cubic spline through six knots (`KNOTS` in `anchor.js`), clamped at the top to 4 degrees back of straight down (the brainstem ends at 4.5, measured on its mesh), with no curvature at its lower end. Our estimate; no knot is from a measurement. `DEPTH` and `depthAt` are gone.

| | Before | After |
|---|---|---|
| Largest turn, degrees per cm | 32 (at y 155.7) | 2.5 (at y 154.3) |
| Direction where it leaves the brainstem (positive: back) | -19.8 | 3.8 |
| Tip height, cm | 118.73 | 118.4 |
| Distance from the skin of the back, cm | | 3.9 to 5.7 |

"From the skin of the back" is measured to the nearest point of the back's outline on the midline: straight back, the top of the cord (which is the brainstem's end) is 6.2 cm in, behind the hollow of the nape. The skin and every other array of the package are unchanged to the byte (only `cord.position` and `cord.normal` differ).
