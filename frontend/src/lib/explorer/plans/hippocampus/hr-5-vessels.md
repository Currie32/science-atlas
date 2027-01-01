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

## Second round built (1 January 2027)

Decided by the coordinator after round 1: the veins on the white sheet stay; arteries finer (trunks at most 0.5 mm, most 0.3 to 0.4, side branches 0.15 and less) and out of the groove at the gyrus's outer edge; the collecting vein at most 0.5 mm, wandering, half hidden; the head's front one dome; the tail's end pia below and white above.

Built:
- `vesselLines()`: three hippocampal arteries (0.41 to 0.48 mm) and seven pial trunks (0.29 to 0.4 mm) come up out of the collateral sulcus (b `OUTER_B`), side branches at most 0.15 mm. The collecting vein wanders in and out under the fimbria's edge, at most 0.5 mm, fading here and there; the trunks join it at a slant, mostly in pairs.
- Step 1: yaw -1.5, pitch 0.55 (the inner side), `WHOLE_SPOT` and bounds 41, label sides, pins remade.
- The fimbria begins as a thin sheet under the surface that comes up on it, widens and lifts off by s 0.43.
- The head's sulci and swellings fade out before a = 3.4 (4 mm); no surface noise within 3.6 of either tip or at the join round the outline; warts start at a = 2.4.
- The tail's end: pia tone on its lower side going into white above; the outline's blend to the round end starts at s 0.84.
- Sources: `spallazzi-2019`, `buch-2022` (alveus, sulcus, step "where").
- Our estimates (no source): how far apart the trees stand; where the collecting vein wanders; the pial trunks' widths within the decided range.

Left over (small):
- A very short faint ridge near the front of the head, low on the inner side, about where the subiculum gives way to the gyrus (b about 26) and the section's corner is not quite rounded off.
- Seen close from the inner side, the three long arteries cross the gyrus as fairly plain stripes and their fine side branches are faint.
- Where the fimbria first lifts off the head it is a wide flat band that covers the vessels under it.

Tools: `.claude/worktrees/checks/hr5/scripts/` (`views.mjs`, `counts.mjs`, `arrive.mjs`); grids in `checks/hr5/grids/final-a.png`, `final-b.png`.
