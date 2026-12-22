# Step 6s40: the real hippocampus in the brain (brain level, body level's brain)

Planned by the scheduled coordinator, 22 December 2026 (review 7, fault 1). Realism is decided from data, never asked (owner, 19 Dec).

## What is wrong now
- The hippocampus at the brain level (and in the body's head) is a glossy red tube, x -2.06 to 4.05, y -2.54 to 2.22 (brain units): about 2.6 times too long, bent up like the fornix, its tail in the parietal lobe. Zooming in then shows another object: a 4.26 cm organ with a head, a body and a tail. SPEC: a child level shows the same object as its parent.
- The temporal lobe is one see-through piece with hard straight edges: a square window cut in the brain, with a corner at the back.
- The entorhinal cortex is a teal ellipsoid floating outside the hippocampus.

## The figures (measured by the coordinator, 22 Dec 2026, from the Harvard-Oxford subcortical atlas, 25 % and 50 % max-probability, MNI152 NLin6, TemplateFlow, `ciric-2022`; mapped onto our cortex's box exactly as 6s38's table, both hemispheres; say in the code "measured from the atlas volumes (TemplateFlow), 22 Dec 2026")
Brain units (1.2196 cm), x front to back, y up, z from the midline. Length along the axis 3.5 to 3.8 units (4.3 to 4.7 cm); the level's organ is 4.26 cm along its curved axis, so it fits **at its own true size** (scale 1.2e-3 / 0.012196 = 0.09839 brain units per organ unit).

| x | y range | z range | centre |
|---|---|---|---|
| -0.9 | -3.74 to -3.37 | 1.38 to 2.24 | (-0.91, -3.55, 1.82) |
| -0.5 | -3.74 to -2.79 | 0.72 to 2.53 | (-0.49, -3.20, 1.67) |
| -0.1 | -3.52 to -2.50 | 0.94 to 2.68 | (-0.10, -3.00, 1.83) |
| 0.3 | -3.30 to -2.35 | 1.23 to 2.75 | (0.28, -2.78, 2.02) |
| 0.7 | -2.93 to -2.13 | 1.38 to 2.68 | (0.71, -2.51, 2.09) |
| 1.1 | -2.64 to -1.98 | 1.23 to 2.68 | (1.09, -2.25, 2.00) |
| 1.5 | -2.28 to -1.25 | 0.80 to 2.46 | (1.52, -1.75, 1.77) |
| 1.9 | -1.91 to -1.25 | 0.58 to 2.10 | (1.89, -1.51, 1.43) |

The organ's frame in the brain: organ +z (tail) is brain +x (back), organ +y is brain +y, organ +x (medial) is brain -z. The coordinator fitted the organ's solid to the atlas volume (a rigid fit): pitch about 0.50 rad (29 degrees, the tail up), yaw under 0.05, the roll poorly fixed by the data (take 0: the section stays upright), the organ's origin at about (0.73, -2.61, 1.94). The fitted axis runs (-0.91, -3.39, 1.88), (0.07, -2.93, 1.94), (0.71, -2.62, 2.00), (1.31, -2.24, 2.07), (1.60, -1.67, 1.86): within about 0.1 to 0.2 of the atlas.

Entorhinal cortex: it lies in the front of the parahippocampal gyrus, which the cortical atlas (anterior division) puts at x -1.6 to 0.5, y -4.69 to -3.0, z 0.72 to 2.5 (centre -0.64, -3.84, 1.60): below, in front of and medial to the hippocampus's head.

## What to build (about an hour and a half)
1. **The organ from the level's own generator**: `kit/brain.js` takes the hippocampus from `kit/hippoOrgan.js` (`buildOrgan`, `buildFimbria`), joined into one mesh, placed by one exported transform (scale, rotation, origin). The full organ has 76,830 triangles: build it coarser for the brain level (about 8 to 12 k; fewer rings and outline points by a parameter whose default leaves the hippocampus package **byte for byte the same**) and coarser still for the body (about 1 to 1.5 k). Include the fimbria and the drawn piece of the crus of the fornix if it stays inside the hemisphere and looks right; else end it at the tail and say so. If importing the generator puts it in the browser chunk, report the gzip change of `BodyExplorer` (579.74 kB now); keep the growth under 8 kB or bake it.
2. **Its colours are the level's** (cream alveus, pinkish grey dentate and parahippocampal side; its vertex colours), not red with a glow. It must still be found at the default view: the gold marker sits on it, and the lobe over it may be clearer there. Update every text and legend that says "red" (`places/brain.js`, `levels/body`, knowledge parts/steps), and "about 5 cm long" to the 4 to 4.5 cm the level says (its source stays).
3. **The see-through window becomes soft**: the temporal lobe is opaque at its borders with the other lobes (it meets them with the same colour and no edge) and fades to see-through (about 0.25 to 0.36) over the hippocampus and the entorhinal cortex: an alpha per vertex from one shared function in `kit/brain.js`, used by the brain level and by the body level's brain. The fade is at least 0.8 units wide, with no visible edge. Picking the lobe still highlights all of it; low quality and the transition fades still work.
4. **The entorhinal cortex**: a soft patch of cortex on the medial and under side of the front of the parahippocampal gyrus, in the place above, touching the hippocampus's head from below; a cortex tone a little different from its neighbours (not teal); its outline stays called schematic in the text.
5. **The zoom**: the anchor in `levels/hippocampus/bake.js` is the organ's origin from item 1's transform (one source of truth or a test that ties the two); look at the zoom from the brain to the hippocampus (`shoot-zoom.mjs` can stall on this pair under software rendering: limit it to 5 minutes; else shoot the brain close up at the anchor and the level's arrival view) and say if it reads as the same object. Zooms do not turn the view: do not add that.
6. **Tests**: the organ's centre line within 0.3 units of the table at five values of x (the old tube must fail it); it lies inside the smooth hemisphere, and at least 95 % of it below the lateral sulcus's border; the anchor equals the transform's origin; the hippocampus package unchanged except the anchor; the temporal alpha is 1 at the borders.

## Files it may touch
`kit/brain.js`, `kit/brain.test.js`, `kit/hippoOrgan.js` (a detail parameter only), `places/brain.js`, `places/brain.width.test.js`, `places/__snapshots__/brain.json`, `pins/brain.json`, `pins/hippocampus.json`, `levels/hippocampus/bake.js` (the anchor, texts), `levels/body/bake.js`, `levels/body/runtime.js`, `levels/body/body.test.js` (the brain's parts only), `levels/levels.json` (the bake writes it), the knowledge files whose words change, `docs/SCALES.md` (the hippocampus row). **Not** `kit/body.js` or `levels/body/skin.js` (6s41 works there at the same time) and not the brainstem (6s42).

## Acceptance
- A table: the organ's centre line and extent, before, after and atlas.
- `npm run heavy -- npx vitest related --run` on the changed files plus `levels/bake.test.js`, `labels.test.js`: green. eslint clean. Bake twice.
- Label checker at brain, hippocampus and body, `--sizes=1100x820`: 0 new problems.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s40/`, before (5231, `main`) and after, in one montage: the brain level's default view, from below, from the back left, close at the hippocampus; the body's `profile` and `temple` (see-through). Look at each: one line of what still looks wrong.
- Dropped: the skin scan, other places, build unless item 1 needs it, the full check (after the merge).

## Numbers checked (22 December 2026, `main` at `ab65806`)
`kit/brain.js`: `HIP_CTRL` 137, the tube 558 to 560, `ENTORHINAL_AT` 571; `places/brain.js`: lobes 34 to 42, the hippocampus 54, the text 72; the anchor `levels/hippocampus/bake.js` 192; `levels/body/runtime.js` 83, 91; the opacity test `levels/body/body.test.js` 152; organ 196 rings by 200 outline points, 76,830 triangles, the cut at ring 101. Body package 357 KB of 400.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5233, branch `cd-6s40`.

## Result (coordinator, 22 Dec 2026, merged)
Done. Placed at origin (0.70, -2.48, 1.84), pitch 0.52, yaw -0.04 (the section's middle, not the spine, follows the atlas): within 0.3 units of the table from x -0.5 to 1.1, 0.33 at 1.5; the tail ends at 1.81 (atlas about 2.0). 11,662 triangles in the brain, 1,365 in the body; the hippocampus package's data unchanged. The medial face stays opaque and the lobes are drawn on both sides, so the window shows tissue, not the background. The lobe fades to alpha 0.30. Still: the entorhinal pad has no gyrus round it; the crus of the fornix stays lateral (a real one sweeps to the midline) and is a thin thread; from below the view into the shell is dim; thin light slivers where the medial face meets the folds (from the back left); in the body's head the organ is faint.
