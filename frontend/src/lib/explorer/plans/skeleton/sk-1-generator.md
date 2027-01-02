# Step sk-1: the bone generator, on a thighbone and a vertebra

Part of [PLAN-v1.md](../PLAN-v1.md), block 4. Starts when [body-room-1](../body-room/body-room-1.md) is merged: the bones are a system package of the body and share its region meshes. The third hard example, a skull bone, is the next step (`sk-2`: the skull is one surface cut by sutures, its outside follows the head's own covering, `kit/body/head.js`; a different kind of shape). Then the batches.

Model: sonnet, because it builds the generator and the surface, and chooses between sources. The batches after it can go to Haiku.

## Goal
`kit/bone/`: one generator that turns a row of sourced numbers into a real-looking bone at true size, and a surface every bone shares. Shown by two bones finished to the bar of the mitral valve: the left **femur** and the **third lumbar vertebra (L3)**. They stand in the body at their place, but the "Skeleton" switch stays off the site until a region is complete (a visitor never sees two lone bones).

## Numbers checked (2 January 2027)
- **The body they must fit** (`kit/body/figures.js`, ANSUR II men): stature 175.62 cm, trochanterion height 90.09, knee height 49.17, iliocristale 106.16; the joints are in `bodyFrame()` (`kit/body/index.js`). Every bone ends inside the skin: measure the distance with `bodySd`.
- **L3**, men and women, meta-analysis of 1,481 people (Bonczar 2024, doi 10.1007/s00276-024-03509-4, open: PMC11624215; Table 4, mm; the last column of each row is a p-value): upper end-plate 33.17 deep and 44.82 wide, lower 33.76 deep, transverse processes and spinous process in the same table; men alone: front height 25.90, between the pedicles 24.51. Read the rest there, men's values where given.
- L1 to L5 and the facets' angles: Panjabi 1992 (doi 10.1097/00007632-199203000-00010); Zhou 2000 (doi 10.1007/s005860000140).
- **Femur:** start from Noble 1988 (doi 10.1097/00003086-198810000-00015), Cavaignac 2017 (doi 10.1186/s40634-017-0088-2, open) for the European shape, and open CT studies for the lower end. Wanted: length, head diameter, neck length and angle to the shaft, the turn forward (anteversion), shaft width and depth at five heights, the forward bow's radius, width over the condyles, depth of each, the notch. No table of all of these in one group of men was found: take each from the largest group nearest to European or American men, say which, and check that the whole femur fits the body's two heights above.
- Open full texts come as XML from `https://www.ebi.ac.uk/europepmc/webservices/rest/<PMCID>/fullTextXML`.

## What to build
1. **The generator.** A bone is a signed distance field made of a few kinds of pieces: a curved shaft with its own cross-section at each height (not round: the femur's has the ridge at the back, the linea aspera), a joint head, condyles, plates (pedicle, lamina, process) and roughened places where muscles and ligaments hold. Each piece takes numbers from the row; blends are a few millimetres at most. Left and right: one row, mirrored.
2. **The row** (`kit/bone/rows/*.js`): each number with its source id, unit and range; a note where it is our estimate. The rows of the femur and L3 are the examples the batches copy.
3. **The row check** (a script and a test): every source is in `sources.json`; every number is in its stated range; the built bone measured on its mesh gives the row's numbers back within 2 %; it lies inside the skin; it does not cut its neighbour, and the gap at the joint is that of its cartilage.
4. **The surface** (`kit/bone/surface.js`), from relief and colour, no images: fresh living bone, as a surgeon sees it: ivory to pale yellow with a pink cast under its membrane, not chalk white; small vessel holes, dense near the joint ends; fine lines along the shaft; rough where muscles hold; smooth bluish-white glossy cartilage on the joint faces with a soft edge. Start from the relief helpers of `kit/heart/`.
5. The package `levels/body/systems/skeleton/` with the two bones and a part file with their facts and ids (UBERON, FMA through the repo's id checks). It is baked, tested and **not listed on the site** (one flag in its `bake.js`).

## Checked by a script before the first picture
Item 3's list, for both bones; the triangle counts of each form (full at most 60k for the femur and 40k for L3).

## Order of work
The sources and both rows; the generator with the femur and its check; L3; the surface; then pictures in one grid (each bone from six sides and two close-ups, and in the body), the whole list of faults, one round to fix them. Split here if the context runs out: the surface and the pictures are then a second worker's.

## Files it may touch
`kit/bone/**`, `levels/body/systems/skeleton/**`, `src/knowledge/parts/body-skeleton.json`, `src/knowledge/sources.json`, a shoot script for a single part if `shoot-body.mjs` cannot frame it, this plan. Not the skin.

## Acceptance
- The row check passes for both. Held beside photographs of real bones (looking only), the silhouette, the joint ends and the surface read as that bone, not as a model of one.
- Nothing changes on the site: no "Show" bar, the body's package as before.
- The faults left are listed here.

## Next, for the plans after it
`sk-2` the skull; then the batches by region from rows (spine, ribcage and breastbone, shoulder and arm, hand, pelvis and leg, foot), one worker a batch, Haiku where every number has a named source. The switch goes on the site with the first complete region that looks right alone: the whole spine, ribcage and pelvis.

## Rounds (coordinator, 2 January 2027)
Two rounds, each a fresh worker, because body-room-1 is still being built:
- **Round A, now:** items 1, 2 and 3: the sources, both rows, the generator, the row check, the triangle counts. Everything in `kit/bone/` and its tests. For looking, a small script that draws a mesh to a PNG from six sides without Chrome: `scripts/guide/draw.mjs` has a z-buffer drawing and a PNG writer to reuse (shade by the normal). Finish with the silhouettes right; one grey colour. No package, no part file, no surface.
- **Round B, after body-room-1 is merged:** items 4 and 5, the pictures in the browser, the fault list.

To stay within the context: read this plan, `docs/REALISM.md` "Realistic from the first build", and code by `grep -n` and line ranges, never a whole file over 300 lines. `kit/sdf.js` has `sdfGeometry`, `smin`, `tubeSd`; `kit/body/math.js` has the other field helpers; the grid limit is 6 million cells, so a femur needs meshing in pieces or a sparse grid.

## Next round (Round A, second worker; 2 January 2027)
**Done:** the sources and both rows. 12 entries in `sources.json` (graph export regenerated); `kit/bone/rows/femur.js` and `rows/l3.js` (each number: value, unit, range, source or `estimate`); `kit/bone/rows.test.js` (passes). Do not search the sources again.
**Not started:** the generator (`kit/bone/`), the built-mesh row check (2 % back from the mesh, inside the skin by `bodySd`, neighbours and gaps), the triangle counts, the PNG drawing script. No picture exists.
**Still open in the numbers:**
- Femur, estimates with no source read: the shaft's width and depth at five heights (`shaft*`), notch width and depth, both cartilage thicknesses. No number at all yet for the greater and lesser trochanter, the epicondyles, the trochlea's groove, the fovea, the linea aspera. Noble 1988 and Panjabi 1992 could be read only as abstracts (no numbers).
- L3: transverse process height and thickness are estimates; the spinous process length is not defined by its source (read as body middle to tip); lamina figures pool all lumbar levels; no number for the body's waist (the hollow of its sides) or the mammillary processes.
- Neighbour checks need numbers the rows lack: the hip socket, the tibia's top and L2/L4 do not exist, so check the gaps against `discHeightBelow` (L3/4) and the cartilage thicknesses only.
**Where things go:**
- Femur length check: `bodyFrame().landmarks` has hip `[0, 90.09, 8.0]`, knee `[0.3, 49.17, 7.6]` (cm; y up, front is -x, left is +z). The hip there is the trochanter's top height, not the head's centre: the head centre sits medial to it; the 48.0 cm maximum length runs from the head's top to the medial condyle's bottom. Check that the whole bone fits between.
- L3's height in the body: near iliocristale (106.16 cm; the usual level is L4, so L3 sits one body plus a disc above it); its depth inside the skin is to be chosen with `bodySd` (back surface).
- Helpers: `sdfGeometry`, `smin`, `tubeSd` in `kit/sdf.js` (6 million cell limit: the femur at a 1 mm cell needs meshing in pieces along its length or a sparse grid); `curveRows` (smooth curve through section rows), `superEllipse2`, `smax`, `ellipsoid` in `kit/body/math.js`; PNG writer `png(width, height, rgb)` exported by `scripts/guide/draw.mjs` (its z-buffer draws points, not triangles: write a small triangle rasteriser).
- Source lessons: Europe PMC `fullTextXML` often cuts off (retry until the text ends with `</article>`); where it answers 500, the PMC article page reads with curl; Crossref rate-limits (wait between calls).

### Decided for round A2 (coordinator, 2 January 2027)
Round A2 is **the generator, the femur and its check; L3 only if there is room left** (else its own worker, A3). No more source searching: an estimate in the rows stays one, marked as it is, and is set by what makes the bone look and fit right.
- **First, one fix:** never cite a paper that was not read. Replace `trotter-1952` with the paper that was read and that gives the formula (doi 10.1038/s41598-023-34670-2, a key in the usual form, Crossref-checked), with "the formula of Trotter and Gleser (1952), as given there" in the note. The same for any other source the last worker read only in a quotation.
- **The femur stands in the body like this** (checked by hand: it fits). The head's centre is level with the top of the greater trochanter (y about 90), so the head's top is at about 92.5 cm. The 49.17 of `kneeHeight` is the middle of the kneecap; the condyles' underside lies 3 to 4 cm below, at about 45.5. That leaves 47 cm, and the thighbone leans inward about 9 degrees going down (the two condyles level), so 48.0 cm of bone stands 47.4 high. Fine-tune inside those.
- **What makes a femur read as real, and must be there from the first picture:** the head two thirds of a ball with its small pit (fovea) a little below and behind the middle; the neck flattened front to back, its upper edge short, its lower edge long and curved; the greater trochanter a big square block with a hollow on its inner side, the lesser one a cone at the back and inside; the ridge between them at the back and the line at the front; the shaft bowed forward, three-sided in the middle with the rough line at its back, which splits in two above the knee with a flat triangle between; the two condyles of different length and curve (spirals, tighter at the back), the groove for the kneecap with its higher outer lip, the deep notch, the epicondyles and the small bump above the inner one.
- **Order:** the fix; the generator with the femur; a triangle rasteriser to PNG (six sides, lit from the upper left, smooth normals; about 100 lines beside `scripts/guide/draw.mjs`); the row check; pictures, the whole fault list, one round of fixes. Commit and push after each.
- Detail: mesh at about 1 mm, finer only where the shape needs it; the full form at most 60k triangles.

## Next round (after round A2; 2 January 2027)

**Done (round A2).** The source fix (`simon-2023` for the femur's length formula). The generator: `kit/bone/field.js` (pieces), `mesh.js` (block marching cubes, meshoptimizer), `shapes/femur.js` (left; right mirrored), `index.js` (`buildBone`), `measure.js`, `check.js`, `place.js`, `femur.test.js`; `scripts/check-bone.mjs femur`, `scripts/draw-bone.mjs femur <out.png> [--joint]` (no Chrome). The femur's row check passes (every number of its row within 2 %, floor 0.15 mm / 0.3 degrees), one closed surface, 60,000 triangles, 7.9 mm under the skin at the least (at the knee).

**Not done.** L3 (no shape, check or picture); no package, part file or surface (round B).

**Femur: still wrong, worst first** (picture `.claude/worktrees/checks/sk-1/femur-4.png`, not in git):
1. Thin streaks and dashes: a pale line across the trochanters (new since the shaft's top was lowered to `Qy - 4`: most likely the cap formula at the end of `shaftSd`), small dark dashes on the shaft just below it and on the sides of the condyles (about y 20). Find them as vertices whose normal disagrees with their faces.
2. The free neck looks short and thick: the head's blend and the trochanters crowd it (its numbers pass the check: 34.0 mm thick, 129.3 degrees). The greater trochanter could stand a little further out.
3. The condyles read as two parallel rollers from below and behind: they should diverge backwards, differ more (the inner narrower and more curved) and the kneecap's groove be softer; the cartilage's upper edge in front has a V notch.
4. The greater trochanter is a flat slab from outside, the lesser one small; the lines above the knee start with small steps; the rough patches on the epicondyles are round.
5. No quadrate tubercle or vessel holes (holes belong to the surface).

**For L3:** rows in `rows/l3.js`; add `shapes/l3.js`, a `measureL3` in `check.js` (`MEASURE`), a place in `place.js` (near iliocristale 106.16 cm, depth from `bodySd`), a sheet in `SHEETS` of `draw-bone.mjs`. `field.js` has `plate`, `bar`, `blob`, `joinPieces`, `sectionReach`, `planeReach`, `firstInside`. Lesson from the femur: build to the row, measure the field, correct the inputs in a few passes, and keep every piece's box valid for the corrected sizes (a box that is too small leaves a crease).


### Decided for round A3 (coordinator, 2 January 2027, after looking at `femur-4.png`)
It reads as a left femur at first sight: head, pit, neck, bow, rough line, notch. Round A3 is **one fix, then L3**:
1. **The dashes and steps are jumps in the field**, all of one kind: a piece that begins or ends at a height does so at once (the shaft's cap across the trochanters; short dark dashes at four heights of the shaft; the line across both epicondyles; the small shoulders on the outline of the rough line where it starts, splits and ends). Every piece must fade to nothing in its own weight over 1 to 2 cm, and the field must be continuous. Write the test first: along lines down the bone's surface, neighbouring samples 0.25 mm apart never differ by more than the field's slope allows. It then guards every bone after this one.
2. **L3** from its row (items 1 to 3 of "What to build"): `shapes/l3.js`, its measures, its place, the same picture sheet. Real from the first picture: the body kidney-shaped from above, its sides and front hollowed in (a waist), the rims raised with the slightly sunken rough end-plates inside; the pedicles high on the body; the canal a rounded triangle; the upper joint faces curved and facing back and inward, the lower ones facing forward and outward, each with its cartilage; the small mammillary bumps behind the upper ones; thin transverse processes, a little swept back; the spinous process a tall hatchet with a thick rough lower back edge. One fault list, one round of fixes.
3. Put in `kit/bone/` what both shapes share (joint face, process, rough place, the self-tuning to the row), so that the next bones are shorter.

Left for the next run (femur): the condyles must spread apart toward the back, and the inner one curve (from below they are two straight rollers now); the greater trochanter stands out and back more, with its hollow; the lesser one larger; the V in the cartilage's upper edge. Shape numbers that are not in the row (the lean, the condyles' reach, the trochanters' places) go into the row as `estimate`, so that a row describes the whole bone.

## Next round (after round A3; 2 January 2027)

**Done (round A3).** `kit/bone/continuity.js`: walks the field in 0.25 mm steps along the surface and halves any odd step, so only true jumps stay. The femur had about 1,000 (the shaft's caps, the rough line's and flat faces' on/off limits, three places in the condyles' cartilage edge); it has none now. `joinPieces` skipped a piece from inside its own box when the field before it was deeper than the blend (a carve did nothing there): fixed. `shapes/l3.js` (the third lumbar vertebra, mirrored at z = 0), `measureL3`, `placeL3` (17 mm under the skin at the least), its picture sheet; every number of its row passes, one closed surface, 40,000 triangles, no jumps. `parts.js` shares: joint face (with its carve and its points), flat process, rough places, dry and living surfaces, the tuner. The femur uses the rough places and surfaces; its own tuning loop is not yet on `tuner`. Tests: `bones.test.js` (all rows). New row entries marked `shape: true` drive the drawing and are not measured.

**Pictures** (not in git): `.claude/worktrees/checks/sk-1/l3-5.png`, `femur-6.png`; `node scripts/draw-bone.mjs <id> <out.png> [--joint]`.

**Not done.** Package, part file, surface (round B).

**L3: still wrong, worst first:**
1. The upper joint processes read as spoons: a thin even rim round a deep flat-floored scoop with a sharp inner edge. They should be solid blocks whose curved face looks inward, the rim uneven and rounded.
2. The lower processes read as pads stuck on (a ridge between pad and stalk, small knobs where they join the arch near the pedicle's end, seen from below).
3. The vessel holes on the front make a mirrored V of round dots: give the front its own, unmirrored places, fewer and uneven (the field is evaluated at |z|, so holes need to be joined outside that).
4. The mammillary bumps hardly show; the transverse processes are still stiff rods with flat ends.
5. The canal from above has a pointed back corner; the lamina looks thin and sharp there. The spinous process is a narrow bar from behind at its root.
6. Drawing inputs tuned far from the row's values to make the measures come out (pedicle angles drawn about 24 and 17 degrees to measure 14 and 4.6; upper face hollow drawn 4 to measure 3). The pedicle is free of blends for only about 3 mm (x 19 to 22), so its angles are measured on a very short stretch and swing by a few degrees with the number of tuning passes (5 passes pass, 6 do not). Make the pedicle longer and clean, then the tuning will hold by itself. `inferiorFacetWidth` carries a 0.15 mm allowance for the mesh reading wider.

**Femur: left** (from round A2): the condyles must spread apart toward the back and the inner one curve; the greater trochanter out and back with its hollow; the lesser one larger; the V in the cartilage's upper edge is gone as a jump but look again; the ridges' starts still show as slight shoulders (their bars now need to start deeper than the blend: `ridge` in `shapes/femur.js`); shape numbers into the row as `shape` entries.

### Decided for round A4 (coordinator, 2 January 2027, after looking at `l3-5.png` and `femur-6.png`)
The dashes are gone and both read as the right bone at once. Neither goes further (surface, package, batches) before these, in this order; one worker, one round of fixes:
1. **The pedicle** (L3): longer and clear of the blends, a short thick-walled bar at the body's upper half, so that its angles are drawn as they are measured. No number may be reached by drawing another one far from it: where the tuner moves an input more than a fifth from its row value, the check says so.
2. **The joint processes** (L3): thick blunt pillars of bone that carry a face, not a spoon or a pad on a stalk. The upper face is a shallow hollow that runs to the edge of its pillar, without a rim; the mammillary bump is a clear knob on its back edge. The lower pillars come straight out of the lamina, which is a broad sloping plate, not a thin bridge.
3. **Less regular:** the vessel holes not mirrored, of unequal size, some as short slits; the two sides of a midline bone differ a little everywhere (a few tenths of a millimetre); transverse processes flat and slightly bent, thinner toward a rounded tip.
4. **Ridges that start from nothing** (femur): the lines at the back still begin with a small shoulder that shows on the outline. Their height must grow from zero over 3 to 4 cm.
5. **The femur's ends:** condyles spreading toward the back, the inner one curved; the head passes into the neck without a band round it; trochanters as in "Decided for round A3". Shape numbers into the row as `estimate`.
6. Then hold both beside photographs of real bones (looking only), if a picture host answers from here; say so if none does.
