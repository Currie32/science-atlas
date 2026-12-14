# Step brain-realism: a brain the colour of a real brain

The owner (14 Dec 2026): the brain should be more realistic. One subagent turn, about an hour. **Visible** at `#brain` and `#body`.

## What is wrong now
- The four lobes are bright diagram colours (`kit/brain.js` line 80 `LOBE_COLOR`: frontal coral `0xeab3a0`, parietal yellow `0xe6cb96`, temporal blue `0x6fa9d0`, occipital green `0xb9cfa2`); the cerebellum is lilac `0xcfa9c0` (`places/brain.js` line 47, `levels/body/runtime.js` line 16). A real brain's cortex is one colour all over (fresh: a pinkish grey-beige with red surface vessels; fixed: a grey-tan), the folds carrying the look.
- At the body level the brainstem is drawn twice: `levels/body/runtime.js` mirrors every mesh of the left half in z, and the stem's centre line is at z 0.55 to 0.4 units (`kit/brain.js` line 274), so two stems sit about 1.4 cm apart. There is one brainstem, on the midline.

## What to build
1. **One cortex colour** for all four lobes, a fresh-brain pinkish grey-beige, the same in `#brain` and `#body` (one constant in `kit/brain.js`, used by both). Keep the fold shading (`colorShade`, darker in the sulci) and make it carry the look: the sulci may be a little darker and a touch more grey-brown than now, the gyri crowns lighter. A very faint, low-frequency mottle (from the existing `noise`) is welcome if it reads as tissue, not as a pattern. No red vessel network in this step.
2. **Cerebellum** in the same family (a little darker and greyer than the cortex, as in photos); **brainstem** a slightly paler, creamier beige (white matter shows on its surface).
3. The **temporal lobe stays translucent** and the hippocampus keeps its red-orange glow: it is the zoom target (the gold marker's place). The lateral and central sulcus lines stay, as dark grooves, not coloured lines: check they read as grooves at the default view.
4. **Telling the lobes apart without colour**: the hover and selected highlight the engine already draws (`engine.js` line ~292, `SELECT`) must still show the whole lobe; check it in a shot with a lobe selected. Update the brain's `legend` (`places/brain.js` line ~83) so it no longer lists lobe colours (the hippocampus entry stays; say "lobes: same colour, click one to see it" or drop the lobe rows), its `what` text ("Each coloured region is a lobe") and the body package's legend if it has one (`levels/body/bake.js`). Plain words.
5. **One brainstem at the body level**: draw the stem once, on the midline (z = 0 in the brain's frame), at both levels: move its centre line to z 0 in `kit/brain.js` and do not mirror it in `levels/body/runtime.js`. In `#brain` the stem then shows half of itself in front of the medial cut, which is right for a hemisphere cut on the midline; check the brain's default view. Keep the cord's top meeting the stem (`levels/body/body.test.js` line ~185 tests the stem ends against the cord: update that test to one stem on the midline).
6. Re-bake the body package (`npm run heavy -- npm run bake:levels`); update the brain snapshot (`places/__snapshots__/brain.json`) only for the colour and stem changes, and say what changed in it.

## Files it may touch
`src/lib/explorer/kit/brain.js`, `kit/brain.test.js`, `src/lib/explorer/places/brain.js`, `places/__snapshots__/brain.json`, `src/lib/explorer/levels/body/runtime.js`, `levels/body/bake.js` (legend or text only), `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `src/knowledge/parts-index.json` and `public/data/*` (regenerated only). Not the skin (`levels/body/skin.js`, `kit/body.js`), not the hippocampus level. If anything else must change, stop and say why.

## Acceptance
- Shots before (your worktree, before any change) and after at 1100x820: `#brain` default view, `#brain` with the frontal lobe selected, `#brain` close on the lateral sulcus, `#body` default view, `#body` close on the head from the side and from below (the brainstem: one, on the midline). Look at them against your memory of photos of a whole fresh human brain from the side; absolute paths in the report.
- `npm run heavy -- npx vitest related --run` on the changed files (brain and body tests pass; the stem test says one stem on the midline); eslint clean.
- Label checker on `brain` and `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL): 0 problems.
- Dropped: build (no bundle change beyond colours), other places, the hippocampus level (it does not use these colours: `grep` showed `LOBE_COLOR` and the lobe hexes only in `kit/brain.js`, `places/brain.js`, its snapshot, `levels/body/*` and `levels.json`).

## Realism (in the report)
Against photos of a fresh human brain seen from the side: does it read as a real brain (colour, the folds carrying the look, the cerebellum darker), not a diagram? Name what still looks wrong (e.g. the folds' pattern, no vessels, the smooth low-detail folds at the body level).

## Numbers checked (14 December 2026)
- `kit/brain.js` 289 lines: `LOBE_COLOR` line 80; lobe colours applied in `clipLobes` line ~192 (`base * colorShade`); `colorShade = 1 - min(1, depth * 1.7) * 0.34` line ~233; brainstem `stemPts` line 274, centre line z 0.55 → 0.4 units, radius about 0.5 units; `SX`, `SY` stretch.
- `places/brain.js`: cerebellum `0xcfa9c0` line 47, brainstem `0xd9c3a6` line 51, hippocampus `0xd9482a` emissive `0x7a2208`, legend line ~83, temporal opacity 0.36.
- `levels/body/runtime.js`: `COL` line 16 (same hexes), the mirror loop copies every child of `half` (lines ~63-70).
- 1 brain unit = 1.25 cm; two stems now about 1.4 cm apart at the body level.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start.
