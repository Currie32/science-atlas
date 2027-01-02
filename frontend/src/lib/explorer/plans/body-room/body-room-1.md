# Step body-room-1: a system of the body as its own package

Part of [PLAN-v1.md](../PLAN-v1.md), block 2 ("Room in the body"). Owner, 1 January 2027: each system (skeleton, organs, vessels, lymph, muscles) is its own file, loaded and drawn when you look at it, and a phone gets its own detail budget. This step makes the packages, the loading and the bar. [body-room-2](body-room-2.md) makes the lighter forms of what is there now, and the limits.

Model: sonnet, because it is engine, loader and shader code (rules out Haiku).

## Goal
A later step adds the skeleton by writing one folder (`levels/body/systems/skeleton/`: a generator, a table, a part file) and nothing else. A visitor then sees a "Show" bar on the body, taps "Skeleton", and it loads and fades in; taps again, it fades out. With no system there, the site looks and behaves exactly as today.

## Numbers checked (2 January 2027)
- The body draws 161k triangles and 31 calls at its default view: the skin 41,000 twice (a depth pass before it), a brain half 24,600 twice and the brainstem 2,100, an eye 6,800 twice, the cord 3,900. Package 351 KB; opens in 3.2 s at the phone setting (limit 4.0).
- The 162k limit is today's count plus 3 %, not what a phone can do: `mitralValve` draws 315k and passes. **Budget, decided here:** the opening view keeps its limit; one system adds at most 120k triangles and 30 draw calls at the default view; everything on at once stays under 400k and 150 calls.
- At the default view on a phone (412x915 at ratio 2, camera 3.25 m away) a pixel is 0.11 cm.
- The skeleton will have about 200 parts, the muscles several hundred. One mesh and one material a part is too many draw calls, and today's tint, fade and pick work per mesh. So many parts share one mesh (2 below).

