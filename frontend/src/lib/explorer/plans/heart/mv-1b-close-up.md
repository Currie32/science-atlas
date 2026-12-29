# Step mv-1b: the valve close up

29 December 2026. The second round of [mv-1](mv-1-valve.md) (read its "Built" section and [PLAN-mitral-valve.md](PLAN-mitral-valve.md)), on the same branch `cd-mv-1`. mv-1 has the right shape and sizes and looks real from a distance and from the atrium. Close up it does not, and the camera can go there (`docs/REALISM.md`, "Realistic from the first build"), so it is not merged yet.

## What is wrong (the coordinator's look at `checks/shots/mv-1/final`: `edge`, `tip`, `default`, `ventricle`)
1. **Cords end as stubs on the leaflet** (`edge`): round pipes of even width with a blunt or pointed end lying on the surface; two short pieces lie there with no cord at all. In a real valve a cord fans out as it arrives: it flattens, splits into fine strands and webs, and its fibres run on into the leaflet as low ridges that fade over several millimetres. The two strut cords spread the widest.
2. **Cords are pipes**: even width, even curve, one speckled tone. Real ones thin and thicken, are slightly flattened and faintly streaked lengthwise, join in thin webs at the forks, are smooth and glistening, and differ a lot in thickness.
3. **Loose ends at the muscles** (`tip`): two cords end in the air beside the tip, or show a cut foot (left and middle of the picture). Every cord must grow out of a pale tendon cap that rises into it.
4. **Curtain pleats** under the front leaflet (`edge`, `default`): regular vertical folds. The rough zone should be irregular low bumps where cords arrive, the clear zone smooth and taut.
5. **Tips**: each muscle one tapered stump with a crown of teeth. Real ones are blunt, rounded heads (1 to 3 per muscle), grooved between, white only at the caps.
6. **Blue-white slivers** at grazing angles (`edge`, right): find the cause (normals, or light on the back faces) and remove it.

## How (a suggestion)
One seamless surface where things meet, not tubes pushed into a sheet: a signed distance field with smooth unions (`kit/sdf.js`) round each arrival and each cap, or an arrival drawn as a flattened tapering ribbon projected onto the leaflet, its height falling to nothing and its colour becoming the leaflet's. The leaflet's own rough zone can carry the ridges (a displacement along each arriving strand).

## Keep
All mv-1 tests (sizes, counts, lengths, no crossing, the same bytes twice). `leafletPoint(u, v, open)` stays a pure function of `open`: what is added at the arrivals must be able to follow it in mv-3.

## Numbers checked
Now 142,566 triangles, 770 KB, 8 draw calls, 2.2 s on the phone setting. Limits: 300,000 triangles, 1 MB, 4 s. Cord widths: marginal 0.57 ± 0.11, basal 0.78 ± 0.18, strut 1.27 ± 0.27 mm (`zuo-2016`): measure ours; the drawn ones look thicker than that.

## New tests
Every cord starts inside a muscle's cap and ends in the leaflet (no end more than 0.2 mm outside both; the present code must fail it, or say why not); no piece of cord unconnected to a muscle or, for basal cords, the wall; mean widths by kind within 1 SD.

## Files it may touch
`kit/heart/`, `levels/mitralValve/`, `levels/levels.json`, `src/knowledge/parts/mitralValve.json` (texts that change), `scripts/level-limits.json` (its line), `levels/packages.test.js` (its line), the plans in `plans/heart/`.

## Acceptance
The eight views of mv-1 again beside the old ones, plus three new close ones: a strut cord's arrival, the front commissure from below, a posterior scallop's underside with its basal cords. Look at each and fix what reads as modelled (one extra round of your own at most). Related tests, eslint, a second bake "up to date", the level's phone limits. An honest verdict, view by view.

## Rules
The brief rules. Do not bring `main` into the branch.

## Built (29 December 2026)
- **Cords** are swept flattened tubes (`kit/heart/mitralSweep.js`): they swell and thin, carry faint ribs and lengthwise streaks, turn slowly, and grow out of a low pale cap that is part of the muscle's own distance field. At the leaflet the foot flattens, widens and sinks under the face, taking the leaflet's colour.
- **Arrivals** (`mitralArrivals.js`): fine strands and a thin web lying on the ventricular face, their normals from the surface's own function. Basal cords run the other way (from the ring side toward the edge). None where a cord comes in at a commissure: the leaflet turns a tight corner there and strands stuck out of it. Not the signed distance field of "How": a field over the whole leaflet would not follow `open` cheaply.
- **Pleats**: the small unevenness of the free edge no longer bends the whole column of the leaflet (`smoothLength`); the bumps are low and gather where cords arrive.
- **Commissures**: the middle surface is rounded over about 3 mm of ring, where the two faces passed through each other.
- **Slivers**: the engine's bluish back light on pale surfaces at grazing angles. The level's materials keep the light's brightness but take the surface's own hue; a soft fill from beside the eye shows the undersides' relief. Only this level changed.
- **Muscles**: two blunt rounded heads each with one low swelling, smooth at the tips, no knobs.
- **Numbers**: 218,202 triangles, 982 KB, 9 draw calls; marginal (with commissural) 0.55, basal 0.82, strut 1.13 mm. The limits in `level-limits.json` and `packages.test.js` moved to 225,000 triangles and 1,000 KB.
- **New tests** (`levels/mitralValve/cordChecks.js`): mv-1's cords fail them (1 starts in nothing, 8 hang on no muscle or wall).
- **Still not right**: within about 10 mm the strut cords' fans read as flat overlapping ribbons, not as one tendon splaying; the feet of the basal cords look a little like claws; the commissure from below is a rolled, lumpy column.
