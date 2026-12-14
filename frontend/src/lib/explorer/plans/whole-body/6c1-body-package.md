# Step 6c1: the body level package, detached

Part of `../PLAN-whole-body.md` (6c, first half). Needs 6a (`kit/body.js`), 6b (`kit/brain.js`) and 6-0b (smooth lobe borders) merged. One subagent turn, about an hour or a little more. **Visible**, but only at the new link `#body`: nothing else changes, and `body` is not yet in the tree (6c2 makes it the root).

## Goal
Open `#body` and see an adult at true size, which you can fly round: a translucent skin, both hemispheres of the brain inside the head at their true place, and the spinal cord down the back to L1/L2. The brain is drawn from the same generator as the brain level, so 6c2 can hang the brain level under it with a test that the two coincide.

## What to build
1. **Move the figures table.** `src/knowledge/parts/body.json` (kind `figures`) moves to `src/knowledge/figures/body.json`, because `parts/body.json` must hold the body package's parts (skin, brain, spinal-cord) for the graph join (`levels/bake.js`, `xrefs.js` and `knowledge.test.js` glob `parts/*.json`). Update `kit/body.test.js` and `src/knowledge/check.js` (it reads the figures table; make it read the new folder, and keep its rule: every figure cites a source or says noSource). `git mv`, so history follows.
2. **The brain's box from the built brain** (`kit/body.js`). Replace the placeholder brain box (16.5 × 13.5 × 12.1 cm, noSource in the figures table) with the brain level's built extent: the bounding box of `brainGeometry({ detail: 'low' })` cortex and cerebellum, mirrored in z (both hemispheres), times `HEMI_CM_PER_UNIT` (1.25). Since 6-0c the brain is bigger: cortex alone about 17.7 × 12.3 × 14.1 cm (x −7.13 to 7.00, y −5.41 to 4.43, z 0 to 5.62 units per hemisphere); the cerebellum may push the bottom lower. **Measure**, give the numbers, and remove the three placeholder figures from the table (they become derived, so they need no source). Export `brainAnchor(frame)`: the brain level's origin in body cm, chosen so the box's centre lands on `headFrame(frame)`'s centre. The skull-fit tests (min gap 0.5 cm) must still pass; head breadth is 15.43 cm, so a 14.05 cm brain leaves about 0.69 cm a side, and head length 19.95 cm leaves about 1.15 cm front and back; the box is now taller than the old 12.1 cm, so check the top gap (1.0 cm scalp-skull) and the bottom against the skull base too: say the real gaps. If a skull-fit test fails with the true brain, stop and report (do not shrink the brain).
3. **The package** `levels/body/` (`anchor.js` if needed, `bake.js`, `runtime.js`, `body.test.js`; the format in SPEC "Level packages", `levels/hippocampus/` and `levels/mitochondrion/` as models):
   - **Skin:** `bodySd` meshed with `kit/sdf.js` `sdfGeometry` at about 0.5 cm cells, in y slabs (it throws above 6 M cells), joined, then simplified with meshoptimizer's simplifier (a dev dependency already installed; Node only, in the bake) to about 0.5 mm error. Translucent (opacity 0.25 to 0.35), a soft rim light, no depth write, drawn after the brain and cord.
   - **Brain:** `brainGeometry({ detail: 'low' })`, all parts, with the brain level's colours and materials. The lobe meshes are non-indexed: weld them before encoding. Bake the left hemisphere once; the runtime draws the right one as a mirror (scale z = −1, with the face winding flipped), placed by `brainAnchor` and the 1.25 scale. The brainstem tube sits 0.5 to 0.7 cm off the midline, so mirrored it becomes two overlapping tubes: look at it close up and say what it looks like (do not fix it here unless it is a one-line change; suggest a fix).
   - **Spinal cord:** from the brainstem's lower end to the conus medullaris at L1/L2, following the spine's curves (cervical and lumbar lordosis, thoracic kyphosis) close to the back inside the skin, about 1 cm thick with the cervical and lumbar enlargements and the taper of the conus. Length, end level and widths from Crossref-verified sources (none are in `sources.json` yet: add them, each checked against `api.crossref.org`; never invent a DOI). Use `kit/sdf.js` `tubeSd` or a swept tube; the colour of fresh cord (white matter, creamy white).
   - **Parts** in `src/knowledge/parts/body.json`: `skin`, `brain`, `spinal-cord`, each with a plain one-line body and its source.
   - **Place descriptor** (the bake's `place`): id `body`, name `Body`, **`detached: true`** (no parent, not in the tree; reached by `#body`), a short `text` and `what` in plain words, a legend if colours need one. `VIEWS.body` in `places/layout.js` with unit 0.01 (1 unit = 1 cm), the camera from the body's left (+z) and a little in front (−x), the whole body in view.
   - Package size **≤ 400 KB** (manifest + data); give the numbers.
4. Do **not** touch `places/brain.js` (6c2 owns it) or the brain level's picture.

## Files it may touch
`src/knowledge/parts/body.json` (moved, then the new parts file), `src/knowledge/figures/body.json` (new), `src/knowledge/check.js`, `src/knowledge/sources.json` (new cord sources only), `src/lib/explorer/kit/body.js`, `kit/body.test.js`, `src/lib/explorer/levels/body/*` (new), `src/lib/explorer/levels/levels.json` (the bake writes it), `src/lib/explorer/places/layout.js` (`VIEWS.body` only), `src/knowledge/parts-index.json` (regenerated, never by hand), `pins/body.json` (new, from `npm run labels:pins body` if the label checker needs it). Nothing else; if something else must change, stop and say why in the report.

## Acceptance
- `levels/body/body.test.js`: the bake gives the same bytes twice; height 175.62 ± 1 cm; every brain vertex (both hemispheres) inside the skin with ≥ 0.5 cm to spare (sample `bodySd`); the cord's top end meets the brainstem's lower end (≤ 0.3 cm) and its lower end sits at the L1/L2 level from the source; package ≤ 400 KB.
- **Coincidence test** (in `kit/body.test.js` or the package test): the brain level's smooth surface (`insideSmooth` or the low-detail cortex vertices), moved by `brainAnchor(frame)` and scaled by 1.25, lies on the body's brain within 1 mm. This is the test 6c2 relies on.
- `kit/body.test.js` skull-fit tests still pass with the measured box; the figures-table test reads the new path.
- `src/knowledge/knowledge.test.js` passes (it runs `check.js` and fails if `parts-index.json` is stale; regenerate it with `npm run knowledge:parts`).
- Bake: `npm run heavy -- npm run bake:levels` bakes `body` only (the other six are up to date; say so).
- `npm run heavy -- npx vitest related --run` on the changed files, plus the new tests; eslint clean on changed files.
- Shots of `#body` (the default view; a close-up of the head from the left showing both hemispheres through the skin; one of the back showing the cord), looked at by you, listed with absolute paths. Under software rendering, `gtimeout`.
- Label checker on `body` only, at `--sizes=1100x820`, one call under `gtimeout 2400`.
- Dropped: other places' shots and labels (nothing else changes; `places/brain.js` is untouched), build (the coordinator's `check:explorer` after the merge builds).

