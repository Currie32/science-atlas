# Step 6s11: the crotch at its surveyed height (lower torso)

From the realism loop (`plans/whole-body/realism-loop.md`, "Known faults", Legs and Torso, after 6s9). A smaller step. **Visible** at `#body` (front, back, both sides). After 6s10 (one skin mesh).

## What is wrong now
- **The legs part at about 79 cm, not at the surveyed crotch height of 84.59 cm** (ANSUR II `crotchHeight`, `figures/body.json`). The torso's core rows (`torsoPiece`, the `rows` table) start at y 80 with a half width of 10 cm, so between the thighs the torso fills the gap down to its rounded bottom end (about 79 cm). From the front and back (`front`, `back`, `thighfront`, `hips`) the inner thighs are joined about 5.6 cm too low: short legs, a long trunk and a webbed look between the thighs.
- In profile the rectus abdominis pads stand out as stacked steps (`sideclose`; review of 15 Dec, fault 9). Fix only if it is a small change to the rectus relief or muscles; otherwise list it in the report.
- "A small step at one hip" (6s4 handoff, Torso). Find it with a surface scan; fix it if its cause is in the lower torso.

## What to build (`kit/body.js`, the lower torso and where it meets the legs; pure, symmetric in z)
1. Measure first: a scan of the lowest y at z 0 where the surface closes (the point between the thighs), before any change. Then make the torso's bottom end narrow toward the midline (a perineum, not a full-width slab) so that the inner thighs part at `crotchHeight` within 0.5 cm. Options to judge: raise the first core rows and taper their half width, end the torso at the crotch with the gluteal solids and the legs carrying the hips below it, or a carve under the crotch. The gluteal fold, the cleft between the buttocks and the groin lines stay.
2. The genital region stays anatomically plain and modest, as an anatomy atlas does (a soft single mass at most; no detail).
3. Sizes: keep `hipBreadth`, `buttockDepth`, `waistBreadth`, `waistDepth` and the thigh circumferences (`upperThighCircumference` at the test's level, `lowerThighCircumference`) within their current test tolerances. Add a test: the gap between the legs at z 0 closes at `crotchHeight` within 0.5 cm. Update the comment at the thigh-circumference test (`kit/body.test.js`, "the legs part at 79 cm") to the new truth; keep the measuring level at 78 cm only if it is still under the gluteal fold (ANSUR II measures the upper thigh at the lowest point of the gluteal furrow; say what you chose). Every new size is "shape". Never invent a figure or a source.
4. Meshing: closed mesh, same bytes twice; triangle limit as 6s10 left it. Keep relief at least 2 cells (0.5 cm) thick and ellipsoid ends rounded (6s7 and 6s9 met closed-mesh failures and pinpricks from thin features and pointed ends).
5. The skin stays see-through (owner, 15 Dec).

## Files it may touch
`src/lib/explorer/kit/body.js` (`torsoPiece` rows and solids, torso relief and grooves of the lower torso, the top of the legs only where they meet it), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new crotch test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs`, before and after: `front`, `back`, `side`, `sider`, `front3qr`, `back3ql`, `hips`, `thighfront`, `thighside`, `abdomen`, `sideclose`, `ownerside`; add a view looking up between the thighs from the front at hip height if none shows the crotch. One line each of what still looks wrong compared with photos of a lean adult man (anatomy atlas, modest).
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (15 December 2026, re-checked on `main` after 6s10, merge `33ee067`)
- `kit/body.js` (1247 lines): `torsoCoreSd` 899 (the bottom end is rounded off below `T.y0`); `torsoSd` 909; `TORSO_RELIEF` rectus abdominis 1025, the navel 1037, the cleft between the buttocks 1042; `torsoPiece` 1051, its `rows` from 1052 (first row `[80.0, -7.2, 8.7, 0.3, 10.0, 2.4, 2.4]`: y, front x, back x, x of the widest, half width, exponents), the gluteal `solids` 1078; `LEG_ROWS` 680 (the inner edge z is 0.0 at y 89, 0.4 at 86, 1.2 at 83.5, 1.5 at 80); the legs' blend into the body in `bodySd`, `smin(d, leg, 4.5 * s)`, line 1188.
- ANSUR II (`figures/body.json` via `kit/body.js` line 19): `crotchHeight` 84.59, `trochanterionHeight` 90.09, `waistHeight` 105.65 cm.
- `kit/body.test.js` thigh-circumference levels line 527 (`upperThigh: 78`), buttock depth test 356 (it scans from `crotchHeight` up).
- Body package after 6s10: `body.badde763e6`, data 299 KB (cap 400 KB), skin triangle cap 34,000 in `levels/body/body.test.js`.

## Rules
The brief rules (the explorer-step agent type has them). Port 5245. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-6s11`) so nothing is lost if the machine is reclaimed. Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
