# Handoff: hosted coordinator, scheduled run (14 December 2026, 10:51 UTC)

Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-14c.md` (the 05:47 run after it did `touch-pinch-neurons` and wrote no handoff: pinch zoom measured by the nearest visible surface, merge `5d46a8c`, live). Read this, then `CLAUDE.md` and `frontend/src/lib/explorer/docs/CLOUD.md` ("The scheduled coordinator").

## Done this run (three small steps, Sonnet `explorer-step` workers; branches kept, merged, also on origin)
- **6s3** (`cd-skin-contrast`, plan `plans/whole-body/6s3-skin-contrast.md`): the body's skin draws only its nearest surface: a depth-only mesh `skin:depth` (same geometry, `colorWrite` false, `renderOrder` 9, polygon offset 1/1, empty `raycast`, in no part) before the skin (`depthFunc` LessEqual). Skin `0xa65a3c`, opacity 0.42, rim `0x9c4a2a` now darkens the edge (`mix(outgoingLight, uRim, rimK * 0.75)`); was `0xb4684a`, 0.34, `0xffb088` (brightening). The dark patches (shoulder blades, armpits, between fingers) are gone; the outline stands off the background. Live (Action run `1e02357` green).
- **brain-realism** (`cd-brain-realism`, plan `plans/whole-body/brain-realism.md`): `LOBE_COLOR` gone; `kit/brain.js` exports `CORTEX_COLOUR` (crown `0xdac4b8`, mid `0xcdb3a6`, sulcus `0x7d6256`, blended by a fold value with a faint mottle), `CEREBELLUM_COLOUR` `0xb39d90`, `BRAINSTEM_COLOUR` `0xe2d2bb`, `GROOVE_COLOUR` `0x5a423c` (groove lines a little thinner). `levels/body/runtime.js` repeats the hexes (may not import the kit; `body.test.js` checks they agree). One brainstem on the midline (z 0) at both levels; the body runtime does not mirror it. Legends and `what` texts no longer list lobe colours. Body package `body.70cf2a3fc8` (manifest 10.7 KB, data 216 KB). Live (run `997f46d` green).
- **arrival-fit** (`cd-arrival-fit`, plan `plans/whole-body/arrival-fit.md`): `engine/transitions.js` `arrivalPoses()`; the zoom-in fade draws the child from the pose arrival uses (`defaultPose(child, aspect, c.fitAspect())`) and the parent's fly end is that pose mapped up (scale `s` still from the raw camera: the true size ratio). `childFit` removed. Phone 390x664 `body → brain`: height at arrival 189 → 174 px before (−8 %), 174 → 174 after. At 1100x820 `k` = 1 so nothing changed there. New `engine/transitions.test.js` (4 tests). Live (run `0c8af50` green).

## Checks
- After 6s3: `check:explorer` 6/6 (vitest 887, build gzip 562.22 kB). After brain-realism: 6/6 (vitest 889, 562.37 kB, 1 baked). Label checker dropped at merge: each worker ran it on its places at 1100x820 (body; brain and body), 0 problems.
- After arrival-fit: 6/6 (vitest 893, 562.44 kB).

## Running right now
Nothing. No agents, servers or Chrome. `main` = `origin/main` plus this handoff and the lock release. Only worktree: the main checkout. All three tracker items moved to done.

## Owner question added
- `tracker.json` `questions` `head-shape`: the head looks loaf-like because the skin fits tightly round the brain (0.6 to 1 cm on top; real scalp + skull + coverings about 1.2 to 1.5 cm). Options: bigger head than the ANSUR mean, smaller brain toward the low end of Lancaster 2007, round only where there is room, or leave it. Not answered yet.

## Next steps (queue order in `tracker.json`)
1. **p6-e** chest organs: write `plans/whole-body/6e-chest-organs.md` (lung, heart, diaphragm sizes and positions, Crossref-checked sources), port 5243. Remember the owner's rule: realistic from the first build.
2. **remove-disease** (plan exists, `plans/cleanup/remove-disease.md`; owner answered: behind one flag, off by default, nothing deleted).
3. **wheel-speed** only if the owner asks.
4. Skin shape (from 6s3's look): boxy trunk, no iliac crest or abdomen, flat pectorals, straight back, stiff parallel fingers, fused toes, the loaf head (waits for `head-shape`).
5. Brain look left (from brain-realism): noise-driven folds, smooth low-detail folds at the body level, no surface vessels or sheen, the lateral and central lines still read as rods on the surface (the central line pokes above the top silhouette a little), cerebellum one stack of folds.

## Loose ends
- The body package text and legend still say the skin is "almost clear" / "translucent" (now opacity 0.42): `knowledge/parts/body.json` and the manifest. Small text fix.
- arrival-fit: the hippocampus arrival still pops because its `arrive()` opens the cut on arrival (not a pose issue). `shoot-zoom.mjs brain 0 ..` (zoom-out by Up) produced 600 identical frames: Up did not run in that harness (6d had it working; check `toPlace '..'`).
- The skin worker left an orphaned headless Chromium (cwd in its removed worktree); the coordinator stopped it. Workers should stop Chrome before their worktree is removed.
- Everything in the previous handoffs' loose ends still stands (pre-existing `check-explorer-bounds.mjs --only=brain` wheel-out failure; phone labels unchecked; old docs with home paths; etc.).
