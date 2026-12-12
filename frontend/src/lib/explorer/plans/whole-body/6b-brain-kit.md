# Step 6b: the brain generator moves into the kit

Part of `../PLAN-whole-body.md`. Needs 6-0 (merged: the brain at its real width). One subagent turn, under an hour. **No visible change**: a move, like k2 to k4.

## Why
Step 6c draws the brain inside the body from the same generator as the brain level (the consistency rule: zooming shows the same object). So the brain's geometry must come from a pure kit module that both the brain place and the body level can call, with a detail setting.

## First: lock today's result (its own commit, before any move)
`places/brain.snapshot.test.js`, in the style of `places/neuronCell.snapshot.test.js`: build the brain place and record, for each mesh in order, its name, vertex and triangle counts, a hash of its position attribute rounded to 1e-6, a hash of its index, a hash of any colour or custom attribute, and its material colour, opacity and `transparent` flag. Fixture in `places/__snapshots__/brain.json`, made **once from today's code**, run twice to show it is stable, committed alone ("6b: brain snapshot"). From then on it is frozen for the step.

## The move
1. **`kit/brain.js`** exports:
   - the shape constants (`C0`, `A`, `B`, `Cz`, `K`, `U_T`, the sulcus polylines, `HIP_CTRL`, `HEMI_CM_PER_UNIT`) and the pure helpers (`distToPoly`, `polyY`, `polyX`, `lobeAt`, `baseRadiusOf`, `insideSmooth`);
   - `brainGeometry({ detail })`: plain data (typed arrays per part: cortex per lobe, sulcus lines, cerebellum, brainstem, hippocampus, entorhinal), no materials. `detail: 'high'` gives exactly today's meshes (icosahedron subdivision 68 and today's tube and sphere segment counts); `detail: 'low'` uses a coarser subdivision (choose one that keeps the outline within 1 mm at the body's scale: say which and why) for 6c.
   - It may import `three` for geometry building (as `kit/` modules do) but creates no `Mesh` or material.
2. **`places/brain.js`** keeps: `register`, the texts, labels, legend, colours and materials, `VIEWS`, nav and bounds; its `build()` calls `brainGeometry({ detail: 'high' })` and wraps the parts in meshes in today's order with today's materials.
3. `places/brain.width.test.js` imports from wherever the constants now live (update its imports only).

## Files it may touch
New: `kit/brain.js`, `kit/brain.test.js`, `places/brain.snapshot.test.js`, `places/__snapshots__/brain.json`. Edit: `places/brain.js`, `places/brain.width.test.js` (imports only).

## Acceptance
- The snapshot passes twice on today's code, and unchanged after the move (`git diff <snapshot commit>..HEAD -- places/__snapshots__/brain.json` is empty).
- `kit/brain.test.js`: `brainGeometry` twice gives equal data; `low` has fewer triangles than `high` and its outline (sampled radii in 200 directions) is within 1 mm (0.08 units) of `high`'s smooth surface... measured against `insideSmooth`'s surface, not the folds; no module-level mutable state.
- `npm run heavy -- npx vitest related --run places/brain.js kit/brain.js`; eslint clean on the changed files.
- `pins/brain.json` unchanged (`git diff` empty). No browser run needed: a byte-equal snapshot means the picture cannot change.
- Dropped: browser shots, label checker, bake (the brain is not a baked package), build.

## Numbers checked (12 December 2026)
- `places/brain.js` is 241 lines after 6-0: constants at lines 17-26, helpers 28-82, `build()` from line 84 (cortex, sulci, cerebellum, brainstem, hippocampus, entorhinal), `register` near the end.
- Cortex: icosahedron subdivision 68, about 98 k triangles (6-0's report).
- At the body level (1 unit = 1 cm), 1 mm is 0.1 body units = 0.08 brain units (1 brain unit = 1.25 cm).

## Rules
The brief rules (the explorer-step agent type has them). Port 5239 is yours but you should not need a server. Heavy jobs through the lock (a full `check:explorer` may be running in the main checkout: wait for the lock, don't kill anything); no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Never regenerate the snapshot after its first commit. Don't merge, push or deploy.
