# Steps mv-3a and mv-3b: the beat

Written by the coordinator, 31 December 2026, for after mv-2 ([mv-2](mv-2-opened-heart.md), [mv-2b](mv-2b-real-surfaces.md)). Read [PLAN-mitral-valve.md](PLAN-mitral-valve.md) first (frame, sources, realism). Two steps, one agent each, in this order; the level stays detached.

## Goal
The opened heart beats. The leaflets open and close, the cords stay taut, the muscles shorten and come closer together, the wall thickens and draws in, and the ring comes down toward the tip and goes back, all at the times and by the amounts measured in healthy people. Slowed down on screen, and the text says by how much.

## Numbers checked (31 December 2026; healthy adults, men where given)

| What | Value | Source |
|---|---|---|
| One beat at rest | 952 ms (63 ± 10 beats a minute, all ages) | Alhakak 2023, 10.1007/s00392-023-02269-2 (Crossref: 114:430-442), table 1, read as PMC11946970 |
| Valve shut to aortic valve open / ejection / aortic valve shut to mitral open, men | 38 ± 10 / 286 ± 23 / 100 ± 19 ms | the same, table 2 |
| So filling, the mitral valve open | about 528 ms: what is left of the beat | worked out |
| Fall of the first filling wave (deceleration time) | 189 ± 41 ms; first wave 1.4 times the second (1.1 to 1.8) | the same, table 1 |
| Papillary muscle length, filled / emptied, front / back muscle, men | 21.7 to 34.7 / 15.9 to 26.5 and 23.8 to 32.0 / 17.8 to 24.4 mm (ranges of 130 men) | Zhang 2026, 10.3390/jcm15093496 (Crossref: J Clin Med 15:3496), table 4, read as PMC13163397 |
| The muscles' shortening, men | 14.1 to 38.7 % and 21.0 to 27.6 % (middle about 26 and 24 %) | the same |
| Distance between the two muscles, filled / emptied, men | 18.5 to 25.1 / 6.5 to 14.7 mm | the same |
| Muscle tip to ring, early / late in the contraction, men | 16.6 to 29.6 / 15.4 to 30.2 and 17.5 to 30.9 / 16.4 to 31.0 mm: **it hardly changes** | the same |
| Ring's travel toward the tip | 14.5 ± 1.6 mm (16 controls); 15 to 18 mm in mv-2's source | Leng 2018, 10.1038/s41598-017-18354-2 (Crossref: Sci Rep 8:81), table 2, read as PMC5758818 |
| Ring, front to back, filled / emptied | 25.0 ± 2.5 / 32.1 ± 2.5 mm; side to side 34.6 / 35.5 mm; surface 8.7 / 10.8 cm² | the same, table 3 |
| Ring while the ventricle contracts | nearly constant: front to back 32.3 mm at 10 % of it, 33.7 at its end; area 9.69 to 9.93 cm² | Henry 2022 (748 people) |
| Cords while the ventricle contracts | up to 1.16 and 1.23 times as long as at its start | 10.4330/wjc.v16.i5.274, 11 people aged 67 to 85, read as PMC11135327: old hearts, long threads measured on CT. Not used for the size of the stretch; it only says that they do not go slack |

**How the two sources of the ring fit:** Henry's first frame is the one after the valve has shut, Leng's is the filled heart just before it. The ring is smallest as the valve shuts and has most of its size back at once. So: Henry's size in the contraction (our ring as built), and Leng's ratio (area 0.81, front to back 0.78) at the end of filling.

**Not found yet:** the first filling wave's rise time, the pause in the middle of filling, when the second wave starts, and how far the leaflets drift together between the waves. Search once (Doppler and M-mode papers); what is not found is called our estimate in the text. Left ventricle's inner width and wall when emptied: Kawel-Boehm 2020 (PMC7734766), already in `sources.json`; read them there.

## mv-3a: the heart moves

### What to build
1. **One clock**, `kit/heart/beat.js`, pure: time in the beat -> `open` of the leaflets, the ring's travel and size, the muscles' shortening and distance, the wall's drawing in. Smooth and periodic, no jump at the seam. The numbers above are its knots.
2. **The wall, the meshwork, the feet, the muscles, the atrium's floor and the curtain** move by ONE smooth warp of space computed in the vertex shader from the position alone: the tip nearly still, the ring coming down, the chamber narrowing, the wall thickening as its volume stays the same. Normals follow the warp. No data for each vertex.
3. **The leaflets and cords**: the mesh stays the one baked at `open` 0.35 and is moved. Each vertex carries its place on the leaflet (`u`, `v`) or its place along its cord (and which end it belongs to) in a few bytes; the displacement comes from a small baked table over (`u`, `v`, pose) made with `leafletPoint(u, v, open)`, about eight poses. A cord's lower end follows its muscle's head through the same warp, so its length changes by less than 5 %.
4. **When shut, the leaflets meet**: the rough zones lie against each other over several millimetres, the meeting line about 10 mm under the ring, no hole and no crossing.
5. **The camera's distance** (`keepOff.js`) holds for every moment: it is worked out over the whole beat, not for one pose. The way in through the cut must stay open.
6. "Pause motion" stops it. With reduced motion set in the browser it stands at 0.35, as now. Before a visitor has done anything it beats, about six times slower than life.

### Build this first and look
The leaflets and cords alone at eight moments, from the side of the cut and from above, before the wall moves. If moving the baked mesh tears or creases the cords' ends at the leaflet, stop, say so in this plan, and do the wall and the ring first.

