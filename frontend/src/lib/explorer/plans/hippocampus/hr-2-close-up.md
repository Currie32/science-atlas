# Step hr-2: the slice close up

29 December 2026, for `hippo-real`, after [hr-1](hr-1-layers.md). Seen by the coordinator in hr-1's pictures.

## What is wrong now
1. The highlight over CA1 is a flat rose wash now that the layer is 1.1 mm thick: it hides the cells and ends in ruled edges (steps 2, 3, 5).
2. In the natural look, close up, a white glare burns out part of the cut face (`close2-natural`, upper right). Older than hr-1. A cut wet surface has small broken highlights, not one white field.
3. Close up, the cells are flat discs of one tone, and the fibre bundles are parallel drawn lines that end in a clean cut.
4. The outer (pial) side of the join between the subiculum and the parahippocampal gyrus: the layers do not meet as they do in tissue; the white matter below it is patchy.

## Numbers checked
Measured 29 December on `main` with hr-1 in it (shots at 1100x820, `STILL=1`, the 3D stage is 736x326 px; close views: CA1 to CA2 `1.25,2.8,0,3`, dentate right end `2.6,-0.2,0,3.5`, the join `-4.1,-1.7,0,3.5`, CA1 `-1.9,2.55,0,0.9`, dentate tip `1.0,-1.45,0,0.9`):
- Highlight opacity: at most 0.42 (`glow`, `runtime.js`), drawn over the cells.
- Burnt-out pixels (all three channels at 250 or more) in the natural look: `close2` 11.4 %, `close3` 11.1 %, `close5` 10.5 %, `close1` 6.7 %, steps 3 to 5 0.6 to 1.2 %, step 2 0 %. All come from the added sheen (the painted face alone stays below 250).
- Nearest camera distance 0.9 units (1.1 mm), field of view 35 degrees: a 19 µm cell is 0.0158 units, so 9 px in this 326 px stage, and about 17 to 40 px on a large or dense screen. A cell covers more than a few pixels, so fault 3 is about the cells too, not only the bundles.
- Package: `data.bin` 954 kB of 1.05 MB; the five cell sprites are 80 kB of it, stored raw.

## What to build
1. A highlight that tints the cells' surroundings lightly and lets them show, with a soft edge.
2. A cut face that is moist but never burnt out: roughness varied by the tissue's grain.
3. Cells with a body shape, a pale nucleus and a dark nucleolus in the Nissl look, as a real section shows, only as near as the camera can get; bundles of uneven, thinning fibres that fade out in the layer they end in.
4. The join, if the outline can stay; else say what outline it needs and leave it.

## Files it may touch
`levels/hippocampus/`, `kit/hippoSection.js`, `hippocampus.test.js`, `levels/levels.json`, `pins/hippocampus.json`, this plan.

## Acceptance
hr-1's fifteen views before and after; no pixel of the cut face burnt out in the natural look; package no larger than 1.05 MB; the phone limits of `hippocampus`; labels at 1100x820; related tests, eslint.

## Rules
The brief rules.

## Built (29 Dec): what was done and where it differs from the text above
- **Highlights:** drawn under the cells (`renderOrder`), at most 0.3, fading in from each shape's edge through a small mask made in the browser from the shape's outline (`softMask`; the package is unchanged). Adjacent highlights have a soft seam between them.
- **Moist face:** the lit sheen (a mirror-like standard material, added) is replaced by a small shader: a soft patch and broken specks from a surface tilted by the tissue's grain, added as a screen blend with at most 0.3, which cannot reach white. The painted natural face is held at 244 or below. 0 burnt pixels in all nine natural views (was up to 11.4 %).
- **Close up:** the painted face gets a fine grain in the shader. Cell sprites are 2 x 2 atlases (four shapes, mirrored: eight looks; one out of focus), with dendrite stumps, a pale nucleus, Nissl clumps and a dark nucleolus. From far off they stay dark dots.
- **A fault found on the way:** the old pyramidal triangle pointed its apex at the alveus (the picture was upside down on the quad). Now CA cells point to stratum radiatum and cortex cells to the pia.
- **Fibres:** ragged ends, a wandering path, thicker and thinner and beaded, faded and thinned at both ends (a factor per vertex, so the package's picking trees still hold).
- **White matter:** its grain is now as strong as the point is white, and the blur between pale and grey tissue only acts where the tone steps. Together these removed a straight ruled edge below CA1's strata.
- **Join:** the subiculum's cells now reach back into the parahippocampal cortex, so the band of cells runs on with no empty seam. The pial side still flips there (see below).
- **Package:** `data.bin` 959 kB (954 before).

### The outline the join needs (not done)
In the brain the sheet keeps one side to the pia: the subiculum's molecular layer faces up into the hippocampal sulcus and runs on as layer I of the parahippocampal gyrus, with alveus and white matter below. Here the subiculum is a short stretch at the left end of CA (`u` 0 to 0.12), and the gyrus's pial side is the outer, lower edge, so layer I there meets CA's alveus. To mend it: a broad subiculum running medially (+x) under the dentate gyrus, where the white matter beneath is now, its pial side up with a sulcus between it and the dentate gyrus; the gyrus's cortex rounding downwards at the medial end with layer I outwards; the white matter (angular bundle) deep, below the subiculum. That moves `OUTLINE`, so also the solid organ, the hippocampus in the brain, the pins and the "outline has not moved" test. A step of its own.
