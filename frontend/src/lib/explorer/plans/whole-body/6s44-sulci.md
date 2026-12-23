# Step 6s44: the brain's real sulci and gyri (brain level, and the brain in the body)

Planned by the scheduled coordinator, 23 December 2026 (`realism-loop.md`, "The brain": at the brain level the most visible fault left). Runs beside 6s43 (the chest); the two share no source file.

## What is wrong now
`#brain`, default view (`.claude/worktrees/checks/shots/6s44/before/brain-1100x820-step1.png`): the cortex is a lumpy cushion. Its folds are ridged noise: round knobs with no direction, no long sulci, no gyri that run anywhere. The lateral and central sulci are smooth trenches with a black wire lying on top. A real hemisphere is covered by long, winding, round-topped gyri about 1 cm wide, separated by **narrow, deep, dark sulci** whose main courses are the same in everybody.

## The data (measured by the coordinator, 23 Dec 2026)
The sulci's courses from the Destrieux atlas (`destrieux-2010`: Destrieux C, Fischl B, Dale A, Halgren E, "Automatic parcellation of human cortical gyri and sulci using standard anatomical nomenclature", NeuroImage 53(1):1-15, 2010, doi 10.1016/j.neuroimage.2010.06.010, Crossref checked, article text not read) on the left hemisphere of the average cortical surface fsaverage (TemplateFlow, `ciric-2022`, files `tpl-fsaverage_hemi-L_den-41k_*`): the deeper half of each sulcus's points, mapped onto our cortex's box axis by axis, then pushed out from `C0` onto our smooth surface (`baseRadiusOf`). Brain units (x, y, z), left side, front to back along the sulcus. Check: its central sulcus lies within about 0.3 units of our `CENTRAL`, which came from another atlas. Scripts and files: `.claude/worktrees/checks/research/fsavg/` (`lines.py`, `proj.py`, `proj.mjs`): use them for finer lines or more points.

