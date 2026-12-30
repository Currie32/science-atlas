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

## Before starting
Look at photographs of opened human left ventricles (never copy): the mv-2 machine could not reach any.

## Numbers checked
None new (mv-2's). Budgets now: 326,000 triangles (limit 400,000), 1.43 MB of 1.5, opens in about 3.1 s of 4: there is little room in the package, so take it from the fine ridges or the wall's flat outer face.

## Files it may touch
`kit/heart/atrium.js`, `ventricle*.js`, `levels/mitralValve/`, `levels/levels.json`, `scripts/level-limits.json`, the plans here.

## Acceptance
mv-2's views before and after; its tests; the second bake "up to date"; the level's phone limits.

## Rules
The brief rules.
