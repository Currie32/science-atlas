# Step 6s4: a real torso

The owner (14 Dec 2026, chat, after 6s3 went live): "The body still isn't very realistic. Look at the torso and fingers. You should verify work more before calling it done." This step does the torso; 6s5 does the hands and feet, 6s6 the head. One subagent turn. **Visible** at `#body`.

## What is wrong now (the coordinator's shots, `.claude/worktrees/checks/shots/owner-look/now-front.png`, `now-side3q.png`, `now-frontchest.png`, `now-back.png`)
- `kit/body.js` `trunkSd` (line 381) is a stack of elliptical cross-sections blended between a few knots (`trunk`, `trunkParams` line 207): it can only be a smooth cylinder. From the front the trunk is a straight-sided tube from armpit to hip with no waist, no ribcage, no abdomen, no hips.
- The pectorals are two round lumps added on top (`trunkBulges`, an ellipsoid each): they read as breasts, not as a flat male pectoral sheet with a lower border.
- No collarbones, no sternal notch, no ribcage edge (costal margin), no abdomen (rectus, navel, the V of the obliques), no iliac crests or anterior superior iliac spines, no lumbar curve, no spine furrow, no shoulder-blade edges, no latissimus taper. From the side the back is nearly straight.

## What to build (`kit/body.js`, pure, symmetric in z)
Build the torso from the anatomy, not from cross-sections: a ribcage-shaped thorax (barrel, widest at about rib 8, the costal margin's arch at the front), a pelvis (iliac crests, the hip bones' front points), the spine's curves (thoracic kyphosis, lumbar lordosis), and the muscles that give a lean adult man's surface its forms on top, joined with smooth unions (`smin`) whose blend radii are small enough that the forms stay visible:
1. **Front**: collarbones (S-shaped, from the sternal notch to the acromion, standing slightly proud), the sternal notch, the pectoralis major as a flat fan from the collarbone and sternum to the arm with a clear lower border (no round breast), the ribcage edge, the rectus abdominis (a gentle flat panel with a faint midline and navel), the external obliques and the flank over the iliac crest, the groin line (inguinal fold) to the pubis.
2. **Back**: the spine furrow between the erector muscles, the shoulder-blade edges (medial border and lower angle), the latissimus dorsi giving the V from armpit to waist, the lumbar hollow, the dimples of Venus over the sacrum, the buttocks joined to it.
3. **Sides and proportions**: a waist (narrowest above the iliac crest), the hips' breadth, the chest's depth and breadth at their ANSUR figures (`figures/body.json`: chest breadth and depth, waist breadth and depth, hip breadth, buttock depth, biacromial, bideltoid; keep each within 1 cm at its height). If two figures disagree (the handoff noted waist breadth 32.6 > chest breadth 28.9: check what each column measures and where), say so and follow the columns' definitions, never fudge.
4. Keep the meshing (`levels/body/skin.js`, one 0.25 cm grid, closed mesh); if the closed-mesh test fails, search a new grid `SHIFT` as 6s2 did. Package ≤ 400 KB.
5. Every new size is an ANSUR column (name it) or marked "shape" in a comment. Never invent a figure or a source.

## Files it may touch
`src/lib/explorer/kit/body.js` (the trunk, its bulges, the shoulder girdle and pelvis; not the hand, foot, head or limbs beyond where they join the trunk), `kit/body.test.js`, `src/knowledge/figures/body.json` (new ANSUR figures only), `src/lib/explorer/levels/body/skin.js` (grid shift only), `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `public/data/*` (regenerated only). If anything else must change, stop and say why.

## Acceptance (verify more than before: the owner asked for it)
- All `kit/body.test.js`, `levels/body/body.test.js`, `skin.test.js` tests pass: height 175.62 ± 1; the breadths and depths above within 1 cm of their figures at their heights; brain ≥ 0.5 cm inside the skin; cord inside; closed mesh; same bytes twice; package size.
- Shots of `#body` at 1100x820 before (your worktree, before any change) and after, with the page's UI hidden, from **at least eight** directions: front, back, left side, three-quarter front-left, three-quarter back-right, the chest close (front), the abdomen and hips close (front), the back close. The coordinator's script is at `/tmp/claude-0/-home-user-science-atlas/ab70ddef-f54e-5c40-9f1b-e1bcba43489d/scratchpad/shoot-body.mjs` (copy it; point its imports at your worktree; `VIEWS=...` picks views; camera with `window.__explorer.setCamera(pos, target)`, the body faces -x).
- In the report, for each after-shot, one line: what a person would see wrong in it compared with an anatomy atlas's surface anatomy of a lean adult man. Fix what you can before reporting; do not report done while the torso still reads as a tube or the pectorals as breasts.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL).
- Dropped: other places, build.

## Numbers checked (14 December 2026)
- `kit/body.js` 413 lines: `trunkParams` 207, `bodyFrame` 217 (`trunk` knots from line ~254, `trunkY` [80 s, 0.85 stature], `trunkBulges` pectoral and gluteal ellipsoids ~268-271, `trapezius` tube ~275, `deltoid` ~277), `bodySd` 328, `trunkSd` 381.
- Skin: `levels/body/runtime.js` colour `0xa65a3c`, opacity 0.42, depth pre-pass (6s3). Body package `body.70cf2a3fc8`, manifest 10.7 KB, data 216 KB.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp except reading the coordinator's script (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