| Sulcus (atlas name) | points on the smooth surface |
|---|---|
| S_front_sup | (-5.1, 1.5, 1.9) (-4.6, 1.8, 2.2) (-4.1, 2.1, 2.3) (-3.6, 2.4, 2.4) (-3.2, 2.6, 2.5) (-2.7, 3.1, 2.0) (-2.2, 3.2, 2.2) (-1.9, 3.4, 2.1) |
| S_front_inf | (-5.4, -0.7, 3.3) (-5.1, -0.3, 3.4) (-4.7, -0.2, 3.6) (-4.4, 0.3, 3.7) (-4.2, 0.6, 3.6) (-3.9, 0.9, 3.6) (-3.6, 1.1, 3.7) (-3.3, 1.4, 3.6) |
| S_precentral-sup-part | (-1.6, 2.6, 3.4) (-1.6, 2.8, 3.2) (-1.5, 3.0, 2.9) (-1.5, 3.2, 2.7) (-1.3, 3.4, 2.5) (-1.1, 3.6, 2.3) (-1.0, 3.7, 2.1) (-0.8, 3.9, 1.9) |
| S_precentral-inf-part | (-2.8, -0.0, 4.5) (-2.9, 0.2, 4.4) (-2.9, 0.5, 4.3) (-3.0, 0.8, 4.2) (-2.9, 1.0, 4.0) (-2.6, 1.3, 4.0) (-2.5, 1.5, 3.9) (-2.4, 1.7, 3.8) |
| S_central | (-1.1, 1.0, 4.6) (-0.8, 1.6, 4.4) (-0.4, 2.2, 4.1) (-0.3, 2.8, 3.6) (0.4, 3.0, 3.5) (0.7, 3.5, 2.9) (0.7, 4.0, 2.2) (1.0, 4.2, 1.6) |
| S_postcentral | (0.6, 1.7, 4.5) (0.9, 2.0, 4.3) (1.1, 2.4, 4.1) (1.7, 2.5, 3.9) (2.0, 2.7, 3.6) (2.0, 3.0, 3.3) (1.9, 3.5, 2.7) (1.9, 3.8, 2.3) |
| S_intrapariet_and_P_trans | (2.7, 2.2, 3.8) (3.1, 2.2, 3.6) (3.4, 2.3, 3.3) (3.7, 2.4, 3.0) (3.9, 2.2, 2.9) (4.4, 2.3, 2.3) (4.7, 1.8, 2.5) (5.1, 1.3, 2.7) |
| S_temporal_sup | (-0.7, -3.1, 4.9) (0.2, -2.7, 5.1) (1.0, -2.4, 5.3) (1.8, -1.9, 5.3) (2.4, -1.3, 5.2) (3.1, -0.8, 4.9) (3.7, -0.1, 4.6) (4.2, 0.5, 4.1) |
| S_temporal_inf | (-0.6, -4.0, 3.9) (0.3, -3.6, 4.3) (0.7, -3.4, 4.4) (1.3, -3.3, 4.4) (2.3, -3.1, 4.4) (3.8, -2.6, 4.4) (4.2, -2.3, 4.3) |
| S_oc-temp_lat | (2.2, -3.4, 4.0) (2.4, -3.3, 4.1) (2.8, -3.2, 4.2) (3.1, -3.0, 4.2) (3.4, -2.9, 4.3) (3.8, -2.7, 4.3) (4.1, -2.5, 4.2) (4.5, -2.5, 4.0) |
| S_occipital_ant | (4.4, -1.0, 4.3) (4.5, -1.2, 4.3) (4.6, -1.3, 4.2) (4.8, -1.5, 4.1) (4.9, -1.6, 4.0) (4.9, -1.7, 4.0) (4.7, -2.4, 3.9) |
| S_oc_middle_and_Lunatus | (5.5, -0.8, 3.4) (5.7, -1.0, 3.3) (5.8, -1.1, 3.1) (6.0, -1.2, 3.0) (6.1, -1.4, 2.8) (6.2, -1.5, 2.6) (6.4, -1.4, 2.3) (6.6, -1.4, 2.1) |
| S_oc_sup_and_transversal | (5.3, 0.8, 2.9) (5.4, 0.6, 2.9) (5.6, 0.4, 2.8) (5.7, 0.2, 2.8) (5.8, -0.0, 2.8) (5.9, -0.2, 2.7) (6.1, -0.3, 2.5) (6.3, -0.3, 2.2) |
| S_front_middle | (-6.5, -1.1, 2.2) (-6.4, -0.8, 2.3) (-6.2, -0.5, 2.4) (-6.1, -0.0, 2.3) (-5.9, 0.2, 2.4) (-5.7, 0.5, 2.3) (-5.5, 0.7, 2.4) (-5.2, 1.0, 2.5) |
| S_interm_prim-Jensen | (2.9, 1.3, 4.3) (3.0, 1.2, 4.3) (3.1, 1.1, 4.3) (3.1, 1.0, 4.4) (3.2, 0.8, 4.5) (3.1, 0.7, 4.5) (3.2, 0.6, 4.5) (3.3, 0.5, 4.6) |
| Lat_Fis-ant-Vertical | (-4.8, -0.8, 3.8) (-4.7, -0.9, 3.8) (-4.6, -0.9, 3.9) (-4.6, -1.0, 3.9) (-4.6, -1.1, 3.9) (-4.5, -1.1, 4.0) (-4.5, -1.1, 4.0) (-4.5, -1.2, 4.0) |
| Lat_Fis-ant-Horizont | (-5.6, -1.6, 3.2) (-5.5, -1.6, 3.3) (-5.4, -1.7, 3.4) (-5.4, -1.8, 3.4) (-5.3, -1.8, 3.5) (-5.2, -1.9, 3.5) (-5.2, -2.0, 3.5) (-5.1, -2.0, 3.6) |
| S_orbital-H_Shaped | (-5.3, -3.4, 2.1) (-5.6, -3.2, 2.2) (-5.7, -3.0, 2.3) (-5.9, -2.9, 2.4) (-5.8, -2.9, 2.5) (-5.8, -2.7, 2.7) (-5.7, -2.7, 2.8) (-5.5, -2.6, 3.0) |
| S_orbital_med-olfact | (-5.3, -3.6, 1.0) (-5.1, -3.7, 1.1) (-5.1, -3.7, 1.3) (-4.8, -3.7, 1.5) (-4.7, -3.8, 1.6) (-4.5, -3.8, 1.7) (-4.2, -3.9, 1.8) |

(The parieto-occipital, calcarine, cingulate and collateral sulci are on the medial face, a flat cut here: not in this step. The notch of 6-0d stays.)