## Realism (say in the report, with the shots)
- Does the skin read as a person, not a mannequin? Where does it look wrong (shoulders, neck, hands, feet)? Suggest, do not build.
- The brain through the skin at 0.3 opacity: does it read as a brain in a head? Is it sitting where a real brain sits (the top of the brain about 1 cm under the scalp, the temporal lobes at the level of the ears' tops, the cerebellum above the back of the neck)?
- The brain was resized to Lancaster 2007 in step 6-0c (cortex 17.66 cm long, 12.30 cm high). The lobe colours look like a diagram: say how that shows at the body level; do not change the brain.

## Numbers checked (13 December 2026; re-checked 14 December 2026 after 6-0c)
- `kit/body.js`: `FIG.brainLength 16.5, brainWidth 13.5, brainHeight 12.1` (noSource, line 24), `bodyFrame` line 60, `bodySd` line 139, `headFrame` line 182. Units 1 cm, y up, front −x, left +z, feet at y = 0.
- `kit/brain.js` (after 6-0c): `HEMI_CM_PER_UNIT = 1.25` (line 23), `SX = 1.21, SY = 1.27` (line 18), `A = A0 * SX, B = B0 * SY` (line 20). Cortex high detail x −7.13 to 7.00, y −5.41 to 4.43, z 0 to 5.62 units; cerebellum x 1.31 to 6.80; brainstem y −7.05 to −2.07.
- `kit/body.js` line 24 `brainLength: 16.5, brainWidth: 13.5, brainHeight: 12.1`; line 89-90 the brain box, centre `headTop - scalpSkullGap - brainHeight/2`; `headHeight` 23.64 (line 22).
- `src/knowledge/parts/body.json` is `{ "kind": "figures", "id": "body", ... }`; read by `kit/body.test.js` line 3 and `check.js` line 128. `levels/bake.js` line 25, `xrefs.js` line 144 and `knowledge.test.js` line 23 glob `parts/*.json`.
- `registry.js` line 13: `root()` skips `detached` places; line 33 says a detached place is in "All places" and reached by its link.
- `meshoptimizer` 1.1.1 is in `devDependencies`; `levels/bake.js` already imports its encoder.
- 6a body: stature 175.62 cm, biacromial 41.57, chest depth 25.38, head length 19.95, head breadth 15.43 cm.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy. Running hosted: no baseline shot store, so there are no "before" shots (the place is new); say so.
