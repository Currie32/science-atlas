# Step 6a: body proportions and outline (pure)

Part of `../PLAN-whole-body.md`. One subagent turn, about an hour. **No visible change**: pure code and data, no place, no package.

## Goal
1. **Sources.** Adult anthropometry from published, Crossref-verified sources, added to `src/knowledge/sources.json` (new keys only, today's `verified` date): stature, and the segment lengths and widths as fractions of stature (head height and breadth, neck, shoulder width, chest depth and width, waist, hip width, upper arm, forearm, hand, thigh, shank, foot), plus where the brain sits in the head (the skull's inner size, or the brain's centre relative to the head). Use a standard body-segment table (for example the one in Winter's *Biomechanics and Motor Control of Human Movement*, which reports Drillis and Contini's fractions) and an anthropometric survey for widths and depths. One adult, sex stated (choose one, say which, and say the other is a later option). Never invent a source or a number; where a figure has no source, say so in `body.json` with `noSource`.
2. **`src/knowledge/parts/body.json`**: the figures, each with its source key and the page or table.
3. **`kit/body.js`** (pure, no three.js objects):
   - `bodyFrame(params)`: the joint and landmark positions in body units (1 unit = 1 cm), in the brain's axes: **y up, the front toward −x, the body's left toward +z**, feet at y = 0, standing straight, arms a little away from the sides (about 15°, so the arms do not touch the trunk in the outline), the midline at z = 0.
   - `bodySd(x, y, z, frame)`: the outline's signed distance (negative inside): a smooth union (polynomial smooth-min) of shaped pieces, not plain capsules alone: an egg-shaped skull with a face, a neck, a ribcage-and-abdomen piece with a flatter back and the chest's depth, a pelvis, shoulders, and limbs whose radius varies along their length (bulges at the deltoid, the biceps, the thigh and the calf; narrow at the wrists, knees and ankles), hands and feet as flattened pieces. Symmetric in z.
   - `headFrame(frame)`: where the brain sits: the centre of the brain box and its size, from the sources, in body units, so step 6c can place the brain level there with `anchorFor`.
   - Everything deterministic; no random numbers needed (if you use any, a seeded stream from `rng.js`).
4. **No mesh, no place.** Step 6c meshes it with `kit/sdf.js` and builds the level.

## Files it may touch
New: `kit/body.js`, `kit/body.test.js`, `src/knowledge/parts/body.json`. Edit: `src/knowledge/sources.json` (new keys only). Nothing else (`places/brain.js` is being changed by another step at the same time: do not touch it).

## Acceptance
- `kit/body.test.js`:
  - the top of the head at the chosen stature ± 1 cm (scan `bodySd` along the y axis), the soles at y = 0 ± 0.5;
  - head height, shoulder width, hip width, chest depth and each limb segment's length within 5 % of the source figure;
  - symmetric: `bodySd(x, y, z) == bodySd(x, y, -z)`;
  - inside/outside spot checks: the centre of the chest, the middle of each thigh and the brain centre are inside; a point between the legs at knee height and a point between an arm and the trunk at waist height are outside;
  - the brain box from `headFrame` is inside the skull, with at least the sourced gap (about 0.5 to 1 cm for scalp, skull and meninges) to the outline everywhere on the box;
  - deterministic: two calls give equal results.
- `npx vitest run src/lib/explorer/kit/body.test.js`; `npx eslint` on the new files; the knowledge checker if `sources.json` or `parts/` have one (`npm run knowledge` only if it is quick and touches nothing else; otherwise say so).
- Report the figures used, their sources, and a short table of tested values against the sources.
- Dropped: browser, bake, build (nothing draws this yet).

## Numbers checked (11 December 2026)
- `src/knowledge/sources.json` has no anthropometry source today.
- `kit/sdf.js`: `sdfGeometry(sd, min, max, cell)` meshes a signed distance; a 175 × 60 × 40 cm box at 1 cm cells is about 420 k cells, fine for 6c's bake. Keep `bodySd` cheap (a few dozen pieces) so 6c's meshing stays under a few seconds.
- The brain level (being widened in step 6-0) will be about 16 to 17 cm long and about 13 to 14 cm wide for both hemispheres together: `headFrame`'s brain box should match those numbers.

## Rules
The brief rules (the explorer-step agent type has them). Port 5237 is yours but you should not need a server. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
