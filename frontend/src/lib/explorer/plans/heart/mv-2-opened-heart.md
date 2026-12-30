# Step mv-2: the opened heart round the valve

Written by the coordinator, 29 December 2026, for after [mv-1d](mv-1d-one-surface.md) (merged the same day). Read [PLAN-mitral-valve.md](PLAN-mitral-valve.md) first (frame, sources, realism). A level step on `mitralValve`, still detached, still no motion.

## Goal
The valve no longer hangs in nothing: it sits in the opened left side of a real heart. The papillary muscles grow out of the wall of the left ventricle through its meshwork of muscle ridges, the ring lies between the left atrium's floor and the ventricle, and the front leaflet runs up into the curtain under the aortic valve.

## Numbers checked (29 December 2026; men, end of filling, in life)

| What | Value | Source |
|---|---|---|
| Left ventricle, inner width, short axis | 53 ± 5 mm (n 400) | Kawel-Boehm 2020, 10.1186/s12968-020-00683-3 (verified on Crossref: 22:87), read as PMC7734766 |
| Left ventricle, length ring to tip | about 100 to 106 mm: worked out from the ring's movement, 15 mm = 15 % of the length (septum), 18 mm = 17 % (side) | the same, table 6 |
| Solid wall, near the ring: front 7.8, septum 9.0 and 8.8, back 7.9, side 7.7 and 7.5 mm | SD 1.2 to 1.4 | the same, table 26, segments 1 to 6 |
| Solid wall, middle: 6.7, 7.4, 7.9, 7.0, 6.5, 6.6 mm | SD 1.2 to 1.4 | segments 7 to 12 |
| Solid wall, near the tip: 6.5, 6.8, 6.1, 6.2 mm | SD 1.1 to 1.3 | segments 13 to 16 |
| Meshwork (trabeculae), share of the wall's volume | 15.6 ± 1.7 % (six normal hearts, fixed) | 10.1111/joa.13559, table 1, read as PMC8742974 |
| Meshwork's thickness against the solid wall, mean of segments 1 to 16 | 0.57 ± 0.11 | the same |
| Foot of a papillary muscle | in 249 of 255 people not one trunk on the wall but many slender ridges, over 1 cm long, that join into it | Khan 2018, 10.15171/jcvtr.2018.22 (verified: 10:138-143), read as PMC6203870 |
| Aortic ring, across | 23 ± 5 mm | Kawel-Boehm 2020, table 42 |
| Angle between the mitral and the aortic ring | 112 ± 7 to 131 ± 7 degrees over a beat; use about 120 | 10.1530/ERP-14-0019, table 2 (74 healthy adults), read as PMC4676444 |
| Left atrium at its largest, front to back / across / long | 30 ± 5 / 43 ± 5 / 58 ± 6 mm | Kawel-Boehm 2020, table 15 |

Also verified on Crossref: joa.13559 (Riekerk, J Anat 240:357-375) and ERP-14-0019 (Bai, Echo Res Pract 1:11-16). No source found for: the width of single ridges (a fraction of a millimetre to several: our estimate from pictures), the atrium's wall thickness near the ring, the length of the curtain. Look once; else call them our estimate in the text.

They fit together: a ring 38 mm wide in a chamber 53 mm wide leaves about 7 mm of wall shelf to each side, and the muscle heads 21 to 22 mm under the ring with muscles 30 mm long put their feet at about half to two thirds of the way to the tip, as seen in people.

