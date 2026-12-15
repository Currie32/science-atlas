# Step 6s12: the lower back (erector muscles, spine furrow, latissimus)

From the realism-loop review of 15 Dec 2026, after 6s11 (`plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/review-1215b/r-*.png`, git-ignored, may be gone). A smaller step. **Visible** at `#body` from the back at the default distance. After 6s11 (one skin mesh).

## What is wrong now
- The erector muscles beside the spine are two flat raised bars with hard, steep edges that start and stop abruptly (top about y 124, bottom about y 103), so the lower back shows a U-shaped slot with a rim, like a cut-out (`back`, `backclose`, `backlow`, `back3q`; in the see-through skin it reads even at the default back view). The cause is the `TORSO_RELIEF` polygon "the erector muscles beside the spine" (`h` 1.1 cm over a narrow blur `w` 3.0): a plateau with a smooth-step edge only about 1.5 cm wide.
- The latissimus relief (`h` 1.2, `w` 4.6) also reads as a plateau with a rim on the side of the back (`back3q`, `back3ql`); the lats and the trapezius are not separate shapes (6s10's notes).
- A real lean man's lower back: two thick rounded columns (the erector spinae) either side of a spine furrow, fullest and most prominent in the lumbar region (about the level of the navel), narrowing and flattening upward into the thoracic back where they fade under the shoulder blades and trapezius, and running down into the flat sacral triangle between the two dimples over the back of the pelvis. No edge anywhere: the column's sides roll into the back.

## What to build (`kit/body.js`, the back's relief only; pure, symmetric in z)
1. Rebuild the erectors as rounded tapering columns, not a plateau: for example a ridge tube (`TORSO_RIDGES`, `h` that grows from the sacrum to the lumbar region and fades upward) or a relief whose cross-section is a round dome (a wide `w` and a `dome` profile) rather than a flat top. Fullest around y 100 to 110, fading to nothing by about y 128; the bottom running into the sacral triangle between the dimples of Venus (keep the dimples and the cleft).
2. The spine furrow (`TORSO_GROOVES`, "spine furrow") deepest between the lumbar columns and shallow over the thoracic spine, as in a real back; keep the cervicale knob (the `solids` entry at `cervicaleHeight`).
3. The latissimus as a soft broad sheet whose outer edge makes the flare under the arm, with no rim on its inner and lower borders (its lower part is thin, aponeurotic, over the lower back).
4. Sizes: keep `chestBreadth`, `chestDepth`, `waistBreadth`, `waistDepth`, `buttockDepth`, `hipBreadth` within their test tolerances (the back's relief adds to the depths: check them). Every new size is "shape". Never invent a figure or a source.
5. Meshing: closed mesh, same bytes twice; triangle limit as 6s11 left it. Keep relief broad (at least 2 cells, 0.5 cm), ends rounded; do not add field steps (6s10's no-step test over the shoulder line must keep passing; add a like test along a few horizontal lines across the lower back: the surface's slope turns by less than about 30 degrees between samples 1 cm apart, so no rim).
6. The skin stays see-through (owner, 15 Dec).

## Files it may touch
`src/lib/explorer/kit/body.js` (`TORSO_RELIEF`, `TORSO_RIDGES`, `TORSO_GROOVES` entries of the back only), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new no-rim test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs`, before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1` for the solid set): `back`, `back3q`, `back3ql`, `backclose`, `backlow`, `shoulderback`, `side`, `sider`, `hips`; add a view from behind at a low angle across the lower back (raking light) if none shows the columns' profile. One line each of what still looks wrong compared with photos of a lean adult man's back.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (15 December 2026, on `main` at `44cbd77`, after 6s11)
- `kit/body.js` (1247 lines): `makeMask` 826, `addRelief` 856, `prepRelief` 873; `TORSO_RELIEF` 988: latissimus 1002 to 1003 (`h` 1.2, `w` 4.6), the shoulder blade 1005, the erectors 1006 (`poly` y 124 to 102.6, z 1.2 to 4.8, `w` 3.0, `h` 1.1, `dome` 0.6); `TORSO_RIDGES` 1017 (the empty comment lines "latissimus dorsi" and "erector spinae" 1026 to 1027 (spine of the scapula comment 1028); the spine of the scapula 1029, medial border 1030); `TORSO_GROOVES` 1033: spine furrow 1040 (y 146 to 105, `r` 1.8, `h` 0.22), dimples of Venus 1041, cleft 1042. Body package `body.9697109538` (data 299 KB, cap 400 KB); skin 31,626 triangles, cap 34,000.

## Rules
The brief rules (the explorer-step agent type has them). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-6s12`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start, before you report. Keep the step to about an hour.
