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
