# Step hr-1: the slice's layers, as in people

29 December 2026, for the owner's "make the hippocampus more relastic.. priority 2" (`hippo-real`). It is step `ca1-1` of [PLAN-ca1-tissue.md](../PLAN-ca1-tissue.md) and the faults the coordinator saw in the pictures of today's slice (steps 2 and 3, Nissl look).

## What is wrong now
1. CA1's cell-body layer is a thin dense line, 0.29 mm, as in a rat. In people it is about 1.1 mm, loosely filled.
2. The section looks like a diagram: every layer is a band of even width and even tone, with an even edge.
3. **Bands that stop dead.** Radiatum and lacunosum-moleculare end at the left in a straight cut against white (`u` about 0.1); both blades of the dentate gyrus end at the right as straight bars that stick out; the hilus and molecular layer end in straight, ruled edges there; the subiculum meets the parahippocampal cortex in a stepped seam with a white line.
4. Blank cream areas (between the dentate gyrus and the parahippocampal white matter, right of the lower blade) read as missing picture.

## Numbers checked
- Human CA1, mm, mean ± SD (Montero-Crespo 2020, eLife 9 e57013): alveus 0.34 ± 0.12, oriens 0.06 ± 0.03, pyramidale 1.13 ± 0.33, radiatum 0.55 ± 0.31, lacunosum-moleculare 0.62 ± 0.16. Pyramidale again 1.111 (Mertens 2024, 10.1016/j.celrep.2024.114100).
- Ours now: 0.31, 0.53, 0.29, 1.00, 0.42.
- Room, measured on the code today, from the middle of pyramidale. Outwards: 0.97 mm needed, 1.01 there. Inwards: 1.74 mm needed; to the dentate molecular layer there are 2.28 (`u` 0.14), 2.17 (0.26), 1.92 (0.34), 1.85 (0.38), 1.79 (0.42), 1.70 (0.46), 1.60 (0.50). So the measured layers fit up to about 0.44, and thin into CA2 from there. The fissure must stay visible as a thin line.
- 5,399 sprites in CA1 are enough for the thicker layer (about 500 per mm², a section about 23 µm thick; PLAN-ca1-tissue).

## What to build
1. **CA1's layers** as measured, in `kit/hippoSection.js`; layer edges become functions of `u` that blend into CA2 (dense and narrow, as now), CA3 and the subiculum over a visible distance. The outline does not move.
2. **Cells through the full depth** of the layer, loosely and unevenly spread: a little denser towards radiatum, thinning at both edges with stray cells beyond, no ruled border. CA2 stays compact, CA3 a little looser. The contrast from CA1 to CA2 is what a real Nissl section shows.
3. **No band stops dead** (fault 3): taper and fade each into what really lies there. The dentate blades end rounded and thinning, the upper blade against CA3's side and the lower against the fimbria side; the subiculum's layers run on into the parahippocampal cortex without a seam; the strata fade out into the subiculum.
4. **Uneven edges and tone** at every layer border: a wandering border (seeded noise, tens of micrometres) and broad soft variation, a few small vessels cut across or along. Both looks, Nissl and natural.
5. **The blank areas** (fault 4) get what is there: white matter with its fibre grain and rows of glial nuclei, pia and vessels along the fissure.
6. What reads these layers follows: highlight bands, pathways (they must stay in their layers: Schaffer in radiatum, perforant in lacunosum-moleculare and the dentate molecular layer), labels, texts and part cards with the old numbers, the anchor of "CA1 neurons" (it stays on pyramidale; say if it moves), the pins.
7. Sources: add the two papers, each verified on Crossref first (`docs/ADDING-A-LEVEL.md`, section 11).

Not in this step: cells with depth when seen close up, the solid organ (step 1's picture), the block of CA1 tissue.

## Tests
Each CA1 layer within its SD at `u` 0.2, 0.3, 0.4; the outline unchanged; no classified layer changes kind across a straight ruled edge at the band ends (measure the old code first: the test must fail it); cells found in the outer and inner thirds of pyramidale; the pathways inside their layers.

## Files it may touch
`kit/hippoSection.js`, `levels/hippocampus/`, `hippocampus.test.js`, `levels/levels.json`, `src/knowledge/` (parts and steps of the hippocampus, `sources.json` and what `npm run knowledge` writes), `public/data/graph.json`, `pins/hippocampus.json`, the hippocampus lines of `SPEC.md`, `docs/SCALES.md` if the anchor moves, this plan. `kit/brain.js` and `kit/hippoOrgan.js` read the outline only: not to change.

## Acceptance
- Before and after shots of all steps in both looks (before: `.claude/worktrees/checks/hippo-before`, 1100x820, `STILL=1`), and two close views (CA1 to CA2; the dentate's right end). Compare with published Nissl sections of the human hippocampus; say what is still wrong.
- Package no larger than now (2.12 MB). Related tests, eslint, `npm run knowledge`, the label check of `hippocampus` and `neurons` at 1100x820.

## Rules
The brief rules.

## Built (29 Dec): where it differs from the text above
- **Anchor:** "CA1 neurons" hung in stratum radiatum (`d` = 0.55), not in pyramidale. It now hangs in pyramidale (`d` = 0.2), 0.42 mm towards oriens. The part card sentence about the marker moved from radiatum to pyramidale.
- **Radiatum and lacunosum-moleculare** share the room left to the dentate gyrus, within one SD: at `u` 0.2 to 0.4 they measure 0.58 to 0.69 and 0.61 to 0.75 mm (means 0.55, 0.62). With the means alone the sulcus would be 0.3 to 0.5 mm wide instead of a thin line.
- **Package:** `data.bin` was 1,027 kB (the 2.12 MB above is from before the smaller files of perf-15), now 954 kB, with the cut faces at WebP quality 86 instead of 90.
- **Cells:** 5,400 in CA1 over 1.13 mm are about 500 per mm²; at 12,000 per mm³ that is a section about 42 µm thick, not 23.
- **Also changed:** the mossy and CA1-to-subiculum routes lost a loop and a kink; highlight bands end rounded; the text of step 2 is shorter (a longer one pushed two labels under the toolbar).
- **Still schematic:** where the parahippocampal gyrus meets the subiculum, its pial side is the outer one and CA's outer side is the alveus. In the brain the sheet keeps one side to the pia. Mending it moves the outline.