## What to build
1. **`kit/heart/ventricle.js`** (pure, seeded, the valve's frame): the inner surface of the left ventricle from the ring to just below the muscles' feet, a bullet shape, and the solid wall outside it with the thicknesses above. **Opened**: the side toward the viewer in the default view is cut away in one clean dissection cut, so the valve, cords and both muscles are seen as they are now. The cut must not run through a papillary muscle.
2. **The meshwork**: ridges that run mostly from the tip toward the ring, fork, join, and stand free of the wall in places with dark gaps behind; dense and deep low down and between the muscles' feet, fading out toward the ring; the septum's upper part and the way out to the aorta smooth. One distance field with smooth unions, not tubes laid on a wall.
3. **The muscles' feet**: mv-1's rough patches of wall go. Each foot resolves into slender ridges over more than 1 cm that run into the meshwork. The muscles above the feet, the heads, caps and cords stay as they are, to the byte where possible.
4. **The basal cords** start from the real wall.
5. **Above the ring**: a collar of the left atrium's floor, smooth, pale, thin, about 10 to 15 mm high, cut open; it runs into the leaflets without a step. **The curtain**: the front leaflet's base runs on as a pale fibrous sheet between the two fibrous corners up to the aortic ring, of which the nearest part is shown, cut. No aortic cusps unless they come cheaply: then say in the text that they are left out.
6. **Cut faces**: wet red-brown muscle whose fibre direction turns through the wall's depth, a thin pale lining inside, a little yellow fat outside near the ring, where the groove with the vessels runs (no vessels: say so). Never a flat single colour, never ruled lines.
7. Parts and texts: the wall, the meshwork, the atrium's floor, the curtain, each short and sourced. The level's text no longer says it is shown without the heart round it.
8. **Light**: the cavity is deep; the valve must stay the brightest thing in it.

## The camera
It is kept 25 mm from every part (`levels/mitralValve/keepOff.js`). With a wall round the valve that must still leave room to fly in through the cut; the wall may have its own smaller distance if it holds close up.

## Room
After mv-1d the level has 223,380 triangles, 971 KB, 8 draw calls and opens in 2.48 s on the phone setting. The wall gets at most 120,000 triangles; the level's total limit rises to 400,000 triangles and 1.5 MB, only if it still opens in under 4 s on the phone setting. What the camera cannot come near is coarser.

## Tests
The inner width, the wall's thickness per segment, the meshwork's share of the volume and its depth against the solid wall, the angle of the two rings, the aortic ring's width, each within 1 SD; no part of the wall or the meshwork goes through a leaflet (at `open` 0, 0.35 and 1), a cord or a muscle above its foot; every muscle joins the wall by at least five ridges; no floating pieces; same bytes twice. All tests of mv-1 to mv-1d.

## Files it may touch
`kit/heart/`, `levels/mitralValve/`, `levels/levels.json`, `src/knowledge/{sources,parts-index}.json`, `src/knowledge/parts/mitralValve.json`, `public/data/`, `scripts/level-limits.json` and `levels/packages.test.js` (its lines), `docs/SCALES.md` (its line), one paragraph of `SPEC.md`, the plans here.

## Acceptance
mv-1d's views before and after, and new ones: into the meshwork between the feet, one foot close, the cut face close, the curtain from the ventricle, the atrium's floor. Build one foot with the meshwork round it first and look at it before the rest. Held beside photographs of opened human left ventricles (look, never copy). Related tests, eslint, a second bake "up to date", the level's phone limits.

## Rules
The brief rules. If it does not reach the realism bar it stays on its branch, and the report says so.

## Built (30 December 2026)
- **Code:** `kit/heart/ventricleShape.js` (radii, thickness by segment, meshwork depth, the cut planes), `ventricle.js` (one distance field of the wall, meshwork, muscles' feet and fat; meshed and simplified), `atrium.js` (collar, curtain, aortic ring and root). The `rim` mesh and the muscles' wall plates are gone; the basal cords start on the real wall.
- **The cut:** one plane, 9 mm in front of the long axis, turned 22 degrees to +z; a second, flat one 72 mm under the ring.
- **The feet:** the muscles' trunks narrow away under 43 mm; 11 ridges a muscle. Below `SEAM` (-44 mm) they are meshed with the meshwork, one surface; the muscles above are the old field.
- **Measured:** inner width 53.0 mm; segments within 0.3 mm of the table; meshwork about 14 % of the wall's volume and 0.62 of its thickness (both inside 1 SD); aortic ring 23 mm at 122 degrees.
- **Differs from the plan:** the camera keeps 25 mm from the leaflets, cords and ring but 11 mm from the muscles and the wall (at 15 mm or more there is no free room inside the cut). The ring's tube is thinner, so that it lies in the atrium's floor. No aortic cusps. No photographs could be opened from the cloud machine, so nothing was held beside one.
- **What still reads as modelled:** [mv-2b](mv-2b-real-surfaces.md).
