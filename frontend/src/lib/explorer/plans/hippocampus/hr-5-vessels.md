# Step hr-5: the hippocampus's vessels as trees, and a first view that shows the margin

Written by the coordinator, 1 January 2027, for `hippo-real`, after hr-4 ([hr-3-outline.md](hr-3-outline.md), "hr-4 built"). One small step, one agent. The slice (steps 2 on) does not change.

## What is wrong now
- The solid is covered with about 450 short loose squiggles (`vesselLines()` in `kit/hippoSkin.js`: "very fine red vessels scattered over the alveus", 260, and 190 on the gyrus) that start nowhere and join nothing; the bigger veins start at the fimbria's edge but not from a vein. Real ones are trees.
- Step 1 looks at the outer side: the beaded margin of the dentate gyrus and the fissure, its best part, show only when the visitor turns it.
- The fimbria ends in a knife point on the head; a hairline seam shows at the front of the head.
- In step 1's view the tail closes in a pinched point where the painted streaks and vessels run together like a fan, with a dark nick beside it and a burnt-out white highlight on its end. It reads as a balloon's knot.

## Numbers checked (1 January 2027)
| What | Value | Source |
|---|---|---|
| Hippocampal arteries (the ones along the fissure) | 0.5 mm wide, 0.2 to 0.8 | Spallazzi 2019, 10.1016/j.nicl.2018.11.019, read as PMC6413539 (it quotes Marinkovic 1992) |
| Straight arteries that leave them into the sulcus | 0.09 mm | the same |
| Veins under the ventricle's lining (on the alveus) and arteries inside | 0.05 to 0.2 mm | 10.1016/j.neuroimage.2022.118957, read as PMC9484293 (it quotes Duvernoy 2013) |
| Layout | the veins on the alveus branch from a large vein along the groove between fimbria and dentate gyrus | the same, text of its figure of the vessels |
| Three arteries as a rule: front (head, uncus), middle and back (body, tail); their number varies | | the same as the first |

1 unit = 1.2 mm; widths in `vesselLines()` are half widths in units. How far apart the trees stand has no source: our estimate, said so in the plan's record. Put both papers into `sources.json` after reading what is used (Crossref check).

## What to build
1. **Veins on the alveus** (ventricle side) as trees: about a dozen trunks (0.1 to 0.2 mm wide) that leave the groove beside the fimbria at uneven distances, run outwards over the white sheet, fork two to four times, each branch thinner than its parent (the cubes of the branches' widths add up to the parent's cube), ending at about 0.04 mm. They wander softly, never cross each other, and share the surface unevenly. On the head they follow the sulci between the swellings. They lie under a clear lining, so their edges are soft and the thinnest are faint.
2. **The fissure**: the longitudinal vessel is fed by two or three arteries of 0.3 to 0.6 mm that come from the gyrus's side; the small vessels between the teeth branch from it. Tubes and painted lines must be the same vessel where they meet, with no loose end.
3. **The gyrus**: the pial arteries as trees too, from trunks that come round its medial edge. No loose pieces.
4. Delete every scattered squiggle.
5. **The first view** (step 1 and its labels): turned so that the beaded margin, the fimbria and the head's swellings show together, the whole organ still in the frame; the arrival from the brain must not jump (check how the brain's view hands over). Keep the gold ring of the cut in sight.
6. If it is small: the fimbria begins as a thin sheet that widens out of the alveus, not a point, and the seam at the head's front closes.
7. **The tail's end**: a rounded, closed end that thins out under the fimbria (the head's front was repaired the same way in hr-4), no fan of streaks, no nick, no burnt highlight.

Sharpness: the painted picture is 1024 x 1024 and soft nearer than about 5 mm. Do not enlarge it unless the package stays under 1.05 MB (`data.bin` 850,561 bytes now).

## Files it may touch
`kit/hippoSkin.js`, `kit/hippoOrgan.js`, `levels/hippocampus/`, `hippocampus.test.js`, `levels/levels.json`, `places/layout.js` (its line) if the view needs it, `levels/{brain,body}` only if their bake changes, `pins/hippocampus.json`, `src/knowledge/sources.json` and the parts of the hippocampus, this plan.

## Acceptance
- Look at the vessels alone after the first version, before fine work: step 1, the margin, the head from the front and above, the gyrus, and close at about 10 mm.
- Tests: every vessel line but a trunk starts on its parent; no child wider than its parent; the widths in the ranges above; no two veins cross; seeded.
- Before and after pictures of step 1 and those views; steps 2 to 5 unchanged; the brain's arrival.
- Phone limits (206k of 235k triangles, 44 of 45 calls), labels at 1100x820, related tests, eslint, a second bake "up to date".

## Rules
The brief rules. One extra round of your own at most.

## First round built (1 January 2027)