### In two parts, a fresh agent for each (coordinator, 1 January 2027)
- **Part 1 (first agent, then report):** the clock (1) with all its knots; the warp of space (2) as a pure, tested function, used so far only to move the cords' lower ends and the ring's edge of the leaflets; the leaflets and cords in motion (3, 4); "Pause motion" and reduced motion (6). Shoot the leaflets and cords alone at eight moments, from the side of the cut and from above, and close at the shut valve and the widest opening. The rest of the heart may stand still in this part: it is not merged on its own.
- **Part 2 (second agent, same worktree, after the coordinator has looked):** the warp in the shaders of the wall, meshwork, muscles, atrium floor and curtain (2), the camera's distance (5), the whole acceptance.

### Room
Now 314,866 triangles, 15 draw calls. Triangles and calls do not rise. The package may grow by 0.25 MB. The phone limits stay (`scripts/level-limits.json`).

### Tests
Each number above at its moment; the whole beat periodic and smooth; at 24 moments: no leaflet through the other, through a cord, a muscle or the wall; cord lengths within 5 %; the shut valve has no hole seen from above; muscle tip to ring constant within 2 mm; the wall's volume constant within 5 %. The still pose at 0.35 gives today's picture. All tests of mv-1 and mv-2.

### Acceptance
Sixteen frames of one beat in a grid from three sides (default, above, into the chamber), and close ones at the shut valve and at the widest opening. The level's phone limits, labels at 1100x820, related tests, eslint, a second bake "up to date".

## mv-3b: the tour, labels and cards
Four steps: filling (first wave, pause, second wave), shutting, the contraction with the cords holding, opening again. In each the motion runs through its part of the beat only. Labels: leaflets, cords, muscles, ring, meshwork, curtain. A card for each part. Pressures are named in words unless a source for the numbers is read.

## Files they may touch
`kit/heart/`, `levels/mitralValve/`, `levels/levels.json`, `scripts/level-limits.json` and `levels/packages.test.js` (its lines), `src/knowledge/` for this level and `sources.json`, `public/data/`, `pins/`, `places/layout.js` (its line), one paragraph of `SPEC.md`, the plans here.

## Rules
The brief rules. If the motion does not look like a real valve it stays on its branch.

## mv-3a as built (merged 1 January 2027; seven rounds, their notes are in this file at commit `f4621995`)

**Where it is**
- `kit/heart/beat.js`: the clock. `beat(ms)` gives the leaflets' `open`, the ring's `travel` and size, the chamber's `squeeze`; ms 0 is the valve shutting, it opens at 424; `beatTime(clock)` is six times slower than life. `STILL` is the baked pose (0.35 open): clock 0, reduced motion.
- `kit/heart/warp.js`: one smooth warp of space for wall, meshwork, muscles, ring, atrium floor, curtain and the roots of leaflets and cords; in JavaScript and, with the same constants, in GLSL (`warp.test.js` holds them together).
- `levels/mitralValve/motion.js` and `moveShader.js`: the leaflets (a table over place and opening) and the cords (strands solved in the bake by `cordSolve.js` at set moments), moved in their vertex shader from one small float texture a frame (0.2 ms of script). `motion.apply` does the same in script, for tests and the bake.
- `swept.js` (bake) and `keepOff.js`: the camera's distance, 4 mm from any place the beat takes a part to. `pick.js`: hover and tap while it beats.

**Numbers it holds (tests)**: ring travel 14.5 mm; muscles shorten 28 and 27 %, tip to ring steady within 2 mm; outer wall moves in by at most 3.3 mm in one smooth curve, chamber 53 to about 36 mm wide; widest opening 5.2 cm2 seen along the flow; cords 0.95 to 1.02 of their length; joins open by at most 0.02 mm.

**Our estimates, and called so in the text**: the widest opening, the first wave's rise, the pause in the middle of filling and the second wave's start (searched on Europe PMC, 1 January 2027: no open paper gives them; do not search again).

**Left as it is**: many cords have some slack even when shut, a few small bows near one muscle's head; wide open, short bows hang under the curtain; from above the ring narrows little.

**For mv-3b**: labels are hung on baked places: an anchor on a moving part needs the warp (`warp(p, state)`) or a part that stands still. The pause control and `ambient(clock)` are in `runtime.js`.

### The opening time (round 7)
- **Measured** (`check-level-limits --only=mitralValve`, scaled; this machine calibrates at x0.82 to x0.86 when quiet): `main` 2.56 s in one run on a loaded machine (x1.42), 3.94, 3.98, 4.04 and 4.05 s when quiet; this branch with plain `keepOff` 3.99 s; with the beat's `keepOff` as it was 5.56 s and (quiet, after the bake of the swept places) 4.48 s. The scaled number moves by several tenths with the machine's load.
- **Swept places baked** (`levels/mitralValve/swept.js`; one bit a voxel, 31.7 KB before compression, data.bin +3.3 KB): worked out from the numbers as the page decodes them (new hook `fromPackage` in `levels/bake.js`), the distance equal at 200,000 points to the one worked out in the page before. Then 24 moments and the turns instead of six; the way into the chamber is as open as before (nearest 12.9 mm along it).
- **Next largest pieces:** the shaders are compiled while the data downloads (`standIns(manifest)` in the runtime; `stage.js` and `loader.js` now hand the manifest on; 13 programs linked with and without, so none is compiled twice), about 0.35 s; the camera grid's distance passes are a third faster, same values.
- **Result:** 3.97 s (three runs 4.16, 3.91, 3.97; limit 4.00), `main` 4.04 s in the run straight after it. The margin is thin on this machine for both: a failure here is not by itself a fault of the beat. Further pieces if it is needed: `computeVertexNormals` (about 0.11 s in a profile at 4x), the camera's grid built after the first frame in slices (about 0.25 s).
- Pictures (still and 0, 324, 504 ms, three views, against 93f399bc): equal but for 1 to 8 pixels in the view into the chamber.
