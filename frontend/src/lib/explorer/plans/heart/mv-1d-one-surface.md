# Step mv-1d: each cord tree one surface

29 December 2026, the coordinator, after looking at [mv-1c](mv-1c-relief.md)'s pictures. Fourth and **last** round of mv-1, on the branch `cd-mv-1`. Whatever it reaches is merged, see "How it ends".

## Where it stands
The relief of mv-1c stays: the leaflets, commissures, muscles, sizes and counts are good, and from the default view, the atrium, the side and the back it looks real. What still reads as modelled (`checks/shots/mv-1c/final`):
1. **Forks** (`edge` centre, `tip` right and top left, `ventricle`): a branch is a tube pushed into a collar, with a jagged or square rim, a flat triangular web like paper, a jump in width and tone.
2. **Roots** (`tip`): cords stand on the pale mound like cut pipes, with a visible rim.
3. **Ends at the leaflet** (`strut`, `strutpm`, `edge` top): the cord ends in a jagged step just before its ridge, sometimes as a rounded thumb.
4. **Outline**: thick cords have a polygonal outline and a rough, sawtooth lengthwise edge between two tones (`tip`, the thick cord's right side).

## What to build
**One closed surface per cord tree**: from inside the muscle's cap, through every fork, to inside the leaflet's ridge. One signed distance field per tree (the present centre lines and radii as round cones, slightly flattened as now, joined by a smooth union whose reach is about the branch's own radius, so that a fork is a soft Y with a thin web), meshed on a sparse grid near the lines only and simplified with the field's normals, as `levels/body/skin.js` does. No collars, no separate webs, no separate `cordEnds`. The root widens into the cap (the cap's own surface is one more member of the field near the root). The end thins and dives under the ridge at a shallow angle, so that where the two surfaces cross there is no step; colour and normals turn into the leaflet's over the last few millimetres, as now.
The lengthwise streaks come from a smooth function of the position along and round the cord, not from the mesh's own edges.

**Build one tree first** (a strut cord with its forks, root and three arrivals), look at it at the distances below, count its triangles, then do the rest.

## Numbers checked
Branch at `e625d727`: 248,423 triangles (255,000; the plan's limit 300,000), 975 KB of 1 MB, 9 draw calls, opens in 3.07 s of 4. The leaflets have 150,166 of the triangles, so the rest (cords, muscles, ring) share about 98,000. If room is short: `cordEnds`' sent normals go with it, and the relief's finest cut can be one step coarser on the posterior leaflet. Cord widths must stay within 1 SD of `zuo-2016` (now 0.56, 0.81, 1.15 mm), lengths and counts in their tests.

## How it ends
Shoot the forks, a root and an arrival at 6, 10, 15, 25 and 40 mm from the camera. Take the nearest distance at which nothing on the list above can be seen. If that is more than the present 3 mm, set the camera's reach there (`minDist`, and what keeps the camera off the parts: `nav.bounds` or a `nearest()` as `places/neuron.js` has), check that no way of moving gets closer, and say in the level's text that the closest look comes later (mv-5). Do not start another round.

## Files it may touch
`kit/heart/`, `levels/mitralValve/`, `levels/levels.json`, `src/knowledge/parts/mitralValve.json`, `scripts/level-limits.json` and `levels/packages.test.js` (its lines), `SPEC.md` (its paragraph), the plans here.

## Acceptance
mv-1c's views beside the new ones, and the distance series. A test: each tree's mesh is closed and in one piece, and starts in a cap and ends under the leaflet's face (the present code must fail it). All tests of mv-1 to mv-1c. Related tests, eslint, a second bake "up to date", the level's phone limits.

## Rules
The brief rules. About an hour: if the field per tree does not work by then, keep the best state that passes the tests and end as above.

## Built (29 December 2026)
- **One surface per tree** (`kit/heart/mitralCordMesh.js`, replacing `mitralSweep.js`): 28 cord trees, each one closed piece. Flattened round cones along the old centre lines, joined by a smooth union whose reach follows the thinner branch and the angle between the surfaces (so nothing swells where two branches lie one in the other); branches start as thick as their parent and splay. Marched on a sparse 0.1 mm grid, simplified with the field's normals (0.0285 mm), specks under 60 triangles dropped, edges the simplifier pinched split. Collars, webs and `cordEnds` are gone.
- **Root and end**: the muscle's field and the leaflet's face are members of the union, only near the limbs (elsewhere they would be hidden surface). The face member lies under the leaflet, but just over it right by the cord, so that the leaflet's ridge does not stand before the cord's end as a step. The caps are shorter and smooth (the trees cover their tips).
- **Kept inside the limits**: the posterior leaflet's finest cut is one step coarser; the trees' points and colours are rounded before packing; the cords' finest shader grain is off (it showed as hatching). Basal feet moved 0.4 mm inward (they came through the cut wall).
- **The camera's reach: 25 mm** (`levels/mitralValve/keepOff.js`, `nav.distance`; `minDist` 25; the level's text says a closer look comes later). `nav.bounds` cannot keep the camera off inner parts and a `nearest()` only moves the near plane. Checked in the browser: setCamera inside, wheel, flying and turning stay 24 mm or more from every part.
- **Numbers**: 223,380 triangles (cords 51,664; limit 255,000), about 981 KB of 1 MB, 8 draw calls, opens in 2.48 s on the phone setting. Widths marginal 0.55, basal 0.81, strut 1.15 mm. The bake of this level takes about 17 s (8 before).
- **Still not right, nearer than the camera now goes**: at 6 to 20 mm a ragged line where a cord's end meets the leaflet's ridges, a smooth patch there without the leaflet's grain, flat facets on the thick cords and at the roots, and the muscle's coarse facets. **At 25 mm and more**: the ends on the leaflet are smooth broad tongues, less finely split than mv-1c's; roots of one muscle head overlap as separate surfaces, with small nubs.
