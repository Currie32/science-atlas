# Step 6s20: the front of the trunk in profile (the pectoral's shelf and the stacked rectus pads)

From the short check of 18 Dec 2026 (`plans/whole-body/realism-loop.md`, Review log, fault 3; known since 15 Dec). **Visible up close** from the side (`sideclose`, `side`, `side3q`). After 6s19 (one skin mesh). Re-check every line number below on `main` first: 6s19 may have moved them.

## What is wrong now
- In profile (`sideclose`) the front of the trunk is a row of small steps: the pectoral ends in a shelf that overhangs the upper belly like a breast's fold, and the belly below shows two or three stacked bumps with notches between them, then a bulge at the navel.
- Measured on `main` (body `d54c781d77`, `bodySd`): the silhouette from the side (the frontmost point over z 0 to 12 at each height y, cm forward of the centre plane): 14.70 (y 129, the pectoral's fullest), 14.34 (127), 13.96 (125), 13.80 (124), **13.02 (123)**, 12.42 (122), 12.34 (121 to 120), 12.66 (119), 13.10 (118), 13.62 (117), 13.76 (116), 13.94 (115), 14.02 (113), **13.96 (112)**, 14.30 (111), 14.50 (109), **14.30 (108)**, 14.36 (107), 14.46 (106 to 105), 14.20 (103), 13.68 (100), 13.02 (97), 12.48 (94). So the front drops 0.78 cm in 1 cm at y 124 to 123 (the pectoral's lower edge), and has notches of about 0.3 cm at y 112 and 0.2 cm at y 108 (the tendinous intersections between the rectus bellies, `TORSO_RELIEF` polys with h 0.22 to 0.25).
- A lean adult man in profile: the pectoral's lower border is a soft rounded turn into the upper belly, not an overhang; under it a gentle hollow over the lower ribs (the epigastrium), then the belly a smooth, nearly straight or gently convex line down to the pubis. The tendinous intersections show from the front as shallow grooves in good light, but in profile the line is smooth (small waves of a millimetre or two at most).

## Suspects (to be checked, not assumed)
- The rectus belly polys in `TORSO_RELIEF` (the three small ones, h 0.22 to 0.25, w 1.6, dome 0.4) on top of the long rectus panel (h 0.5, w 2.4): each belly's edge may add a step in profile. The realism loop's note: lowering the belly-band `h` would soften the front's definition too (a judgement: keep the grooves visible from the front, smooth in profile; for example a smaller `w`-to-`h` ratio, softer falloff, or a dome that rounds the ends).
- The pectoral sheets in `TORSO_RELIEF` (the big one h 0.85, w 3.0, dome 0.55; its lower-outer thickening h 0.5, w 5.0) and the clavicular head (`TORSO_MUSCLES`): their lower edge at y 123 to 124 is the shelf. The core's own front knots (`torsoPiece` `rows`, xF) between 118 and 126 may also make the hollow under it.
- The linea alba and the navel grooves (`TORSO_GROOVES`).

## What to build (`kit/body.js`; pure)
1. **Find the cause first**: scan the silhouette from the side and the front surface at z 2, 4 and 6 (as above, samples 0.02 cm in x) over y 92 to 135, with the slope's turn and any curvature spike. Then change one suspect at a time and see which makes the shelf and which the notches. Record the finding in the report.
2. **Fix it at the cause**: in profile one smooth line from the pectoral's fullest point to the pubis: the pectoral turns under in a round (no drop over 0.4 cm in 1 cm, shape), the silhouette has no notch (a dip below the line between its neighbours 2 cm apart) over 0.1 cm (shape) between y 100 and 120, and the rectus bellies and their grooves still show from the front (`abdomen`, `chest`). Every new number is "shape". Never invent a figure or a source.
3. **Sizes stay**: `chestDepth` and `waistDepth` within their test limits (`kit/body.test.js`, breadths and depths within 1 cm), the abdomen test (a rectus panel with a midline groove and a navel), the nipple at `chestHeight`.
4. **Keep**: the flanks (6s16's test), the shoulder (6s19), the navel a hollow, the inguinal folds, the pubic mound.
5. **Meshing**: closed mesh, same bytes twice; skin triangles under the test's cap (34,000); body data under 400 KB.
6. **New test**: the side silhouette from y 100 to 128 (samples 0.5 cm apart): the largest drop in 1 cm under the pectoral and the deepest notch, each under a limit set by measuring the old code first so the test fails on the old code (say the old numbers: 0.78 and about 0.3 above) and passes on the new.
7. The skin stays see-through (owner, 15 Dec). Both sides are built from the same piece (mirror): check both.

## Files it may touch
`src/lib/explorer/kit/body.js` (`TORSO_RELIEF` (the pectoral and rectus entries), `TORSO_MUSCLES` (the clavicular head), `TORSO_GROOVES` (linea alba, navel) and `torsoPiece` `rows` 115 to 130 only if the cause is there), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s20/`), before and after, see-through (and solid, `SOLID=1 HIDEBRAIN=1`, for `sideclose`, `abdomen`, `chest3q`): `sideclose`, `side`, `side3q`, `sider`, `abdomen`, `chest`, `chest3q`, `front`, `front3qr`, `ownerside`. Add a close view of the left side of the belly at y 115 from the side, a little in front, if none shows the notches clearly. Side-by-side compare images (before | after) for each. One line each of what still looks wrong compared with photos of a lean adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` before 6s19, body `body.d54c781d77`; re-check after 6s19)
- `kit/body.js` (1,305 lines): `addRelief` 907; `torsoSd` 960; `TORSO_RELIEF` 1039 (pectoral sheets 1045 to 1046, rectus panel 1048, rectus bellies 1050 to 1052); `TORSO_MUSCLES` 1061 (clavicular head 1062); `TORSO_GROOVES` 1086 (linea alba 1089, navel 1090); `torsoPiece` 1106 (`rows` 1107).
- Figures: `chestHeight` 129.11, `chestDepth` 25.38, `waistHeight` 105.65, `waistDepth` 23.78 (`src/knowledge/figures/body.json`).
- Tests (`kit/body.test.js`): 527 (the abdomen), 150 to 162 (chest depth within 5 %), 449 to 460 (breadths and depths within 1 cm).
- The silhouette numbers above (a scan with `bodySd`, `bodyFrame()` defaults).

## Rules
The brief rules (the explorer-step agent type has them). Port 5235. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked (the main dev server on 5231 is running for the step-shot control; leave it running). Commit after every working part and push the branch (`git push -u origin cd-6s20`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report. Keep the step to about an hour.
