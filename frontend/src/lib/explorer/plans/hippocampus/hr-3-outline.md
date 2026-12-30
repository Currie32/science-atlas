# Steps hr-3 and hr-4: the join with the gyrus, then the solid organ

Written by the coordinator, 29 December 2026, for `hippo-real`, after [hr-2](hr-2-close-up.md) (its "The outline the join needs" is the starting point). Two steps, one agent each, in this order: hr-4 sweeps the outline that hr-3 makes.

## hr-3: the outline of the section

### What is wrong now
The cortex turns inside out where the parahippocampal gyrus meets the subiculum: the gyrus has its pial side (layer I) on the outside, the subiculum next to it has the ventricle side (alveus) there. In the brain the sheet keeps one side to the pia all the way. And the white matter lies where the subiculum should be, as a large blank cream field under the dentate gyrus.

### What to build
1. A broad subiculum (with its pre- and parasubiculum) that runs medially (+x) under the dentate gyrus, its pial side up, with the hippocampal sulcus between it and the dentate gyrus; the alveus runs out under it into the white matter.
2. The parahippocampal gyrus rounds down at the medial end, layer I on the outside all the way; the angular bundle is the white matter inside it, below the subiculum.
3. CA1, CA2, CA3, the dentate gyrus, the fimbria and `ca1Anchor` stay where they are, so the way down to "CA1 neurons" does not move.
4. Pathways, highlights, labels, texts and pins follow. The perforant path crosses from the gyrus through the subiculum and the closed sulcus, as its name says.

### Numbers checked
CA1's layers stay as in hr-1 (Montero-Crespo 2020). The widths and layers of the subiculum are not sourced yet (`docs/LOOSE-ENDS.md`): look first in PMC10917878 (10.1007/s00429-023-02725-9: fields of the human hippocampus along its length, full text open) and its figures by the `pmc-oa-opendata` route; look, never trace. What is not found is called our estimate.

### Files it may touch
`kit/hippoSection.js`, `kit/hippoOrgan.js` (only what reads the outline), `levels/hippocampus/`, `hippocampus.test.js`, `kit/brain.js` and `levels/{brain,body}` only if their bake changes (it will: both draw the solid's outline; check their pictures), `levels/levels.json`, `src/knowledge/` for the hippocampus, `pins/`, `docs/SCALES.md`, `SPEC.md`'s lines, this plan.

### Acceptance
hr-2's nineteen views before and after; the brain's view of the hippocampus and the arrival; a test that walks along the pial side from the gyrus to the dentate gyrus and never meets alveus (the present code must fail it); the "outline has not moved" test replaced by one for the parts that must not move; package at most 1.05 MB; the phone limits (triangles 230k of 235k are used: save or argue); labels at 1100x820.

## hr-4: the solid organ (step 1's picture)

### What is wrong now
It looks like cast plastic: one even cream, one long hard highlight; the head's three ridges are ruled rings of the same width; the underside is a smooth band; no vessels; the cut line is a drawn dashed line.

### What to build
- **Head**: two or three swellings of uneven size that fade towards the side and turn into the uncus, not rings (adults have one to three, 10.3174/ajnr.A9259, abstract, which names the classes).
- **Underside and medial margin**: low uneven teeth, on the inferior side in front and the medial side behind, their number and height very different between people (Beattie 2017, 10.1016/j.neuropsychologia.2017.04.036). Choose a middling one.
- **Surface**: the alveus as a thin, slightly see-through white sheet of fibres running obliquely towards the fimbria, the grey showing through where it is thin; fine vessels on it and along the fissure; the moist sheen of hr-2 (broken, never burnt out) in place of the hard highlight.
- **Fimbria and fornix**: a flat band with a fibre grain, not a pipe.
- The levels above draw the same solid at less detail: look at both.

### Numbers checked
Length 42.6 mm along the axis as built (4 to 4.5 cm in people; the source of that is not named in `kit/hippoOrgan.js`: find one). Measure at the start: the width of head, body and tail as built, against a source.

## Rules
The brief rules, for both.

## hr-3 built (30 Dec): what was done

- **One sheet beyond CA1** (`kit/hippoSection.js`, `SH`): it leaves CA at the CA1 and subiculum border (`u` 0.12), runs under the dentate gyrus as the subiculum, presubiculum and parasubiculum, rounds down at the medial end and comes back along the underside of the gyrus. Its normal points to the pia all the way, and CA's does too where they meet, so the alveus and white matter are always on the other side. The old `PH` and `SHEET` lines are gone.
- **The sulcus** is a closed seam under the lower blade and opens into a narrow mouth at the medial end. The pial surface follows the dentate gyrus at the width of the sulcus.
- **Widths, our estimate** (no measured figure was found; González-Arnay et al. 2024 was looked at for the order and shape, not traced): subiculum molecular layer about 0.9 mm, pyramidal layer about 1.35 mm, alveus about 0.4 mm; presubiculum, parasubiculum and entorhinal cortex about 1.4, 1.25 and 1.15 mm from the pia to the middle of the cells, the cortex layers 2.2 mm deep in all. The white matter of the gyrus is what lies between the two layers of cortex.
- **The section** is now 13.9 by 13.3 mm (was 12.3 by 10.7). CA1, CA2, CA3, the dentate gyrus, the fimbria, `ca1Anchor` and the point the solid's long axis passes through have not moved; the test that held the whole outline now holds those.
- **The solid** takes its surface tags from the outline (`OUTLINE_ARC`: ventricle side, dentate gyrus and sulcus, pial side). Before, the ventricle-side mesh ran round the whole outline and drew the other two under it.
- **Cells:** 2,300 subiculum pyramidal cells; 3,600 cortex cells (presubiculum and parasubiculum small and crowded in layer II, then the entorhinal cortex).
- **Pathways:** the perforant path leaves layer II of the entorhinal cortex, runs in the white matter of the gyrus, climbs through the subiculum and crosses the closed sulcus into the dentate molecular layer; CA1's output runs through the subiculum and back through the white matter.
- **Camera:** steps 2 to 5 look lower and from farther (the section is taller and wider). Step 1 was held at 30 units by the place's bounds sphere and cut the gyrus off at the bottom: the sphere is now 36 and the step stands back to 36. The pin of the fimbria's label moved down its stem, clear of the buttons.
