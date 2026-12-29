# CA1 tissue: a real block of the slice, in place of "CA1 neurons"

25 December 2026. Owner, in the chat: "Do you think there should be another level between the hippocampus and CA1 neurons? It feels like quite the jump from part of the brain to a cell", and to the answer below: "yes, write the plan and add it to the roadmap".

Paths are relative to `src/lib/explorer/`. Queue: right after `mobile-levels` (it sets how much a phone can draw).

## What is wrong now
- **A jump in size:** the hippocampus view is 10.6 mm tall, "CA1 neurons" 0.47 mm (22 times), and "A whole neuron" 0.83 mm, so that last step zooms out.
- **A jump in look:** the slice is a painted face with flat sprites; the next level is four other neurons in empty space, shortened to fit. No generator is shared (`docs/SCALES.md`).
- **The layers are gone:** nothing shows how one cell spans the layers of CA1.
- **Two species are mixed.** The slice is human. The neuron is grown from rat cells (`kit/pyramidal.js`).
- **The slice's own layers are wrong in CA1.** The cell-body layer is drawn 0.29 mm thick (dense, as in a rat). In people it is about 1.1 mm, with the cells loosely spread (below).

## Goal
One level, "CA1 tissue": a thin block cut from the slice the visitor was just looking at, through the whole depth of CA1, at true size. It **replaces** "CA1 neurons"; no level is added. It keeps the id `neurons`, so links, the path and the tests' chain stay.

| Step down | View height now | View height planned |
|---|---|---|
| Hippocampus | 10.6 mm | 10.6 mm |
| CA1 neurons, then CA1 tissue | 0.47 mm (22x) | about 3.2 mm (3.3x) |
| A whole neuron | 0.83 mm (zooms out) | about 1.8 mm (1.8x; a human cell is larger) |

The large step moves down to "whole neuron" to "inside a neuron" or "dendrite" (about 60 and 180 times; 28 and 84 now). It is easier to follow, because it stays on one object and the tour already flies in close first. Look at it again when this is live.

## Numbers checked
**From the papers** (read on 25 Dec as text; no figure was opened):

| What | Value | Source |
|---|---|---|
| Layers of human CA1, mean ± SD | alveus 0.34 ± 0.12, oriens 0.06 ± 0.03, pyramidale 1.13 ± 0.33, radiatum 0.55 ± 0.31, lacunosum-moleculare 0.62 ± 0.16 mm; total 2.70 ± 0.62 | Montero-Crespo 2020, eLife 9 e57013 |
| Pyramidale, a second measurement | median 1.111 mm (0.993 to 1.232), 6 surgical cases | Mertens 2024, Cell Reports, 10.1016/j.celrep.2024.114100 |
| Volume taken by nerve-cell bodies in pyramidale | 4.23 ± 1.07 % | Montero-Crespo 2020 |
| Volume taken by blood vessels | 4.79 % (radiatum) to 7.58 % (oriens) | Montero-Crespo 2020 |
| Cell body, mean diameter | 19 ± 3 µm | Mertens 2024 |
| Dendrite per cell | 18.6 ± 3.9 mm (rat 12.9). Too low if anything: slices 0.35 mm thick cut branches off | Mertens 2024 |
| Trees per cell | about 3 times as many obliques as basal trees; 31 ± 6 trees in all | Mertens 2024 |
| Human cells are not stretched mouse cells | shape differs, not only size | Benavides-Piccione 2020, Cerebral Cortex, 10.1093/cercor/bhz122 (abstract only) |
| CA1 neurons per hippocampus | 16 million | West & Gundersen 1990, J Comp Neurol 296:1-22 (abstract only) |

**Worked out from them:** 4.23 % over a 19 µm sphere gives about 12,000 cell bodies per mm³ of pyramidale, about 44 µm apart. It counts interneurons too. Step 3 checks it against a published density.

**Measured in our code** (`main` at `4abe9915`):
- CA1's layers now: alveus 0.31, oriens 0.53, pyramidale 0.29, radiatum 1.00, lacunosum-moleculare 0.42 mm; total 2.54.
- The measured layers fit the outline we have. From the middle of pyramidale outwards they need 0.97 mm; the outline is 1.01 mm away. Inwards they need 1.74 mm; we use 1.56 now, so step 1 checks the gap to the dentate gyrus. If it is short, lacunosum-moleculare may go down to 0.46 mm (one SD).
- CA1 is 9.5 mm long in the slice and has 5,399 cell sprites. Over the thicker layer that is about 500 per mm², what a section about 23 µm thick would show at 12,000 per mm³. No more sprites are needed.
- The neuron: 12.5 mm of dendrite, 554 µm from the tip of the tuft to the end of the basal tree, about 160,000 triangles and 27,442 spines.
- The flattest part of CA1 is at `u` = 0.4 (bend radius about 13 mm); there the apical dendrites point straight down the picture.
- Packages: `neurons` 135 kB, `neuron` 1,120 kB, `hippocampus` 2,119 kB.

