# Step 6-0c: the brain at its real length and height

Part of `../PLAN-whole-body.md`, tracker item `p6-0c`. The owner's decision (13 December 2026, `docs/DECISIONS.md`): fix the brain level's proportions before the body level, whose brain box is measured from this generator. One subagent turn, about an hour. **A visible change** to the brain level (and where the hippocampus hangs in it). Step 6-0 did the same for the width; read `6-0-brain-width.md` for how.

## The problem
`kit/brain.js` builds the left hemisphere from `C0 = [0, 0.1, 0]`, `A = 6.0`, `B = 3.45`, `Cz = 5.7` (1 unit = 1.25 cm, `HEMI_CM_PER_UNIT`). The width was fixed in 6-0 (cortex reaches 7.03 cm from the midline). Length and height were left. Lancaster et al. 2007 (`lancaster-2007`), Table I, "cerebral dimensions": front-back 172 mm (Talairach 1988 atlas) to 180 mm (ICBM-152 average), top-bottom 118 to 132 mm. Measured now (see Numbers checked):

| | built | source | short by |
|---|---|---|---|
| cerebrum front-back (frontal pole to occipital pole, cortex only) | 14.55 cm | 17.2 to 18.0 | 15 to 19 % |
| cerebrum top-bottom (vertex to the lowest point of the temporal lobe, cortex only) | 9.65 cm | 11.8 to 13.2 | 18 to 27 % |

The tracker item's figures (9-13 % and 4-15 %) counted the cerebellum in the length and the brainstem in the height; the table is of the cerebrum, so measure the cortex only. Also: the cerebellum's back (x 6.61) sticks out about 1 cm behind the occipital pole (x 5.77); in life the occipital lobe overhangs the cerebellum.

