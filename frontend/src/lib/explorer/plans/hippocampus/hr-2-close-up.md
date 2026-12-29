# Step hr-2: the slice close up

29 December 2026, for `hippo-real`, after [hr-1](hr-1-layers.md). Seen by the coordinator in hr-1's pictures.

## What is wrong now
1. The highlight over CA1 is a flat rose wash now that the layer is 1.1 mm thick: it hides the cells and ends in ruled edges (steps 2, 3, 5).
2. In the natural look, close up, a white glare burns out part of the cut face (`close2-natural`, upper right). Older than hr-1. A cut wet surface has small broken highlights, not one white field.
3. Close up, the cells are flat discs of one tone, and the fibre bundles are parallel drawn lines that end in a clean cut.
4. The outer (pial) side of the join between the subiculum and the parahippocampal gyrus: the layers do not meet as they do in tissue; the white matter below it is patchy.

## Numbers checked
To measure at the start, on `main` with hr-1 in it: the highlight's opacity (at most 0.42 in `glow`, `levels/hippocampus/runtime.js`), the share of burnt-out pixels in `close2-natural`, the camera's nearest distance and how many pixels a cell of about 19 µm covers there. Write them here before building; if a cell never covers more than a few pixels, fault 3 is about the bundles only.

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
