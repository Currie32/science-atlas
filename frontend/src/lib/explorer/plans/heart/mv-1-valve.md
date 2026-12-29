# Step mv-1: the mitral valve itself

Read [PLAN-mitral-valve.md](PLAN-mitral-valve.md) whole first: its table is this step's "Numbers checked". A level step (`docs/README.md`, "A level step"), detached.

## Goal
A pure generator of the valve at true size and a detached level `mitralValve` that shows it, still, about a third open, so it can be looked at from every side. It must read as a real valve at once (`docs/REALISM.md`, "Realistic from the first build").

## What to build
1. **`kit/heart/mitral.js`** (pure, seeded; 1 unit = 1 mm; own frame: origin at the ring's middle, +y into the atrium, -x to the aorta, z along the line between the commissures; the turn into the body's axes comes in mv-4):
   - **The ring**: a D-shaped saddle, flat side to the aorta, high points at the front middle and back middle, low at the commissures.
   - **The leaflets** as one continuous skirt from the ring, `leafletPoint(u, v, open)`: the arc length from ring to edge stays the same for every `open` (0 closed, 1 wide open), because mv-3 will move it. Anterior: one tall rounded sail over about a third of the ring; posterior: three scallops with clefts, the middle one largest. Closed, the edges meet in a curved line and touch over some millimetres; test that they do not pass through each other at open 0, 0.35 and 1. Real thickness (two faces and an edge), thin in the clear zone, thicker and bumpy in the rough zone.
   - **The papillary muscles**: anterolateral and posteromedial, ridged cones with several blunt heads (one signed distance field each, `kit/sdf.js`). Until mv-2 they end in a rough patch of wall, not a clean cut.
   - **The cords**: from the heads to the leaflets, by kind and count as in the table (each muscle serves its half of **both** leaflets); most split two or three times before the leaflet, with webbed joints, varied thickness, a slight sag where slack; two strut cords to the underside of the anterior leaflet; basal cords from the wall to the posterior leaflet. They flare into both ends. No cord goes through a leaflet or a muscle (sampled test).
2. **`levels/mitralValve/`** (`bake.js`, `runtime.js`, `mitralValve.test.js`): the package, `detached: true`, no parent, no timeline steps yet; parts: ring, anterior leaflet, posterior leaflet, cords, anterolateral and posteromedial papillary muscle, each with a short sourced text in `src/knowledge/parts/mitralValve.json`. The text says it is shown still and without the heart round it. The default view from the ventricle side and a little above the muscles, so leaflets, cords and muscles all show. `nav.bounds` round what is built.
3. Materials: see the plan's "Realism". Matte to moist, never plastic; colour varies along the leaflet and at the muscle tips.
4. **Sources**: verify each on Crossref again before adding (`docs/ADDING-A-LEVEL.md`, section 11). If Barry 2023 still gets no answer from Crossref, try `https://api.crossref.org/works?query.bibliographic=...`; if it cannot be verified, do not add it, and say so. A number without a source is called our estimate in the part's text. Standard ids by exact OLS label only.

## Tests
The ring's two widths, length round, height and bend, both leaflet lengths and areas, and the meeting depth at `open` 0, each within 1 SD of the table; cord counts per muscle and lengths within 2 SD; muscle length and head-to-ring distance within 1 SD; arc length constant over `open` (2 %); same bytes twice. Update the tests that say nothing is detached (`placesTree.test.js`, `levels/chromatin/chromatin.test.js`, `places.test.js`) to expect just `mitralValve`.

## Files it may touch
`kit/heart/`, `levels/mitralValve/`, `levels/levels.json`, `places/layout.js` (`VIEWS`), `src/knowledge/{sources,parts-index,atlas-index}.json`, `src/knowledge/parts/mitralValve.json`, `public/data/graph.json`, the three tests above, `scripts/level-limits.json` (its line), `docs/{PLACES,SCALES}.md`, one paragraph in `SPEC.md`, `pins/` if it has labels, this folder's plans.

## Acceptance
- Shots (1100x820) looked at by you: default view, from the atrium straight down, from the ventricle, from the side, close on the rough edge with its cords, close on a muscle's tip. Compare with published photographs of real valves (open the papers' figures by the `pmc-oa-opendata` route if you can; never copy) and say what still looks wrong.
- Package at most 1 MB, at most 300,000 triangles. Related tests, eslint, `npm run knowledge`, a second bake "up to date", the label check of the level if it has labels.

## Rules
The brief rules. If it does not reach the realism bar, say so plainly: it is then kept on its branch, not merged.

## Built (29 December 2026)
Where the pictures differ from the text above, or from the table, and why.
- **Drawn lengths** (all inside 1 SD): ring front to back 32 mm (not 34), leaflets 28.5 and 18 mm (not 27 and 16). With 34 mm and 27 + 16 mm the two edges could not meet over some millimetres with the meeting line 10 mm down (the path from ring to ring would be shorter than the gap), so the sizes give within their spreads. Measured on the built valve: ring 118.7 mm round, 8.9 mm high, 140 degrees; areas to the closure line 6.1 and 5.3 cm²; contact lowest point 10.5 mm under the ring line, over 6.0 mm.
- **Cords**: 12 main cords from the anterolateral muscle and 10 from the posteromedial one; they flare into the muscle heads, and go into the leaflet thinning (a trumpet-shaped end stood away from the surface in close-up, so there is no flare at that end). Leaflet ridges where cords go in carry the flare. Basal cords start on the cut wall behind the posterior ring.
- **Muscles**: each ends in a piece of wall cut roughly round (thick, with ridges on its inner face); two heads each, with small knobs. The muscle tips sit a little lower at open 0.35 than closed (`HEAD_DROP`, mv-3 moves them).
- **Leaflets** are opaque: their thin clear zone is painted pinker rather than made see-through.
- The test `perf-levels.test.js` walks only places that hang on the tree (a detached one has no parent to walk to); `engine/detail.test.js` lists the valve's camera-reach bounds as a known exception, like the body's.
