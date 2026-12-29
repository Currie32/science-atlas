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
