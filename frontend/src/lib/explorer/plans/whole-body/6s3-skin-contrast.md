# Step 6s3: the skin stands off the ground, no dark patches

Left from 6s1 and 6s2 (`6s1-skin-trunk-head.md`, `6s2-skin-hands-feet.md`). One subagent turn, about an hour. **Visible** at `#body`. Rendering only: the skin's shape is not changed in this step.

## What is wrong now
- The skin is a translucent shell (`levels/body/runtime.js` `skinMaterial`, `SKIN = { colour: 0xb4684a, opacity: 0.34, rim: 0xffb088 }`, `transparent`, `depthWrite: false`, `FrontSide`, `renderOrder` 10). Where the skin folds over itself (the shoulder blades, the armpits, the buttocks, the ear, between the fingers, slivers) several front faces are blended one on another, so those places show as darker patches that do not belong to the body's surface.
- The skin is pale on the beige background (`engine/instances.js` line 33 `scene.background`): the body's outline is weak at the default view.

## What to build
1. **Only the nearest skin surface is drawn**: a depth pre-pass (a second mesh on the same geometry, `colorWrite: false`, `depthWrite: true`, drawn just before the skin, e.g. `renderOrder` 9, in the transparent list so it comes after the opaque brain and cord), then the skin with `depthFunc` `LessEqualDepth` (or another way you prove gives one layer). The brain, cord and translucent temporal lobe inside must still show through the skin as now. Check that labels, pins and the hover highlight still draw over the body.
2. **Contrast**: the body's outline stands off the background at the default view and up close: tune the skin's colour, opacity and rim (a stronger, slightly darker edge reads as skin seen edge-on through a thin layer). Keep it a believable skin tone; the brain must still be seen in the head at the default view. Give the old and new values.
3. Picking and the zoom into the brain: clicking the brain through the skin still selects the brain; the pre-pass mesh is not a part and is never picked (check how picking chooses objects).
4. The zoom `body → brain` still dissolves the skin smoothly (the transition fades parts: check the pre-pass mesh fades with the skin, or is hidden when the skin's opacity is below 1, so it never blocks the brain during the fade). Frames with `scripts/shoot-zoom.mjs body 1 brain`.

## Files it may touch
`src/lib/explorer/levels/body/runtime.js`, `levels/body/body.test.js` (or a new small runtime test), and the engine's fade/picking code only if the pre-pass mesh needs a flag there (say which and why). Not `kit/body.js`, `levels/body/skin.js` or the brain. If anything else must change, stop and say why.

## Acceptance
- Shots of `#body` at 1100x820 before (your worktree, before any change) and after: the default view; the back from behind (shoulder blades); the side (armpit, buttocks); a hand close up; the head from the side (the brain inside). The dark patches are gone; the outline stands off the background. Look at them; absolute paths in the report.
- `shoot-zoom.mjs` frames `body 1 brain` at 1100x820: no dark or opaque skin blocking the brain during the fade (look at the middle and the last frames).
- `npm run heavy -- npx vitest related --run src/lib/explorer/levels/body/runtime.js`; eslint clean.
- Label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL): 0 problems.
- Dropped: build, other places (only the body's runtime changes), the bake (the package does not change).

## Realism (in the report)
Does the body read as a person seen through a thin, even skin, with no blotches? Name what still looks wrong (the shape items stay for a later step: boxy trunk, no iliac crest or abdomen, flat pectorals, straight back, stiff fingers, fused toes, the loaf-like head).

## Numbers checked (14 December 2026)
- `levels/body/runtime.js` 93 lines: `SKIN` line 18, `skinMaterial` lines 21-35 (rim by `onBeforeCompile`, `rimK = pow(1 - |n.v|, 2.6)`, light `* 0.55`, alpha `+ rimK * 0.5`), skin mesh `renderOrder` 10 (line ~74), brain lobes `renderOrder` 0, temporal 2.
- Body package about 225 KB (manifest 11.0 + data 219.4); this step does not change it.
- 6s2: skin is one closed 0.25 cm mesh (every directed edge once with its reverse), so a depth pre-pass sees a consistent winding.

## Rules
The brief rules (the explorer-step agent type has them). Port 5245. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start.