## Change
1. **Two scale factors, like `K` in 6-0:** `SX` (front-back) and `SY` (top-bottom), set so the built cortex is **17.4 to 17.8 cm long** and **12.0 to 12.6 cm high** (inside the source's range, nearer the Talairach end; roughly SX ≈ 1.21, SY ≈ 1.27; tune by measuring the built mesh, the folds and the temporal bulge change the extent a little). Width stays 6.8 to 7.2 cm from the midline (`brain.width.test.js` must still pass).
2. **Keep the folds' proportions:** the gyri and sulci, the explicit sulci (`LATERAL`, `CENTRAL`, `OCCIP`), the lobe borders (`lobeAt`, the border functions used by `clipLobes`), the temporal bulge and the groove tubes all scale with the hemisphere, so the picture is the same brain made bigger, not a new pattern. Your choice how: either sample the noise and the polylines at `x / SX`, `y / SY` (as 6-0 did with `zn = z / K`), or build in the old frame and scale the finished x and y (normals by the inverse transpose). Whichever: `lobeAt`, `insideSmooth` and every exported position must agree with the built mesh (the lobe-border tests in `kit/brain.test.js` must still pass unchanged in meaning).
3. **What hangs on the hemisphere moves with it:** `HIP_CTRL` (x, y), `CEREBELLUM_AT`, the cerebellum's own x and y size, the brainstem points, `ENTORHINAL_AT` and `ENTORHINAL_SCALE` (x, y). Keep the cerebellum touching the underside of the temporal and occipital lobes and the brainstem joined to it. **Realism:** after scaling, the cerebellum's back must sit no further back than the occipital pole (side view, as in life); move `CEREBELLUM_AT` forward (smaller x) if it still sticks out, and say by how much.
4. **The hippocampus anchor:** `levels/hippocampus/bake.js` `anchorFor('brain', 'hippocampus', [1.3, -1.9, 2.13])`: scale its x and y the same way, so the gold marker and the zoom land on the brain's hippocampus (`brain.width.test.js` checks the anchor against `HIP_CTRL`; it must still pass). Rebake through the lock; only the hippocampus package should change.
5. **Camera and limits** in `places/brain.js`: `nav.bounds`, `fitWidth` and, only if the whole brain no longer fits the default view, `VIEWS.brain` in `places/layout.js`. Update the bounds comment's extent to the new numbers. The default view still shows the whole brain with a margin.
6. **Comments and text:** rewrite the comment at the top of `kit/brain.js` (it says length and height are left short) with the new built figures and the source. The level's `text`/`what` must not contradict them.
7. **Snapshot and pins:** regenerate `places/__snapshots__/brain.json` once (the change is on purpose; say so in the commit), and `pins/brain.json` with `npm run labels:pins`; `pins/hippocampus.json` only if it changes.
8. **Test:** add to `places/brain.width.test.js` (rename the describe to "proportions" if you like): cortex front-back and top-bottom × 1.25 cm inside the source's range (17.2 to 18.0, 11.8 to 13.2), and the cerebellum's max x ≤ the cortex's max x.

Do **not** touch `kit/body.js` (its `brainLength`/`brainHeight` belong to step 6c1, which measures the box from this generator).

## Files it may touch
`kit/brain.js`, `kit/brain.test.js` (only numbers that encode the old size; say which), `places/brain.js`, `places/layout.js` (`VIEWS.brain` only, if needed), `places/brain.width.test.js`, `places/__snapshots__/brain.json` (regenerated), `levels/hippocampus/bake.js` (the anchor only), `levels/levels.json` (rebake), `pins/brain.json`, `pins/hippocampus.json` (regenerated). Nothing else; ask in the report if you need more.

## Acceptance
- `npm run heavy -- npx vitest related --run src/lib/explorer/kit/brain.js src/lib/explorer/places/brain.js src/lib/explorer/levels/hippocampus/bake.js` green (includes the snapshot, width, kit and places tests).
- Bake: `npm run heavy -- npm run bake:levels`: only `hippocampus` rebaked; report its size.
- **Browser** (port 5235, through the lock): `brain` step shots at 1100x820 **before** (on your branch before any code change) and **after**, default view and side view; look at both and say what changed (does it read as a real brain's outline: a longer, taller oval, frontal pole blunt, occipital pole over the cerebellum, temporal lobe below the lateral sulcus?). Zoom frames brain → hippocampus (`shoot-anchor-zoom`): the zoom must land on the hippocampus. Triangle count of the brain at high and low (should not change, the scaling adds none).
- Label checker on `brain` and `hippocampus` at 1440x900 and 1100x820: no new problems beyond `frontend/scripts/label-known.json`.
- Bounds check: `check-explorer-bounds.mjs --only=brain`.
- Shots to `.claude/worktrees/checks/shots/brain-proportions/` (relative to the repo root).
- Dropped: full vitest, build, other places (only the brain and the hippocampus anchor read this geometry; `neurons` hangs on the hippocampus package's own points, which do not move). The coordinator runs `check:explorer --only=brain` after the merge.

## Numbers checked (13 December 2026, measured on `main` 4923ac4 with a short vite-node run of `brainGeometry({ detail: 'high' })`)
- Cortex extent (units): x −5.87 to 5.77, y −4.25 to 3.47, z 0 to 5.62 → 14.55 × 9.65 × 7.03 cm.
- Cerebellum (at `CEREBELLUM_AT = [4.35, −2.75, 0]`): x 2.08 to 6.61, y −3.90 to −1.66. Brainstem: y −5.57 to −1.60. Hippocampus tube: x −1.84 to 3.59, y −2.32 to 1.86, z 0.88 to 2.65.
- Whole built extent with cerebellum and brainstem: 15.6 × 11.3 cm (the old comment's figures).
- `nav.bounds` now `min [−7.0, −6.5, 0]`, `max [8.0, 4.5, 31]`; `fitWidth: 15`. At SX 1.21 the cortex reaches x about ±7.1, past the bounds' −7.0: the bounds must grow.
- The source's full text could not be reached from the cloud machine (PubMed Central refused by the network policy); the table's figures are as recorded in `sources.json` on 11 December (read in the open-access full text then). Its title "cerebral dimensions" is why the cortex is measured without the cerebellum and brainstem.

## Rules
The brief rules (the explorer-step agent type has them). Worktree `.claude/worktrees/cd-brain-proportions`, port 5235 only; heavy jobs through the lock; one background wait command; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after each working part. Stop your server and any Chrome you started at the end. Don't merge, push or deploy.