## What to build (`kit/brain.js`; about an hour and a half)
1. **The main sulci as real grooves.** A committed table of the courses above (3D points or unit directions from `C0`, a source comment), used by `folded()`: each a narrow groove with steep walls and rounded lips, about 0.15 to 0.3 units (2 to 4 mm) wide at the opening, 0.35 to 0.7 deep, fading at its ends, its course gently winding (a small noise on the position), a few short side branches. The lateral sulcus the widest and longest; the precentral, central and postcentral sulci three roughly parallel lines from the top margin down to above the lateral one; the superior and inferior frontal sulci running forward from the precentral; the intraparietal back from the postcentral; the superior and inferior temporal sulci along the temporal lobe. The distance is measured on the sphere of directions (or in 3D), not in the lateral (x, y) plane, so that the grooves keep their width where the surface turns to the top and the underside.
2. **The gyri between them**: round-topped ridges about 0.8 to 1 unit wide that follow the sulci. Fill the space between main sulci with secondary sulci, shorter, shallower and winding, that run mostly along or branch from the main ones (for example level lines of the distance to the nearest main sulcus broken up by noise, or a domain-warped pattern oriented by it), so that no patch is wider than about 1.2 units without a sulcus and none looks like bubbles, a maze or stripes. Everybody's secondary folds differ, so their pattern is shape: say so in the code. The two old noise terms go or become a faint texture.
3. **The wires go**: the lateral and central lines stay as parts (hover, click, labels), but as a strip lying in the bottom of the groove, in the sulcus colour, seen only as the groove's dark floor. No black line above the surface anywhere.
4. **Colour**: `cortexTone` by depth as now, so narrow sulci read dark and crowns light; no black.
5. **What must hold**: the built cortex's box within 0.05 units of `BRAIN_UNITS` (`kit/body.js`; set `SHAPE`'s extremes again if the folds move it: the skull is built round it), nothing outside the smooth surface, the lobes' borders and `LATERAL`, `CENTRAL`, `OCCIP` where they are, the hippocampus, the temporal window (6s40) and the cerebellum unmoved; the skin's own tests in `kit/body.test.js` (the cortex under its coverings) green.
6. **High and low**: at the brain level (`cortex: 68`, an edge about 0.08 units) the grooves must be clean, with no teeth; if the mesh is too coarse, a finer subdivision up to about 1.6 times the triangles is fine if one `explorer-prof` run shows no loss. The body's low version (`cortex: 24`, an edge about 0.22) keeps its triangle count: give it the main sulci only, wide enough for its mesh. The body package may grow by 3 KB at most (401,031 of 409,600 bytes now, and 6s43 changes the skin beside you).
7. **The place's texts** (`places/brain.js`, the body's parts if they say it): "with a thin line along the lateral and central grooves" and the like brought up to date: the main sulci follow an atlas, the small folds are ours. Plain words. Add `destrieux-2010` to `sources.json` and to the brain place's sources the way 6s37 or 6s38 did theirs.
8. **Tests** (`kit/brain.test.js`): along each main sulcus the surface is at least 0.25 units deeper than the crowns 0.4 units to either side (at 80 % of its points; the old code must fail for the ones it did not have); the grooves are narrow (width at half depth under 0.35 units, high detail); the gyri: a line across the frontal lobe meets a sulcus at least every 1.3 units. The snapshot `places/__snapshots__/brain.json` regenerated, and its test's "never regenerate" header rewritten (`docs/LOOSE-ENDS.md`: it is out of date).

## Files it may touch
`kit/brain.js`, `kit/brain.test.js`, `places/brain.js`, `places/brain.width.test.js` (numbers, say which), `places/brain.snapshot.test.js` (the header), `places/__snapshots__/brain.json`, `pins/brain.json` (with `npm run labels:pins`, if it moves), `levels/body/bake.js` and `levels/body/runtime.js` (the brain only), `levels/body/body.test.js` (the brain's numbers only), `levels/levels.json`, `src/knowledge/sources.json`, `src/knowledge/parts/body.json` (the brain's text only), what `npm run knowledge` regenerates. **Not** `kit/body.js`, `kit/body.test.js`, `levels/body/skin*.js` or the skin (6s43 works there).

## Acceptance
- `npm run heavy -- npx vitest related --run` on the changed files plus `kit/brain.test.js`, the brain place's tests and `levels/body/body.test.js`: green. eslint clean. Bake twice (same bytes); say which levels changed.
- Label checker on brain and hippocampus at `--sizes=1100x820`: 0 new problems.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s44/`, before (5231, `main`; the default view is already there) and after: the default view, from the front, from above, from behind, from below, close on the frontal lobe, close on the lateral sulcus and temporal lobe; and in the body `profile` and `face3q` of `shoot-body.mjs`. One before/after montage. Look at them against photographs of a whole human brain: could it pass for a cast of a real one? Name what still looks wrong, one line each.
- One `explorer-prof` run at the brain level.
- Dropped: the skin and its scan, other places, build, the full check (after the merge).

## Numbers checked (23 December 2026, `main` at `81be94f`)
`kit/brain.js` (795 lines): `SHAPE` 39, `LATERAL`, `CENTRAL`, `OCCIP` 58 to 60, `baseRadiusOf` 111, `DETAIL` 166, `cortexTone` 222, `folded` in `brainGeometry` (713) with its noise terms and three explicit grooves, the wires (`groove`) after `clipLobes`. `BRAIN_UNITS` `kit/body.js` 114. Body package 401,031 bytes. 1 brain unit is 1.2196 cm.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Own geometry: the table of courses is a measurement, no mesh or surface of the atlas is copied. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5235, branch `cd-6s44`.

## Result (coordinator, 23 Dec 2026, merged)
Done, first round. 22 main sulci at the atlas's courses plus the lateral one, our own secondary sulci between them, the two wires replaced by floor strips in the sulcus colour. High detail 123,270 triangles a hemisphere (was 99,050), low 13,908 as before; the brain builds in 1.1 to 1.3 s in headless Chrome (0.7 to 0.9). `SHAPE` retuned a little so the box, the skull gap and the widest point hold. Still: the gyri even and worm-like; the central sulcus and its two neighbours do not stand out among the small folds; faint hatching on the groove walls close up; from below, the see-through temporal lobe shows its grooves from inside; the brain in the body carries the main sulci only and is much smoother than the brain level's, so its look changes on zooming in; one flat colour, no vessels; the medial face a flat cut.