## Decided (realism: from the measurements, `docs/DECISIONS.md`)
1. **Human, everywhere from the slice to the whole neuron.** The direct human measurements win over the rounded layer values in `kit/hippoSection.js` and over the rat proportions of the cell.
2. **The block:** 2.0 mm along CA1, 2.7 mm through its layers, 0.15 mm deep, centred at `u` = 0.4, following the slice's own curve. About 4,000 cell bodies (2.0 x 1.13 x 0.15 mm x 12,000).
3. **Every cell body is drawn; only some cells are drawn whole.** Real tissue has no empty space (neuropil is over 90 % of it), and 4,000 whole cells would be about 640 million triangles. So: all 4,000 bodies with the start of their main dendrites, and about 25 whole cells, as in a Golgi stain over a cell stain, where a few cells fill completely. The text says so. The rest is the neuropil medium, as in the slice.
4. **The whole neuron is one of the 25**, with its body in the pyramidale about 0.3 mm from radiatum, so its main dendrite is about 0.85 mm long before the tuft.
5. **The axes are the slice's own:** apical dendrites point down the picture, as in the slice. "A whole neuron" has them pointing up, and a zoom cannot turn the view yet. That turn needs the rotation-aware zoom of `p1` (`plans/PLAN-free-exploration.md`, phase 1). Until then the switch from tissue to neuron flips, as the switch from the hippocampus does now.
6. **No Alzheimer's layer** (paused by the owner).

## Realism
- **Compare against:** a Nissl section of human CA1 (loose, wide cell layer), a Golgi-stained or dye-filled human CA1 cell, and a cleared-tissue picture of capillaries. Each step opens its reference before building and names it in the report.
- **Must show to read as real:** the wide, loose cell layer against pale radiatum; bodies of varied size and tilt; basal and apical dendrites of neighbouring cells mixed inside the cell layer (in people they are, in rats mostly not; Montero-Crespo 2020); capillaries through every layer; the block's cut faces the same tissue as the slice.
- **Left out, and said in the text:** most cells' dendrites, axons from elsewhere, interneurons as their own type (unless step 3 finds human CA1 numbers to place them).
- The new level goes on the site only when it meets the bar (`docs/REALISM.md`, "Realistic from the first build"). Until step 7 the old level stays.

## Steps
One agent each; the step plan `plans/ca1-tissue/<step>.md` is written when the step starts.

1. **`ca1-1`: the slice's layers.** (Built as `hr-1`, `plans/hippocampus/hr-1-layers.md`, 29 Dec.) The measured layers in CA1 in `kit/hippoSection.js`, blending into CA2 and the subiculum, which keep theirs unless a source gives better; cells spread through the full layer; the highlight bands, labels and texts follow. Done when a test holds each CA1 layer within its SD, the outline has not moved, and the package is no larger. This is visible, so it can go live alone.
2. **`ca1-2`: a human CA1 cell.** A second grower beside the rat one in `kit/pyramidal.js`, set by the depth of the body in the layer. Tests: 18.6 mm of dendrite or more (at most 2 SD above), 25 to 37 trees, the tuft in lacunosum-moleculare. The cell body keeps its shape: it is within the measured spread, and "Inside a neuron" is built on it. Nothing on the site changes.
3. **`ca1-3`: the block's layout.** A pure module `kit/ca1Tissue.js`: the block's place in the slice, 4,000 bodies, which 25 are whole, the capillaries' and astrocytes' places. The slice's sprites inside the block are the same cells where the cut passes through them. Finds the missing sources (below).
4. **`ca1-4`: the level, cell bodies and layers.** The package at the block's true place, with the slice's palette and cut face, and the slice going on round it.
5. **`ca1-5`: the whole cells.** 25 cells with near and far forms; spines only near the camera, from the shared spine set.
6. **`ca1-6`: capillaries and astrocytes.** A connected network, not single tubes; red cells flow as they do now.
7. **`ca1-7`: "A whole neuron" becomes that cell, and the new level goes live.** The human cell replaces the rat one in `neuron`; `neuronCell`, `transport` and `dendrite` hang on the same cell, so their anchors, pins and the layout snapshot are checked and the change explained. Texts and sizes change ("about half a millimetre", "about 12 mm of dendrite", the layer bands, the spine count with a human spine density).
8. **`ca1-8`: tour, cards, labels, phone.** Four steps: the layers; one cell across them; inputs by layer; blood and astrocytes. The phone budget from `mobile-levels`, measured.
9. **`p5c`: any neuron in the tissue** (already in the queue, now under this plan): each whole cell opens into its own level.

This takes over step 10b of `plans/PLAN-complete-detail.md` ("Tissue at true size") and phase 5c of `plans/PLAN-free-exploration.md`.

## Budget (estimates; step 5 measures them)
- Default view, laptop: bodies 4,000 x 60 = 0.24 M triangles, dendrite starts 0.16 M, 25 cells in their far form at 20,000 each = 0.5 M; about 0.9 M of the 3 M allowed.
- At 3.2 mm over 900 pixels a pixel is 3.6 µm: a cell body is 5 pixels, a thin dendrite under one. The far form is right there; the near form is needed from a few hundred µm.
- Package at most 1 MB: bodies about 40 kB; whole cells as centre lines (about 20 kB each) meshed in the worker.

## Sources to add and to find
- **Add** (`docs/ADDING-A-LEVEL.md`, section 11, verified on Crossref then): the four papers in the table.
- **Find before the step that needs it:** the height and spread of a human CA1 cell (Benavides-Piccione 2020 full text; step 2); a published cell density (step 3); capillary length and width in human CA1 (step 6: do not work the length out from the volume share above, which counts larger vessels too; at 7 µm wide it would give over 1,200 mm per mm³, which looks far too much); human astrocyte size in the hippocampus (step 6; Oberheim 2009, J Neurosci 29:3276-3287, is for the neocortex); human spine density (step 7).
- A number that cannot be found is marked as our estimate in the part card.

## Checks
Each step: its own tests, the related tests, and before and after shots of `hippocampus`, `neurons` and `neuron` where the step can change them. Step 7 also: the zoom frames hippocampus to tissue to neuron to inside, each view smaller than its parent's (`places.test.js` allows a child up to twice its parent for this pair today; make it strict), and the label checker for the five neuron levels. One full `check:explorer` per run, as always.
