# Step 6s21: the inner thigh and knee (the slit between the thighs, the notch on the inner knee)

From whole-body review 3 (18 Dec 2026, faults 6 and 7) and the short check of 18 Dec (`plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/r4/r-crotchup.png`, `r-kneeinner.png`). **Visible up close**, the slit also a little in `front`. After 6s20 (one skin mesh). Re-check every line number below on `main` first: 6s19 and 6s20 changed `kit/body.js` (the torso only).

## What is wrong now
- **The slit** (`crotchup`, `crotchupb`, `thighfront`): under the crotch the thighs are two parallel walls about 1.5 cm apart from y 83 down to y 77, with a small pointed peak at the top of the gap and a round bulb above it. Measured on `main` (body `d54c781d77`, the narrowest gap across z = 0 over x -12 to 12, `bodySd`): 0.64 (y 84), 1.36 (83), 1.56 (82), 1.56 (81), **1.44 (80)**, 1.40 (79), 1.44 (78), 1.60 (77), 1.88 (76), 2.24 (73), 2.12 (70), 2.20 (67), 2.36 (64), 2.68 (61), 3.32 (58), 4.20 (55), 3.72 (52), 3.84 (49), 4.88 (46) cm. So the gap even narrows from 82 to 79, then stays nearly constant down to 64.
- **The notch on the inner knee** (`kneeinner`; also check `kneeinnerb`, `kneeback`): a sharp curved line, like a cut, on the inner back of the knee, where the inner condyle's bulge (`LEG_SOLIDS`, `legOn('I', 50.0, ...)`) meets the inner hamstring tendon (`legOn('B', 52, 4.6, ...)`) or the hollow behind the knee (`LEG_CARVES`, `legCut('B', 48.6, ...)`). Not traced.
- A lean adult man standing with his feet a little apart, from the front: the inner thighs meet just under the crotch (or nearly), and the gap opens downward as a narrow, smooth inverted V, its sides the gently convex adductor masses, widening steadily to the knees; no parallel walls, no peak at the top. The inner knee is a soft round bulge (the inner condyle and the vastus medialis above it), running smoothly into the hollow behind the knee and the calf; no crease or cut on its inner side.

## Suspects (to be checked, not assumed)
- The slit: the legs' inner edge in `LEG_ROWS` (the 2nd number: 0.0 at 89, 0.4 at 86, 1.2 at 83.5, 1.5 at 80, 1.6 at 76, 1.8 at 72, 2.3 at 66, 2.7 at 60) and the section's exponent (2.3, a squared ellipse makes a flat inner wall); the adductors (`legOn('I', 75, -0.5, 6.5, 9.0, 3.0, 2.0, 0.3)`) standing 0.3 cm out and filling the gap at y 75 to 84; the crotch carve of 6s11 and the torso's bottom (the peak at the gap's top, the bulb above it).
- The notch: the three pieces named above, their small blends (0.8 to 1.8 cm) and the order of smin/smax in `legSd` (the carves after the solids: a carve's edge cutting a solid's bulge leaves a crease).

## What to build (`kit/body.js`; pure)
1. **Find the causes first**: (a) the gap's width and the inner thigh's shape: horizontal sections across the inner thigh (the inner surface z at each x) at y 84 to 60, every 1 cm, and the gap's narrowest width at each y as above; (b) the inner knee: the surface along lines round the inner side of the knee (y 44 to 56, from the front to the back), with the slope's turn and any curvature spike; switch off one suspect at a time. Record both findings in the report.
2. **Fix them at the cause**:
   - The gap opens steadily downward: its narrowest width grows with every cm from the crotch down to about y 58 (no narrowing anywhere, no stretch of near-constant width over 4 cm; for example about 1.5 cm at y 82, 3 cm at 74 and 4 cm at 62; shape), and the inner thigh's surface is gently convex across (no flat wall). No peak at the gap's top: the crotch's arch a smooth round turn.
   - The inner knee one soft round bulge with no crease: the surface's slope turns by under about 30 degrees per cm round the inner knee (measure the old value first).
3. **Sizes stay**: the upper and lower thigh circumferences (`kit/body.test.js` around 723 to 725, ANSUR II within 1 cm: take from the outer and back sides what the inner side gives up), the crotch height (735 to 744), the legs not touching below 83 cm (731 to 734), the buttock depth (459 to 461), the knee and calf tests. Every new number is "shape". Never invent a figure or a source.
4. **Keep**: the hips and buttocks (6s15's hip-band test), the fold under the buttock, the kneecap and its hollows, the hamstring tendons and the hollow behind the knee, the feet.
5. **Meshing**: closed mesh, same bytes twice; skin triangles under the test's cap (34,000); body data under 400 KB.
6. **New tests**: (a) the gap's narrowest width grows monotonically from y 82 to y 60 (sampled every 1 cm, a tolerance of a few hundredths) and is at least a limit at y 74; (b) no crease round the inner knee (the slope's turn under a limit). Set every limit by measuring the old code first: each test must fail on the old code (say the old numbers) and pass on the new.
7. The skin stays see-through (owner, 15 Dec). Both legs are built from the same piece (mirror): check both.

## Files it may touch
`src/lib/explorer/kit/body.js` (`LEG_ROWS` rows 89 to 55, `LEG_SOLIDS` (the adductors, the inner condyle, the hamstring tendons), `LEG_CARVES` (the hollow behind the knee), the crotch carve only if the peak is there), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new tests.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s21/`), before and after, see-through (and solid, `SOLID=1 HIDEBRAIN=1`, for `crotchup`, `kneeinner`, `thighfront`): `front`, `back`, `crotchup`, `crotchupb`, `crotchlow`, `thighfront`, `thighback`, `kneeinner`, `kneeinnerb`, `kneefront`, `kneeback`, `leg3q`, `hips`. Side-by-side compare images (before | after) for each. One line each of what still looks wrong compared with photos of a lean adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after the 6s19 merge, body `body.f6ed17d5b3`; the leg is unchanged since `d54c781d77`)
- `kit/body.js` (about 1,307 lines): `LEG_ROWS` 725 (rows 89 to 55 at 731 to 733); `LEG_SOLIDS` 769 (the adductors 773, the inner condyle 780, the hamstring tendons 777); `LEG_CARVES` 786 (the hollow behind the knee 788); `legSd` 798.
- Figures: `crotchHeight` 84.59, `kneeHeight` 49.17, `trochanterionHeight` 90.09; the thigh circumferences `upperThighCircumference`, `lowerThighCircumference` (`src/knowledge/figures/body.json`).
- Tests (`kit/body.test.js`): 459 to 461 (buttock depth), 722 to 725 (the circumferences; upper thigh measured at y 78), 731 to 734 (the legs apart below 83 cm), 735 to 744 (the crotch height and its arch).
- The gap numbers above (a scan with `bodySd`, `bodyFrame()` defaults).

## Rules
The brief rules (the explorer-step agent type has them). Port 5237. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked (the main dev server on 5231 is running for the step-shot control; leave it running). Commit after every working part and push the branch (`git push -u origin cd-6s21`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report. Keep the step to about an hour.
