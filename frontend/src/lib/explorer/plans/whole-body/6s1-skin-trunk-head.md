# Step 6s1: a realistic skin, part 1 (head, neck, shoulders, trunk)

The owner (14 Dec 2026, chat): "Yes make it more realistic" (the body's skin read as a mannequin in 6c1). Two steps, both in `kit/body.js`, one after the other: **6s1** (this: head, neck, shoulders, trunk, buttocks, ear, the look of the skin) and **6s2** (hands with fingers, feet). One subagent turn, about an hour. **Visible** at `#body` (now the root; the page still opens on `brain`).

## What is wrong now (coordinator's look at the 6c1 shots, `body-1100x820-step1.png`, `-close1.png`, `-back-cord.png`)
- The shoulders are a tube laid across the top of the trunk: a ridge where they meet it, no slope from the neck to the shoulder (trapezius), no deltoid cap.
- The neck is a plain cylinder: no jaw line under it, no sternocleidomastoid slope, no nape curve.
- The head is loaf-shaped from the side (6c1 made the cranium boxier so the true brain fits; it must stay ≥ 0.5 cm outside every brain vertex). The face is an ellipsoid with a nose ellipsoid; no brow, cheek, jaw or chin.
- The ear is a big flat oval standing off the head.
- The trunk is stacked ellipses: no chest (pectoral) shape, no shoulder blades, no waist-to-hip curve worth the name; a visible crease where the trunk ends at y ≈ 84 (the buttocks); the buttocks do not read as buttocks.
- Low contrast: a peach ghost on a beige ground.

## What to build
1. **Shape** in `kit/body.js` `bodyFrame` and `bodySd` (keep the pure, three.js-free file; keep symmetry in z):
   - Neck to shoulder: a trapezius slope from the side of the neck to the acromion (`acromialHeight`, `biacromialBreadth`), a deltoid cap reaching `bideltoidBreadth`, blended without a ridge.
   - Neck: tapered, a little forward-leaning, the nape curving into the back; the jaw's underside meets it.
   - Head: keep the cranium's length, breadth and top (and the brain fit); round the vault so it is not loaf-shaped from the side (the back of the head an egg, the forehead sloping into a brow ridge); a face with brow, cheekbones (`bizygomaticBreadth`), jaw angle and chin (`mentonSellionLength`, `headHeight`), a nose of the right size. Not a portrait: a believable average face at body scale.
   - Ear: about 6 cm high, close to the head, its top level with the brow and the eye's line (`vertexToEye`), the tragion where `tragionTopOfHead` puts it.
   - Trunk: a chest with the pectoral shape at the front, flatter shoulder blades at the back, the spine's groove shallow, the waist, the iliac crest (`iliocristaleHeight`), the buttocks as two rounded masses with the gluteal fold to the thighs, and no crease at the trunk's end.
   - Every new measured number comes from ANSUR II (`gordon-2014`, the men's means from the public data file, as `figures/body.json` does: add the figure with its column name) or is marked "shape" in a comment. Never invent a figure or a source.
2. **Look** (`levels/body/runtime.js`): skin a little more opaque at the rim and a little darker/warmer so it stands off the ground; or a ground tone with more contrast if the page has one per place. The brain inside must stay clearly visible through the skin (opacity at face-on view about 0.25 to 0.35).
3. Re-bake `body` (`npm run heavy -- npm run bake:levels`); package ≤ 400 KB (now 185 KB).

## Files it may touch
`src/lib/explorer/kit/body.js`, `kit/body.test.js`, `src/knowledge/figures/body.json` (new ANSUR figures only), `src/lib/explorer/levels/body/*`, `src/lib/explorer/levels/levels.json` (the bake writes it), `src/knowledge/parts-index.json` and `public/data/*` (regenerated only). Not the hands or feet (6s2), not `kit/brain.js`, not the brain level. If anything else must change, stop and say why.

## Acceptance
- All `kit/body.test.js` and `levels/body/body.test.js` tests pass: height 175.62 ± 1; every brain vertex ≥ 0.5 cm inside the skin (say the new least gap); the cord inside the skin; same bytes twice; package size. Breadths within 1 cm of their figures at their heights (add tests for biacromial, bideltoid, chest breadth and depth, waist, hip breadth, buttock depth, neck circumference, head length and breadth).
- Shots of `#body` at 1100x820 before (main checkout's server, port 5245) and after: the default view, the head and shoulders from the left-front (three-quarter), the back, the front; looked at by you; absolute paths listed.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`; pins may move: say which).
- Dropped: other places (nothing else changes), build.

## Realism (in the report, with the shots)
Compare against an anatomy atlas's surface-anatomy figure (front, side, back): does it read as a man, not a mannequin? Name what still looks wrong (hands and feet are 6s2's).

## Numbers checked (14 December 2026)
- `kit/body.js` 220 lines: `FIG` lines 15-25 (ANSUR means, `gordon-2014`), `bodyFrame` from line 60, `pieces` (trunk stacked ellipses `[y, cx, front, back, half-width]`, `trunkY: [84, stature * 0.85]`, `neck` and `shoulder` tubes, `cranium`, `face`, `nose`, `ear` ellipsoids), `bodySd` line 139 (smin unions; the cranium is `vault(..., 3, 2.6)`), `trunkSd` after it.
- 6c1: least brain-to-skin gap 0.63 cm (frontal, upper side); top of cortex 1.00 cm under the top of the head; skin 13,024 triangles; opacity 0.3, rim light by `onBeforeCompile`.
- `figures/body.json` note: every figure is the men's survey mean "computed from the survey's public data file, with the column name given".

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy. Stop every server and Chrome you start.
