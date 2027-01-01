# Step 6s61: the nape as one long hollow (body level)

Planned by the coordinator, 1 January 2027, from whole-body review 10 ([realism-loop.md](realism-loop.md), fault 3), for after 6s60. A small skin step: shape only.

## What is wrong now
In profile the back of the neck is two straight lines that meet in a corner. Measured on the field (midline, after 6s59; x to the back, cm):

| y | 165 | 162 | 160 | 158 | 157 | 156 | 155 | 154 | 153 | 152 | 150 | 148 | 146 | 144 | 142 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| back x | 10.55 | 9.93 | 9.20 | 8.35 | 7.95 | 7.77 | 7.93 | 8.36 | 8.75 | 8.99 | 9.25 | 9.36 | 9.63 | 10.20 | 10.40 |

It leans in by 23 degrees down to y 158 and out by 23 degrees at y 154: 46 degrees in 4 cm. Below it comes a flat shelf (y 150 to 147, 3 degrees), then a step (17 degrees at y 145) and a shelf again (y 142): two corners more.

## Numbers checked
| What | Value | Source |
|---|---|---|
| Cervical arrow: level distance from the kyphotic apex to the neck's deepest point, men 20 to 29 / 30 to 39 | 68.0 (middle half 55.8 to 78.7, n 126) / 69.7 mm (58.8 to 80.9, n 90) | 10.3390/ijerph20054131 (Crossref: Int J Environ Res Public Health 20, 2023), table 2, read as PMC10001505 (the table's head says cm; the values are mm) |
| the same, other studies | 5.4 ± 1.5 and 6.9 ± 1.9 cm | `yin-2026`, `roggio-2023` (review 10) |
| Ours now | 4.6 cm (12.38 at y 132 less 7.77 at y 156) | measured |
| C7 spine's height | y 151.7 (`cervicaleHeight`) | the survey |
| Neck's least girth | 39.76 ± 1 cm, held by `head.test.js` | the survey |
| Neck now at y 154 | half width 6.18, so 12.4 wide | measured |
| Height of the deepest point | y 154 to 157: our estimate | |

## What to build
1. One hollow from under the occiput (y about 161) to the C7 spine: arrow 5.4 to 6.2 cm, turning by at most 9 degrees per cm anywhere (the present shape must fail both).
2. C7 as a soft low bump at y 151 to 152, then one even slope into the upper back: no shelf at y 150 to 147, no step at y 145. Find what makes the step (the trapezius tube's upper end, or the torso's top row).
3. From behind, two soft columns (the neck's extensor muscles) with a faint furrow between them that fades above C7. Nothing drawn hard.
4. The girth that the back loses: first let the front of the neck come forward a little below the larynx (a neck leans forward), then the sides. The neck must not get wider as seen from the front: it already reads as a column.

Take care: the spinal cord's line (`levels/body/anchor.js`, `KNOTS`) must stay 2.5 to 6 cm under the skin of the back (its test); move its knots if needed, in one smooth curve. The occiput and the crown stay as they are (their tests in `head.test.js`). Skin room: about 340 triangles under the phone limit, so no new tier.

## Files it may touch
`kit/body/{head.js,index.js,torso.js}` and their tests, `levels/body/{anchor.js,body.test.js,skin.test.js}`, `skin-scan.baseline.json` / `.allow.json`, `src/knowledge/sources.json`, `levels/levels.json`, `src/assets/first-body.*`, this plan.

## Acceptance
Grids before and after of the head, neck, shoulder, back and whole-body regions in both looks; the compare with `marcolin-2026-f11a`; the skin scan with no new hot spot; the two tests above; the body's phone limits; related tests, eslint, labels of `body` at 1100x820. Look at the first shape from the side before any fine work.

## Rules
The brief rules. One extra round of your own at most.

## Done (1 January 2027, two workers)

**Built** (`kit/body/head.js`, "the nape (6s61)"; `index.js` reads the parts' field at `x + napeShift`): the midline follows `NAPE_ANGLES`, a warp that never changes the outline from the front. Round 2, as the
coordinator decided: the front comes forward at most 1.0 cm (y 146.5) and 0.7 (y 150.5); the hollow is deepest at y 155.2; the back corners of the neck are fuller (`NAPE_CORNER`); the columns are fainter (`NAPE_COLUMNS` a 0.4) and
the warp is narrower high up (`NAPE_SIDE_HIGH`, clear of the ears: with the wider one two edges of the mesh behind the left ear were not closed).

| What | Before | Now |
|---|---|---|
| Cervical arrow (cm) | 4.6 | 5.46 (test 5.4 to 6.2) |
| Deepest point | y 156 | y 155.2 |
| Largest turn y 161.5 to 138 (degrees per cm) | 20.7 | 9.0 (test under 9; no margin) |
| Neck's least girth, level (cm) | 39.81 | 38.80 (test 38.76 or more; 0.04 margin) |
| Mentocervical angle (degrees) | 103.3 | 102.8 (`face.test.js` unchanged) |
| Cord under the skin of the back (cm) | | 3.49 to 4.94 (knots unchanged) |

The girth is still measured level, as before: square to the neck's axis was tried and gives no better figure at the neck's own lean (7 degrees), so the test is unchanged.

**Fragile:** `skin.test.js` "6s57" (the shoulder's outline from the front) depends on the mesher's tie-breaking, not on the shape: any change to the nape renumbers the vertices and can move its worst turn
between 10 and 12.6 degrees (limit 11). `NAPE_CORNER.h` is 0.71 (0.70 gave 12.6). A finer `SHOULDER_TIERS` error or a wider limit would end that (not in this step's files).

**Seen and left:** the C7 end of the hollow reads as a slight corner on the coarse mesh in `profile` and `neckside`; the front of the neck near the notch of the breastbone is a little polygonal in `neckside`, as on `main`.
