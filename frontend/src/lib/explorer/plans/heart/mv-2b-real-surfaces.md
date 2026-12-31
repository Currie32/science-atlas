# Step mv-2b: the opened heart, what still reads as modelled

Written 30 December 2026 by the mv-2 worker, after its last shots (`checks/shots/mv-2/after`). Read [mv-2](mv-2-opened-heart.md) first. A level step on `mitralValve`; same files, same numbers, same tests.

## Goal
The heart round the valve passes beside a photograph of an opened left ventricle, from the default view and from outside.

## What to fix, worst first
1. **Above the ring** (`atrium.js`): the collar reads as a cup with a wavy rim, the curtain as a flat panel with a rod across it, the aortic root as a separate hoop. One thicker, soft, folded piece: the curtain swelling into the three-lobed root, no visible cord, the atrium's wall drawing in round the root.
2. **The outer shape**: from the side and behind it is a barrel with one even band of fat and a flat lower edge. Taper it toward the tip, hollow the groove under the atrium, break the fat into lobules that stop and start.
3. **The cut's edge**: at the closest reach it is notched (marching cubes where the cut crosses thin ridges). Clip the simplified wall and meshwork by the plane and triangulate the cross-section, so that the edge is exact.
4. **The cut face**: it reads as one red with faint pale scratches; the turning of the fibres through the depth hardly shows.
5. **The meshwork close up**: ridges are smooth, even rods and the lower edge is faceted. Finer cross strings, flattened and creased ridges.

## Decided by the coordinator (30 December 2026, after looking at mv-2's pictures)
Kept as they are: the meshwork, the muscles' feet, the valve. In this round points 1, 2 and 3, in this order; 4 and 5 only if time is left, else they go to `mv-5`.
- **1, one body above the ring**: curtain, aortic root and atrium's floor become ONE distance field with smooth unions and real thickness, meshed once, not three sheets that touch. No rod, no hoop, no gap line at the ring (`atrium.png` shows a dark slit round it). The root swells into its three sinuses where the curtain ends. The torn or cut rim is one plane or a soft uneven cut, not a wave.
- **2, the wall goes on to the tip**: no flat lower cut. The chamber and its wall taper and close at the heart's tip (about 100 to 106 mm under the ring, wall thinner there; a rounded cone, not a barrel), opened by the same dissection plane. At the base the shoulder is round, not an edge. Fat as lobules along the groove, thicker and thinner, with an uneven lower border.
- **3, the cut's edge** exact, by clipping the mesh with the plane. Slabs that the plane leaves standing free in front of the wall (left in `default.png`) go: a ridge is cut whole or stays whole.
- The default view shows the whole piece, not cropped at the top or the bottom.
- Room: up to 400,000 triangles and 1.7 MB, if the level still opens in under 4 s on the phone setting.

## Before starting
Photographs of opened hearts: try the figures of PMC6203870 and PMC8742974 by the `pmc-oa-opendata` route (`docs/LOOSE-ENDS.md`), which works from here. Look, never copy or trace.
Look at photographs of opened human left ventricles (never copy): the mv-2 machine could not reach any.

## Numbers checked
None new (mv-2's). Budgets now: 326,000 triangles (limit 400,000), 1.43 MB of 1.5, opens in about 3.1 s of 4: there is little room in the package, so take it from the fine ridges or the wall's flat outer face.

## Files it may touch
`kit/heart/atrium.js`, `ventricle*.js`, `levels/mitralValve/`, `levels/levels.json`, `scripts/level-limits.json`, the plans here.

## Acceptance
mv-2's views before and after; its tests; the second bake "up to date"; the level's phone limits.

## Rules
The brief rules.

## The last round (coordinator, 30 December 2026, evening, after looking at `dfeec27a` from eight sides)
Points 1 to 5 are built and good: one body above the ring, a closed tip, an exact cut, fibres in the cut face. The machine that built them was lost before the checks. What is left, and nothing more:
1. **The slit at the hinge**: from below the front leaflet (camera [-60, -30, 50], target [5, 5, -5]) a bright line runs between the leaflet and the curtain, and a second one between the ring and the atrium's floor on the right; the backdrop shows through. Close them (overlap or a shared edge), do not hide them with a colour. Look along the whole ring, from above and below, for more.
2. **Bright red and pale specks** along the edge where the meshwork meets the cut and beside the muscle on the right (camera [-55, -60, 55], target [5, -65, -5]): slivers or flipped triangles of the clipping. Remove them in the mesh; a test counts slivers and flipped triangles along the cut.
3. **The default view** leaves half the picture empty: nearer, the whole piece in frame at 1440x900, 1100x820 and on a phone, nothing cropped.
4. **The checks**: all tests of `levels/mitralValve` and `kit/heart` and the related ones, eslint, `packages.test.js`, knowledge, a second bake "up to date", the level's phone limits (at most 400,000 triangles and 1.7 MB, open in under 4 s), the label check at 1100x820. Texts of parts and level still true for what is drawn now.
5. A "Built" section here: what mv-2b built, its numbers, what is left for `mv-5`.

## Built (30 and 31 December 2026)
- **Code:** `atrium.js` (curtain, aortic root with its three sinuses, atrium's floor and ring as one closed field with thickness), `ventricle.js` (the wall runs on to a closed, rounded tip; fat in lobules along the groove with two streaks below), `meshTools.js` (the cut: the meshes are clipped by the plane, the cross-section triangulated, points welded, flecks dropped).
- **Checked by the coordinator on 31 December** (`d587f28`), because the machine that built it was lost before its report: ten views; the slits at the hinge and the specks beside the cut are gone, the default view shows the whole piece. 47 tests of the level and the packages pass, eslint 0, second bake "up to date"; 314,866 triangles, 15 draw calls.
- **Left for `mv-5`:** the ridges are still smooth rods close up; fine even dashes on the cut face near the outer skin (camera [-55, -60, 55]); a backdrop glint at the outer end of the front corner of the ring from below; the photographs named above were not opened.
