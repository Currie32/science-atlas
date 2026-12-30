# Scales and frames: where every place sits

Every place is its own scene in its own units. A child's origin sits at its anchor in the parent, with **no rotation**. This page lists the numbers and gives the rule to convert between a parent and a child. Values come from `places/layout.js` (`VIEWS`), the `anchor.js` files in `levels/`, and the place files. "unknown" means I could not find it stated in the code.

See also [PLACES.md](PLACES.md) (generated list of places), [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md), and SPEC.md ("The place format", "Level packages").

## The rule: parent coordinates to child coordinates

`transition.js` says it at the top. With `p` a point in parent units, `a` the child's `anchor.at`, `u_p` and `u_c` the metres per unit of parent and child (from `VIEWS`):

```
child  = (p - a) * (u_p / u_c)
parent = a + child * (u_c / u_p)
```

- The ratio `u_c / u_p` is what `transition.js` calls `s` (`childScale`): `s = 2 * anchor.radius / childViewHeight`.
- `anchor.radius = childSpan / 2 / u_p` (`anchorRadius`; `anchorFor(parentId, childId, at)` in `layout.js` does this). `childSpan` is the child's default view height in metres (`VIEWS[child].span`).
- The camera moves the same way. A child's default camera offset, scaled by `s` and added to `a`, gives the parent camera that shows the same picture.
- The child is built in the **parent's axes**. If a child is built in a rotated frame (the nucleosome is), its own `anchor.js` says so.
- A cut plane in the parent (z = 0) is a plane in the child at `z = -a_z * (u_p / u_c)`.

### Worked example 1: neuronCell (1 µm) to nucleus (10 nm)

- `u_p = 1e-6`, `u_c = 1e-8`, so the ratio is 100 (`UNITS_PER_UM = 100` in `levels/nucleus/anchor.js`).
- The anchor is the nucleus centre, `NUC.c = [0, 0.5, -0.4]` µm (from `kit/nucleus.js`; see the `at` in `levels.json`).
- A parent point `p = (1.0, 0.5, 0.0)` is at `((1.0 - 0) * 100, (0.5 - 0.5) * 100, (0.0 + 0.4) * 100) = (100, 0, 40)` in the nucleus level.
- The parent's cut plane z = 0 is the child plane z = 40 (`CLIP = -NUC.c[2] * 100`).
- Check: `anchor.radius = 11.98 µm / 2 / 1 µm = 5.99` parent units, which is what `levels.json` holds (5.989).

### Worked example 2: nucleosome to DNA (both 0.1 nm per unit)

- `u_p = u_c = 1e-10`, so the ratio is 1: the DNA level is not scaled, only moved.
- The anchor is `AT` from `levels/nucleosome/anchor.js`, the middle pair of the 44 pairs of the entry linker: `[-100.08, -24.57, 44.99]` in nucleosome units.
- A nucleosome point `p = (-90, -20, 50)` is at `p - AT = (10.08, 4.57, 5.01)` in the DNA level (1 unit = 0.1 nm, so about 1 nm along the helix).
- Check: `anchor.radius = 6.005 nm / 2 / 0.1 nm = 30.02`, as in `levels.json`.
- The DNA level is built in the nucleosome's own axes. The nucleosome scene itself is the kit's natural frame turned by one rotation (`rotate` in `levels/nucleosome/anchor.js`) so that the entry linker runs along the DNA level's default axis (8 degrees off horizontal).

## The table

"Direction" is the unit vector from the camera target to the camera in the default view (`VIEWS`). "Span" is the default view height in metres. Anchors are in the **parent's** units.