Done (acceptance items 1 to 4, most of 7):
- `kit/hippoSkin.js` `vesselLines()`: seeded trees. A collecting vein in the groove (b 17.4), 11 trunks (0.1 to 0.2 mm) with forks (Murray), two along the head's sulci, no vein crosses another; three pial trunks with hippocampal arteries into the fissure, four smaller pial trees, branches over the underside; the fissure's artery in six lengths meeting end to end; straight twigs between the teeth. All 450 squiggles gone. `radiusAt` moved here; widths are true on the surface.
- `kit/hippoOrgan.js` `fissureVessels()` makes its tubes from the same lines (role fissure, twig, feeder).
- Tail: thinner at its end, longer rounded cap; `skinTone` turns into one mottled tone over both ends (no fan, no burnt spot) and fades across the join b = 0 / B_TOTAL.
- `hippocampus.test.js`: tree tests and the join and tips test, 27 pass; eslint clean on the three files.
- Numbers: hippocampus package `fc31e3a8e5`; body and brain re-baked (`radiusAt`, `skinTone`).
- Estimates to say in the record: how far apart the trees stand; the collecting vein's width (0.36 mm half-sum of its trunks' cubes); pial trunk widths (about 0.7 mm).

## Next round

### Decided by the coordinator after looking at both grids (1 January 2027)
- **The veins on the white sheet are right.** Keep them; only the collecting vein changes (below).
- **The arteries on the gyrus are far too thick** (views `medial`, `margin`, `gyrus`): the trunks look about 1.2 mm wide beside teeth of 2.4 mm. Check first that a full width was not used as a half width. Trunks at most 0.5 mm wide (the measured mean of the hippocampal arteries), most 0.3 to 0.4, side branches 0.15 and less; more of them and finer; softer colour (they lie under the pia). In `gyrus` they start as blunt stubs in the open: a trunk has to come out of the groove at the gyrus's outer edge (the collateral sulcus), not out of nothing.
- **The collecting vein:** at most 0.5 mm, wandering, its width changing along it, half hidden in the groove beside the fimbria; the trunks join it at a slant, in pairs and at uneven distances, not as rungs.
- **The head's front pole:** the swellings' sulci must fade out at least 4 mm before the pole, so that the front is one rounded dome, no star of creases. Search the hairline for 20 minutes at most.
- **The tail from behind:** the same grey-pink pia as the gyrus on its lower side, going over softly into the white sheet on its upper side; no plain cream ball, no sharp shading edge.
- **Order:** the arteries and collecting vein; the first view (1); the fimbria's start (2); pole and tail (3 to 5); then everything under "Not run" (7). Stop adding shape work when 130k tokens of context are used and do 7, so that the step can be merged.


Still to do:
1. **First view (item 5), not started.** `YAW = 1.4, PITCH = 0.3` in `levels/hippocampus/runtime.js` shows the outer side. Try yaw about -1.4 to -1.9 (head to the right, medial side to the camera), pitch 0.4 to 0.6; then `WHOLE_SPOT` and the step 1 label `side`s in `bake.js`, `labels:pins`, the gold ring in sight. The brain's arrival is safe: the solid turns only 1.4 s after arriving (turn = 0 on arrival).
2. **Fimbria's start (item 6), not started.** `buildFimbria` `grow(r)` starts at s 0.14 as a point (0.02). Plan: at the start keep the width, no thickness, centre sunk into the surface (b about 16.4, scaled by `radiusAt`), easing to the fixed offset by s 0.36.
3. **Hairline at the head's front: still there** (view `front`): a straight line from the front pole towards the medial-upper side (b about 13 to 16). Not the colour join. Not yet found: check the fimbria's first rings, and normals round ring 4 to 10 at columns b 9 to 13.
4. **Radial creases round the front pole** (views `front`, `headfront`): the head's sulci and the outline converge on one point.
5. **Tail from behind** (view `tail`): smooth and plain, a sharp shading edge where the cap begins; `outlinePoint`'s end blend (s 0.93 to 1) still has the fold when the cap starts closing; try 0.84 to 0.95.
6. **Looks:** in the margin view the collecting vein is strong and straight and the trunks leave it like the rungs of a ladder (more slant at their start, more wander, lower alpha); pial arteries a little bold from the medial side.
7. **Not run:** `sources.json` (10.1016/j.nicl.2018.11.019 and 10.1016/j.neuroimage.2022.118957, Crossref check, and the parts' `sources`), related tests, label checker at 1100x820, triangle and call counts, `baseline`/step 2 to 5 comparison, a brain arrival shot, body and brain shots, the skin scan if the body's coarse copy matters.

Tools: views script `.claude/worktrees/checks/hr5/scripts/views.mjs <url> <outDir> [names]` (13 views, about 45 s, names in `VIEWS`); "before" pictures in `checks/hr5/before/`, "after" of this round in `checks/hr5/after/`, grids in `checks/hr5/grids/`.
