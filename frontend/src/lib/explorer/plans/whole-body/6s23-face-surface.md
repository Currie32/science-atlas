# Step 6s23: the face's surface (jagged eyes, facets on the chin and cheeks)

From whole-body review 4 (18 Dec 2026, fault 3; `plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/r5/s-face.png`, `r-face.png`, `r-faceclose.png`, `r-face3q.png`, `r-profileclose.png`). **Visible up close**, plainly in the solid view; softened by the see-through skin. After 6s22 (one skin mesh). Re-check every line number below on `main` first.

## What is wrong now
- **The eyes are torn, jagged hollows** in the solid view (`s-face`): each eye a ragged dark gap with sharp polygonal edges and spikes, not an almond-shaped opening between two smooth lids over a round globe.
- **Facets on the chin, the jaw below the mouth and the cheeks** (`s-face`): flat triangular patches with hard edges between them, and a faceted ring round the nostrils.
- The Adam's apple a long vertical ridge from the front (`s-face`, `r-neckbase`): about 3 cm tall and narrow, more a cord than a small bump.
- A lean adult man up close: smooth skin everywhere on the face; the eye an almond opening, the upper lid a smooth curved fold over the round globe, the lower lid flatter, the corners soft; the chin and cheeks smooth rounded forms with no edges; the Adam's apple a small rounded bump about as tall as wide (shape).

## Suspects (to be checked, not assumed)
- The face reliefs (`FACE_RELIEF`, the 'l' lines: `bumpL` uses the distance to a polyline, whose gradient creases at each joint; the lid margins are deep for their width, -0.5 over 0.65 cm and -0.3 over 0.6 cm), applied in `faceRelief` as a shift of the read point along x: a steep relief on a surface that turns away from x can fold.
- The skin grid (`levels/body/skin.js`, `CELL` 0.25 cm) is coarse for the lid margins: features narrower than about two cells come out jagged in marching cubes.
- The simplifier (`ERROR` 0.043 cm) taking out vertices where the field has small creases, and the field normals at those creases.
- The Adam's apple ellipsoid (`P.adam`, `[0.7, 1.5, 0.6]` half sizes: 3 cm tall) and its blend (0.8).

## What to build (`kit/body.js`; `levels/body/skin.js` only if the cause is there)
1. **Find the causes first**: (a) sample the face's surface (the frontmost x along rays parallel to x) on a 0.05 cm grid over the eye (y 162.5 to 166, z 1 to 5.5), the chin (y 151.5 to 155.5, z 0 to 3) and the cheek (y 158 to 162, z 3 to 6), and find where the slope turns by more than about 30 degrees per cm (creases) or the surface folds (two hits along one ray); (b) look at the skin mesh there (triangle sizes, normals against the field's) to tell a field crease from a mesh artefact. Switch off one suspect at a time. Record the findings (old numbers) in the report.
2. **Fix them at the cause**: smooth lids and a smooth almond opening; the chin and cheeks free of creases; the Adam's apple a small rounded bump (keep its height in the neck test, 0.2 to 0.8 cm; shape). Prefer smooth relief shapes (for example a smooth distance such as a spline or a sum of round bumps along the line) over polyline distance. If the grid is the cause, a finer grid over the face only is allowed only if the skin stays under the triangle cap (34,000) and the body data under 400 KB; say the cost.
3. **Sizes and tests stay**: all face, nose, mouth, chin, neck and eye tests in `kit/body.test.js` (from 'the eyes: ...' at 883 to 'the neck: ...' at 946), the head's coverings test (91), the head and face figures (ANSUR II; wen-2015 angles). Every new number is "shape". Never invent a figure or a source.
4. **Keep**: the profile (brow, nose root dip, nose, lips, labiomental fold, chin), the ears, the skull and the brain inside.
5. **Meshing**: closed mesh, same bytes twice; skin triangles under the cap; body data under 400 KB.
6. **New test**: no crease on the face: over the sampled areas of step 1 (outside the line of the mouth and the opening of the eye themselves, where a real fold is) the surface's slope turns by under a limit per cm; and the eye opening has no fold (one hit per ray). Set the limit by measuring the old code first with the test's own definition; it must fail on the old code (say the old numbers) and pass on the new.
7. The skin stays see-through (owner, 15 Dec).

## Files it may touch
`src/lib/explorer/kit/body.js` (`FACE_RELIEF`, `bumpL`, `bumpE`, `faceRelief`, `FACE_MASS`, `faceMass`, `P.adam`), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (only if the cause is the grid or the simplifier), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s23/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `face`, `faceclose`, `face3q`, `face3qr`, `profile`, `profileclose`, `faceside3q`, `facebelow`, `neckbase`, `front`. Side-by-side compare images (before | after) for each, both looks. One line each of what still looks wrong compared with photos of a lean adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after the 6s21 merge, body `body.d241f914c1`; 6s22 changes only the trunk)
- `kit/body.js`: `FACE_MASS` 149, `FACE_RELIEF` 174 (the lid margins 180 and 181), `bumpE`/`bumpL` 196 to 205, `faceMass` 235, `faceRelief` 249, the Adam's apple `P.adam` 1205 and its use 1243.
- `levels/body/skin.js`: `CELL` 0.25 (11), `ERROR` 0.043 (19).
- Tests (`kit/body.test.js`): 91 (coverings), 883 (eyes), 898 (nose), 911 (mouth), 931 (chin and jaw), 946 (neck, the Adam's apple 0.2 to 0.8 cm).

## Rules
The brief rules (the explorer-step agent type has them). Port 5239. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked (the main dev server on 5231 is running; leave it running). Commit after every working part and push the branch (`git push -u origin cd-6s23`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report. Keep the step to about an hour.
