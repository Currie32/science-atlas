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