## What to build
1. **Packages.** `levels/<place>/systems/<name>/bake.js` (`generate()` as a level's, without a place descriptor; it returns `label`, `order`, meshes, arrays, parts, extra) and `runtime.js` (`build(ctx, pkg, base)` returns `{ root, parts, view?, dispose? }` in the place's own units). The package id is `<place>-<name>` (not `<place>.<name>`: `writeLevel` removes folders that start with `<id>.`). `levels.json` gets a second key `systems`; `bake:levels`, its input hashes, the index, and `new-step.sh`'s links treat them like levels. Their part nodes are in `src/knowledge/parts/<place>-<name>.json`; the knowledge checks and the part index must accept such a file (ids unique within the place).
2. **Many parts in one mesh** (`kit/partMesh.js`, pure part and three.js part). A region (skull, ribcage, left hand ...) is one mesh whose triangles are sorted by part; the package carries each part's range. It gives: the part under a hit (from the face index), the tint of a hovered, selected or highlighted part (a uniform or a small texture read by part number, no new draw call), the fade of the parts a step does not keep, and hiding a part. The engine's `partOf`, `pickables`, `applyTints`, `labels.js` (`keptMaterials`, `onPart`) and the camera's probe must work with it through **one** small interface (for example `partAt(hit)`), and as today for ordinary meshes.
3. **Forms by distance.** Each region has up to three forms: full, and simplified ones with their measured largest error (meshoptimizer's simplifier at bake time, normals kept, open borders locked; the skin's bake already uses it, look there first). The form is chosen each frame by the pixel rule of `kit/lod.js` from the camera's distance to the region's box, with its hysteresis. The allowed error is 1 pixel; on a phone 1 CSS pixel (`errorPx` = the pixel ratio; one function, `engine/detail.js`, decides what a phone is; a laptop's answer stays 1 whatever its ratio).
4. **Loading.** `loadSystem(id)` and `releaseSystem(id)` in `levels/loader.js`, sharing the worker, decoding and picking trees with `loadLevel`. Nothing is fetched before the visitor turns a system on (or the link names it). A failed load turns the switch off again and says so.
5. **Engine.** `engine/systems.js`: which systems are on for the place; on: load, build, compile its shaders, then fade in over about 0.4 s; off: fade out, take it out of the scene and dispose it. Its parts join the instance's parts (search, hover, select, labels) and leave with it. Leaving the place by more than a level frees all of it; coming back keeps what was on. `snapshot()` gives `systems: [{ id, label, on, loading }]`; `api.setSystem(id, on)`. The link `#body&show=skeleton,vessels` turns them on and follows the switches.
6. **The bar.** `components/explorer/SystemBar.jsx`: "Show", then one button a system in `order`, and "Skin" first (on at the start; off hides the skin and its depth pass, so a skeleton can be seen plain). Same place and style as the Look bar, wraps on a phone. Not there at all when the place has no systems.

## How to prove it without a skeleton
A fixture system with two regions of about 20 parts each, for tests and your own browser look only. Nothing of it may reach `levels.json`, `public/`, the knowledge graph or the production bundle on your branch's last commit. Do not show a fixture on the site.

## Order of work
1, 4 and tests; 2 and tests; 3 and tests; 5; 6; then look in the browser at 1440x900 and at the phone size: on, off, hover, select, zoom from the whole body to one part and back, down to the brain and back with a system on. If the context reminder comes before 5 is done, stop after the part in hand and write "Next round".

## Files it may touch
`levels/bake.js`, `levels/loader.js`, `levels/index.js`, `scripts/bake-levels.mjs`, `engine.js`, `engine/*.js`, `labels.js`, `kit/partMesh.js`, `kit/raycast.js`, `levels/body/runtime.js` (only to hide the skin), `components/explorer/SystemBar.jsx`, `pages/BodyExplorer.jsx`, the knowledge scripts as far as 1 needs, `scripts/new-step.sh` if 1 needs it, tests beside each, `SPEC.md` "Level packages" (a paragraph "Systems of a place"), this plan. Not `tracker.json`, `docs/LOOSE-ENDS.md`, `levels/body/bake.js`, or anything of `scripts/guide*` (a sibling step).

## Acceptance
- With no system in the repo: no bar, the body's package hash unchanged, triangles and calls unchanged, no new request on the network, `places.test.js` and the body's tests pass unchanged.
- Tests: bake and load of a system package in Node; a stale or missing package fails with a clear message; `partAt`, tint, fade and hide on a part mesh; the form picked at given distances on a phone and a laptop; on, off, on again leaves no geometry, material or texture behind (`renderer.info` in the browser run); a switch flicked off while loading ends off.
- The fixture in the browser at the phone setting: turned on, no block over 0.5 s; draw calls at most 2 a region.
- Bundle: the `BodyExplorer` chunk grows by at most 4 kB gzip (515.34 now).
- `npm run -s test:quiet -- related <files>`, eslint, `npm run knowledge`, the build. Label checker for `body` at 1100x820. Dropped: shots of other places (their picture code is untouched; if you change `labels.js` or `applyTints`, one control shot each of `synapse` and `mitochondrion`).

## Rules
The agent type has them. Push `cd-body-room-1` after every working part.

## Next round (written 2 January 2027; the first worker stopped at the context limit)

**Done:** step 1 (packages) and step 4 (loading), with tests. `levels/bake.js` (`systemKeys`, `bakeSystem`, `systemEntry`, `bakeAll` writes `levels.json` `systems`), `levels/loader.js` (`systemsOf`, `loadSystem`, `releaseSystem`, `loadedSystem`, `registerSystem`/`unregisterSystem` for tests and a dev fixture), `levels/node.js`, `knowledge/check.js` and `buildPartsIndex.js` (system part files), `levels/systems.test.js`, SPEC paragraph. With no system: all 18 package hashes unchanged, related tests 803 passed, `BodyExplorer` chunk 515.45 kB gzip (515.34 before; limit +4). `scripts/new-step.sh` and `bake-levels.mjs` needed no change.

**To do:** 2 (`kit/partMesh.js`), 3 (forms), 5 (`engine/systems.js`), 6 (`SystemBar.jsx`), the browser run, the label checker for `body`, eslint and build again.

Design worked out but not written (a suggestion; check it as you go):
- One mesh a region, triangles sorted by part, no vertices shared between parts; ranges in the mesh's `userData` (it reaches the manifest; `pkg.geometry` does not pass it on, read `pkg.manifest.meshes`). The runtime makes a per-vertex `aPart` from the ranges (`encodePackage` only carries position, normal, colour, uv). A small float `DataTexture` by part number gives tint (final emissive, the rule in `engine.js` `applyTints`), fade and hidden; hidden vertices are collapsed in the vertex shader. A second "ghost" mesh on the same geometry (transparent, no depth write, `raycast` off) draws only the faded parts and is invisible when none is: 1 call a region, 2 at most.
- The small interface: `mesh.userData.partMesh` with `partAt(faceIndex)`, `drawn(faceIndex)`, the part's box, sphere and vertex range. Touch points: `engine.js` `pickAt` (line 198) and `applyTints`; `labels.js` `onPart` (it takes the hit, not the object), `partMats` (skip part meshes), `keptMaterials` (split out the kept part ids) and `snapFade`, `partBox`, `anchorCandidates` (sphere and vertices of the part, not of the region), `firstHit`; `engine/freecam.js` `visibleHit` (skip hidden and faded parts); `engine/camera.js` `frameAt` (`partOf.get`); `engine/overlay.js` line 224 and `labelRig.js` line 96 (own copies of `onPart`). Check that `faceIndex` stays the geometry's triangle number with the indirect BVH.
- Forms: each a mesh of its own in the package (compacted vertices), simplified part by part with `LockBorder` and normal weights (`levels/body/skin.js` `simplifyTier`), the error measured as the largest distance to the full form (pass `MeshoptSimplifier` in, so the page does not import it). The runtime swaps `mesh.geometry`; `kit/dispose.js` only frees the current one, so the system's `dispose` frees all forms and the system leaves the scene before `disposeObject`. Distance from the camera to the region's box into `kit/lod.js` `lodFor` with `switchDistance(error, errorPx, fov, viewPx)`; call it from `engine.js` `drawScene`.
- `isPhone` in `engine/detail.js`: `perf-lib.mjs` emulates a phone with width 412, ratio 2, `mobile` and touch (`scripts/check-phone.mjs` too), so a coarse pointer plus a short screen side under about 500 px matches both.
- A `runtime.js` could be optional, with a default part-mesh build in `kit/partMesh.js` (materials from `userData`), so a skeleton needs only its generator, table and part file. The loader now requires one: change `loadSystem` if you do this.
- Skin switch: `levels/body/runtime.js` gives the built place a `setSkin(on)` (hides `skin` and `skin:depth`); the link can carry it as `hide=skin` beside `show=`.
- Fades: compile both the transparent and the opaque shader before fading a system in.
- The fixture: `bakeSystem(..., { generate, graph })` and `registerSystem(id, systemEntry(r), runtime)` with `setLevelSource` work in Node (`systems.test.js`); for the browser a dev-only fixture folder is simplest, removed before the last commit.

### Decided (coordinator, 2 January 2027)
The design above is accepted as written: part meshes with a small data texture, the ghost mesh for faded parts, forms swapped as geometries, `isPhone` from a coarse pointer and a short side under 500 px, the skin switch `setSkin`, and **the default runtime** (`runtime.js` is optional; `kit/partMesh.js` builds the meshes, with materials from `userData`). The rest is two rounds, each a fresh worker:

- **Round B: 2 and 3 only.** `kit/partMesh.js` (bake half in its own file, so the page never imports the simplifier), the small interface and its touch points in `engine.js`, `labels.js`, `engine/freecam.js`, `engine/camera.js`, `engine/overlay.js`, `labelRig.js`, `isPhone` and the allowed error in `engine/detail.js`, the optional runtime in `loadSystem`. Proved by unit tests on a fixture and the existing tests; no browser, no bar, no `engine/systems.js`. Two places that must not go wrong: an ordinary mesh takes the same path as today (the sets of `places.test.js` and the label tests pass unchanged), and a hidden or faded part is not hit by a click, a label's ray or the camera's probe.
- **Round C: 5 and 6**, the skin switch, the link, the dev fixture, the browser run, the label checker, build.

To stay within the context: read only the plan, `SPEC.md` "Systems of a place", and in the code the functions named above (by `grep -n` and a line range), never a whole file over 300 lines.

### Round B done (2 January 2027)
Steps 2 and 3 and the optional runtime. Related tests 741 passed (45 files), eslint clean, build: `BodyExplorer` chunk 515.84 kB gzip (limit 519.34; `kit/partMesh.js` has no chunk yet, because nothing on the page calls `loadSystem`), `levels.json` unchanged. The shader patch is proved only by a string test: no browser has compiled it.

For round C:
- A system's generator: `await partRegions([{ name, material, parts }])` (`kit/partMeshBake.js`), plus `label` and `order`. `bakeSystem` awaits `generate()`. No `runtime.js` is needed. A dev fixture is the one in `kit/partMesh.test.js` (two regions of 20 balls).
- A built system is `{ root, parts, view, dispose }`. `engine/systems.js` puts `root` in the instance's scene, puts the built object in `scene.userData.systems` (a list; `drawScene` calls each `view`), and for each part does `inst.parts.set` and `addPickables(part, part.id, inst.partOf, inst.pickables)` (`kit/partHit.js`). Off: take those out again (a part mesh is one entry in `pickables`, shared by its parts), then `dispose()`.
- Fading a system in: `mesh.userData.partMesh.setAlpha(a)` for each mesh that has one (it covers the ghost). To compile both shaders first: compile at `setAlpha(0.5)` and again at 1 (the ghost is invisible until a part is faded, so check that it is compiled too).
- To look at in the browser: the translucent skin is in front and is pickable, so a click on a bone through it picks "skin"; a faded part of a part mesh is not clickable (as decided), while a faded ordinary mesh still is.
- Bake time: the error measure takes about 0.1 to 0.3 s for a part of 3,000 triangles.

### Decided for round C (coordinator, 2 January 2027)
- **Clicks through the skin.** While a system is on, a click or hover that meets the skin takes the nearest part behind it, if there is one; the skin only where nothing is behind. With no system on, picking stays as it is today.
- **A faded part of a part mesh is clicked as a faded ordinary mesh is** (it can be today). Hidden parts are never hit. Labels' rays and the camera's probe: as for an ordinary faded mesh.
- **First thing in round C:** the fixture in a real browser, because no browser has compiled the shaders yet. Then the engine part, the bar, the link, then the acceptance list.
- Phone size: the bar must not cover the scale bar, the Up arrow or "All places" (`check-phone.mjs` with the fixture on).
- Keep the fixture's look pictures in the checks folder, name them in the report: the bar at both sizes, a region from afar and near (just before and just after a form switch), one part hovered, one selected, the skin off.

### Round C done (2 January 2027)
Steps 5 and 6: `engine/systems.js`, `components/explorer/SystemBar.jsx`, the skin switch (`built.skin`), the link (`show=`, `hide=skin`), clicks through the skin, `hitShown` for clicks on faded parts. Checked in the browser with a temporary fixture (five systems; removed, not in the repo): the shaders compile; on and off twice gives back the same geometries and textures; off while loading ends off; a failed load says so; brain and back, and two levels and back, keep what was on; the forms switch at about 127 to 130 cm on a 1440x900 laptop with no visible change; longest task when switching on 446 ms at 412x915 ratio 2 (software); 1 draw call a region, 2 with faded parts; `check-phone.mjs` passes with the five on. `BodyExplorer` chunk 518.44 kB gzip (limit 519.34). Pictures: `.claude/worktrees/checks/body-room-1/`.

**Known faults (not fixed):**
1. With a place that has systems the bar lies over part of the body in the default view: on a phone (two rows with five systems) over the neck and shoulders, at 701 to 1250 px wide (under "All places") over the face. It covers no control. A later step could move the default view down or make the bar smaller.
2. A system with a `runtime.js` of its own fades only if its built object has `setAlpha(a)` (the default runtime has).
3. `check-phone.mjs` has no option for a link's `show=`; it was run with a temporary one.
4. The bar's look with real labels and counts is to be looked at again with the first real system.