| Place | Parent | 1 unit = | Span | Origin and axes | Cut plane | Direction | Anchor in the parent (how it is computed) | Shared generator with the parent |
|---|---|---|---|---|---|---|---|---|
| `body` | none (root) | 1 cm | about 176 cm (the view is 2.05 m tall, so the whole man shows) | feet at y = 0, y up, the front toward -x, the body's left toward +z, the midline at z = 0 (`kit/body.js`) | none | (-0.29, 0.03, 0.96) | none | the brain: `brainGeometry` (`kit/brain.js`), at `low` detail |
| `brain` | `body` | 1.2196 cm | 13.1 cm | unknown (the model's own axes; a left hemisphere seen from the left, front on the left of the screen) | none | (0.00, 0.07, 1.00) | `brainAnchor(bodyFrame())` = (0.686, 168.719, 0) cm, the brain level's origin in the body's cm (`kit/body.js`); radius 8.09 cm from `anchorFor` (half the brain view, 16.2 cm) | the body draws the same `brainGeometry` (`low`), both halves, at 1.2196 cm a unit |
| `hippocampus` | `brain` | 1.2 mm | 10.6 mm | the cut face looks to +z; medial is +x; the head is at -z (header of `levels/hippocampus/bake.js`); the exact origin is unknown | one cut across the body, plane z = 0, shows the section | (0.09, 0.05, 0.99) | the organ's (0, 0, 0) in the brain, `HIPPO.origin` = (0.70, -2.48, 1.84) brain units (`kit/brain.js`, read by `levels/hippocampus/bake.js`); radius 0.436 | the brain and the body draw the same organ (`kit/hippoOrgan.js`, coarser), at true size (1.2 mm in 12.196 mm), turned a quarter turn about y and pitched (`kit/brain.js` `HIPPO`, placed from the atlas figures, step 6s40) |
| `neurons` | `hippocampus` | 30 µm | 473 µm | unknown; the picture is rotated so the apical dendrites point up | none | (0, 0, 1) | the named point `ca1Anchor` of the hippocampus package, `CA1_ANCHOR = [...at(CA, 0.3, 0.2), 0]`, a spot in stratum pyramidale of CA1 on the cut face (`levelPoint`) | none: the hippocampus draws its own cells |
| `neuron` | `neurons` | 1 µm | 826 µm | the middle of the cell body; +y up the apical dendrite (header of `places/neuron.js`) | none | (0.02, 0.01, 1.00) | `NEURON_ANCHOR`: the soma position of `GROWN.cells[1]` in `places/neurons.js`; radius 13.8; `zoomK 0.25` | no: the tissue place grows cells with `kit/neuron.js` and shortens them; "A whole neuron" uses `kit/pyramidal.js` (SPEC says so, "Level 3a") |
| `dendrite` | `neuron` | 1 µm | 9.8 µm | the shaft runs along x (radius 0.5, `SHAFT_Y` gently bends it); the mushroom spine that the next level zooms into points up in the middle | none | (0, 0, 1) | `obliqueAnchor`: `cell.anchors.designated` of the grown cell (`computePoints` in `levels/neuron/bake.js`); radius 4.89 | the anchor comes from `kit/pyramidal.js`; the dendrite scene does not draw from that generator (it builds its own shaft in `levels/dendrite/bake.js`) |
| `synapse` | `dendrite` | 150 nm | 1.22 µm | bouton above, dendritic spine below, cleft about y = 0 (membranes at y = +/-0.065) | the front half (z > 0) of every membrane is cut away | (0.20, 0.08, 0.98) | `SYNAPSE_ANCHOR = [0, R + 1.2 + 0.04, 0]`: the cleft of the designated spine, in `places/dendriteAnchors.js`; radius 0.61 | none stated |
| `actionPotential` | `synapse` | 100 nm | 424 nm | an unmyelinated axon 0.6 µm across, side-on; the exact origin is unknown | cut open along its length, the front half (z > 0) removed | (0, 0.07, 1.00) | fixed point `[0, 2.7, 0]`, set by hand in `levels/actionPotential/bake.js`; radius 1.41 | none |
| `membrane` | `synapse` | 2.5 nm | 25 nm | a patch of the spine membrane, extracellular side (the cleft) up; the exact origin is unknown | z = 0, front half removed | (0.15, 0.07, 0.99) | `MEMBRANE_ANCHOR = [0.02, TOP - MID, -0.02]` in `places/synapseAnchors.js` (the spine membrane beside the receptors); radius 0.084 | none |
| `ampa` | `synapse` | 2 nm | 26.8 nm | one receptor in a cut-open membrane; the exact origin is unknown | z = 0, front half removed (the front two subunits are drawn ghosted instead) | (0.38, 0.16, 0.91) | `AMPA_ANCHOR = [-0.14, TOP - MID, -0.1]` in `places/synapseAnchors.js`, the third healthy receptor; radius 0.089 | the synapse and this place use the blob kit (`kit/proteins.js`, `kit/ampaParts.js`) |
| `neuronCell` | `neuron` | 1 µm | 29.8 µm | the middle of the cell body; the cell is the one of `neuron` | z = 0 (`THREE.Plane((0,0,-1), 0)`): the front half (z > 0) is removed | (0.11, 0.04, 0.99) | `SOMA_ANCHOR = [0, 0, 0]` in `places/neuron.js`; radius 14.9 | yes: the cell (`kit/pyramidal.js`, `kit/neuronMesh.js`, `kit/sdf.js`) |
| `mitochondrion` | `neuronCell` | 10 nm | 1.45 µm | the middle of one mitochondrion; parent axes, no rotation | the parent's z = 0, which is `z = CLIP = -at_z * 100` here (about -4.9) | (0.11, 0.04, 0.99) | `mitoAnchor()` in `levels/mitochondrion/anchor.js`: one of the first three `LAYOUT.mitos` that lie across the cut (`abs(p_z) <= 0.12`), at least 1.4 µm long, nearest `MITO_HOT`; `at = [-4.796, -5.603, 0.049]`, radius 0.725 | yes: `kit/mitochondrion.js` (`mitoModel('mito-<index>', { w, L })`), meshed by `kit/mitochondrionMesh.js` at low and high detail |
| `nucleus` | `neuronCell` | 10 nm | 12.0 µm | the middle of the nucleus, parent axes, no rotation | the parent's z = 0, which is `z = CLIP = 40` here | (0.11, 0.04, 0.99) | `NUCLEUS_ANCHOR = { at: NUC.c }` in `levels/nucleus/anchor.js`; `at = [0, 0.5, -0.4]`, radius 5.99 | yes: `kit/nucleus.js` (outline, shells, pores, chromatin clumps, nucleolus) |
| `transport` | `neuronCell` | 10 nm | 0.36 µm | y along the microtubule to its plus end, x the way the parent hangs the vesicle, z = x cross y (header of `levels/transport/anchor.js`) | the parent's z = 0, as `wall.clip = -at_z * 100` | (0.11, 0.04, 0.99) | `transportAnchor(LAYOUT)` in `levels/transport/anchorMath.js`: the middle of one straight 0.5 µm piece of an axon microtubule that the cut leaves whole; `at = [2.034, -25.009, -0.061]`, radius 0.180 | yes: the parent's own microtubule, cargo and motor, from `LAYOUT` in `kit/cells/ca1Inside.js` and `models/kinesin.js` |
| `nucleosome` | none yet (**detached**) | 0.1 nm | 21.4 nm | the kit's natural frame (superhelix axis z, dyad axis +x) turned by `rotate()` in `levels/nucleosome/anchor.js` | none | (0.06, 0.03, 1.00) | none until the chromatin level exists (see below) | `kit/nucleosome.js` on `kit/dna.js` |
| `dna` | `nucleosome` | 0.1 nm | 6.0 nm | the middle pair of 44 pairs of the entry linker; the nucleosome scene's axes, no rotation | none | (0.00, 0.10, 0.99) | `AT` in `levels/nucleosome/anchor.js`, the middle pair of the DNA level's stretch of the entry linker: `[-100.08, -24.57, 44.99]`, radius 30.0 | yes: `kit/dna.js` (`dnaAlong`); the level's tests compare its atoms with the kit's |
| `mitralValve` | none (**detached**; under `body`, and later `heart`, from step mv-4) | 1 mm | 134 mm | the middle of the valve's ring; +y into the atrium, -x to the aorta, z along the line between the commissures (+z the anterolateral one); the turn into the body's axes comes in mv-4 | none | (-0.80, 0.14, 0.58) from the target (0, -37, 0) | none | `kit/heart/mitral*.js` (ring, leaflets, muscles, cords), `ventricle*.js`, `atrium.js` (for mv-4 to use) |

Notes:
- `neuronCell`, `mitochondrion`, `nucleus` and `transport` share one viewing direction, so a zoom keeps the picture's orientation.
- `neuron` and `neurons` are both viewed down -z from far away; `neuron`'s 826 µm view is wider than the tissue place's neurons, which are drawn shortened.
- The spans of `hippocampus` and `brain` are close to the "about 1 cm" and "15 cm" in SPEC; `neurons` is 473 µm, not "about 300 µm" as the SPEC paragraph says.
- Since 6s6 (15 Dec 2026) the brain is scaled to a measured man's (1.2196 cm a brain unit, Xiang 2019), a little smaller than the template it was. The hippocampus level keeps its own fixed scale, so against the brain it is now about 2.4 % larger than before. Since 6s40 (22 Dec 2026) the brain draws the hippocampus level's organ at exactly that fixed scale (its true size, 4.3 cm). Since 6s34 (20 Dec 2026) the brain is 12.8 cm wide, not 13.71 (xiang-2019's mean less about 2 of its SD of 4.6 mm: the survey's head, 15.43 cm, does not fit round the mean brain and the sourced coverings, so the inside gives within its spreads; plan `plans/whole-body/6s34-brain-width.md`, figures `brainWidthBuilt` and `skullThicknessParietalSide`). The unit is still 1.2196 cm, so the length (17.2 cm) and the height (12.0 cm) are as before and the hippocampus, which keeps its own size, is as large against the brain as before. Since 6s30 part 2 (20 Dec 2026) the skin's head is 15.65 cm wide above the ears (survey 15.43, `headBreadth`; the floor of the sourced brain and coverings is 15.56): `scripts/fit-head.mjs` caps the skull's breadth at the survey's, or at the covered brain's own where that is wider, and never thins a covering.

## Chromatin, and why the nucleosome is detached

The chain from the nucleus down to DNA is `nucleus`, `chromatin`, `nucleosome`, `dna` (`plans/PLAN-nucleus-to-dna.md`).

- `chromatin` (1 nm per unit) is being built on another branch (`chromatin-level`). It is not in this tree, so there is no row for it yet.
- Until it lands, the `nucleosome` place has no parent. It is marked `detached` in its descriptor and in `registry.js`: it is listed in "All places" and reached by its link or by `#nucleosome`, but it is not part of the tree.
- The plan is that the nucleosome becomes a child of `chromatin`, anchored on the +1 nucleosome beside a promoter's nucleosome-depleted region, and that `dna` keeps hanging on its entry linker. The nucleosome's `bake.js` carries a `TODO(phase 2B)` for this. When that merges, update this table, `PLACES.md` (`npm run docs:places`) and `DECISIONS.md`.
