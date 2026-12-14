# Step 6s7: a real face

The owner (14 Dec 2026, chat, with a phone screenshot of `#body` from the side): "The face also looks weird. Fix that too" (`docs/DECISIONS.md`, 2026-12-14 "a real face"). One subagent turn. **Visible** at `#body`. Starts after 6s6 is merged (6s6 rebuilds the cranium round the brain and keeps the face; this step rebuilds the face on that head; both touch `headSd` and the same skin mesh).

## What is wrong now (the owner's screenshot, side view, and `kit/body.js` on main)
- The face is a handful of blended ellipsoids (`faceParts`, lines ~294-306: jaw, chin, cheekbone, cheek, angle of the jaw, brow ridge, lips, wings of the nose) plus a nose tube and one carved eye socket. From the side it reads as a blob with a nose bump: no eyelids or eyeballs under them, no lips with a mouth line, no philtrum, no nasolabial fold, the chin melts into the neck (no jaw line, no space under the chin), the brow and the nose bridge do not make a profile.
- The neck looks long and thick from the side and joins the head with no line under the jaw.

## What to build
1. **Figures first.** Read the column names of `ANSUR_II_MALE_Public.csv` (the url in `sources.json`, source of `figures/body.json`) and use every face figure it has (for example interpupillary breadth, ear length and breadth, bitragion arcs, menton-sellion length, any nose or mouth figure that exists; use only names that are really columns). Each new figure goes in `figures/body.json` with the same form as the others (`where: "mean of the men, column ..."`). For proportions ANSUR does not measure (eye opening, lip heights, nose projection), use a published facial anthropometry source checked on Crossref (Farkas's norms are the usual ones; give the DOI and the title Crossref returns), or mark them `shape` in the code comments as the file already does. Never invent a source or an id.
2. **The face as a real face** on the 6s6 head, at the skin mesh's 0.25 cm cells: the brow ridge and the dip at the nose root (sellion) giving a true profile; eyeballs sitting in the sockets with upper and lower lids (closed shape or a narrow opening; the lids' fold visible); the nose with bridge, tip, wings and nostrils; the philtrum; upper and lower lips with the mouth line and its corners; the nasolabial folds (soft, a lean adult man's); cheekbones; a clear jaw line from the ear to the chin with the space under the chin; the chin's shape. The ear: helix, antihelix, concha and lobe, not an ellipsoid.
3. **The neck** where it meets the head: the line under the jaw, the sternocleidomastoid running from behind the ear to the top of the breastbone (already `neckMuscleSd`; keep the surveyed neck circumference), the Adam's apple (small). Check the neck's length from the side against `cervicaleHeight` and the chin height; say in the report if it is still long and why.
4. Tests: the face's surveyed figures within 0.5 cm (bizygomatic breadth, menton-sellion length, interpupillary breadth if used, ear length); brain still inside by the 6s6 margins; closed mesh; same bytes twice; package size reported.

## Files it may touch
`src/lib/explorer/kit/body.js` (face, ear, neck only), `kit/body.test.js`, `src/knowledge/figures/body.json`, `src/knowledge/sources.json` (checked sources only), `src/lib/explorer/levels/body/skin.js` (grid shift only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `src/knowledge/parts-index.json` and `public/data/*` (regenerated only). Not the brain, not the cranium's shape from 6s6. If anything else must change, stop and say why.

## Acceptance (verify more than before: the owner asked for it)
- All body and skin tests pass.
- Shots at 1100x820 with the UI hidden, before (your worktree first) and after: the face from the front, the left side (profile), three-quarter front-left, three-quarter front-right, from below (chin and jaw line), the ear close; and the whole body at the default view and from the side as in the owner's screenshot (camera ≈ `[0,130,-320]→[0,110,0]` or the nearest that shows the left side; the body faces -x). Script: `frontend/scripts/shoot-body.mjs` (views `face`, `profile`, `face3q`, `ownerside`; add views to its table). One line per after-shot: what still looks wrong compared with photos of an adult man's face. Fix what you can before reporting; do not report done while the profile reads as a blob or the eyes and mouth are missing.
- The skin is see-through (opacity 0.42): also shoot the face with the brain hidden or the camera close, so the face's form can be judged on its own.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL).
- Dropped: other places, build.

## Numbers checked (14 December 2026; re-check line numbers after 6s4, 6s5 and 6s6 merge)
- `kit/body.js` on main, 413 lines: figures line ~23 (`mentonSellionLength` 12.26, `vertexToEye` 11.38, `headHeight` 23.64); `headTop`, `chinY` line 242; `neck` tube line 279; `pieces.face` line 293; `faceParts` lines 295-304; `nose` tube line 306; `orbit` line 307; `ear` line 309; `headSd` line 357 (face blend 364-368, ear 370-371).
- Skin: `levels/body/skin.js` `CELL` 0.25 cm, `SLAB` 12 cm, `SHIFT` line 17; opacity 0.42 (`levels/body/runtime.js`).

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
