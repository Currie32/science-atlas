# Step 6s24: the hands and feet meshed smooth (facets on the back of the hand, faceted toes)

From whole-body review 4 (18 Dec 2026, fault 5; `plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/r5/s-handback.png`, `s-handclose.png`, `s-toeclose.png`, `s-footside3q.png`, `r-handback.png`). **Visible up close**, plain in the solid view. After 6s23 (one skin mesh; it adds simplifier tiers to `levels/body/skin.js`, `FACE_TIERS`). Re-check every line number below on `main` first.

## What is wrong now
- **The back of the hand** (`s-handback`, `r-handback`): large flat facets with hard edges and a lighter oval patch, though the field there is smooth (6s14 found this; the skin simplifier at `ERROR` 0.043 cm).
- **The toes** (`s-toeclose`, `s-footside3q`): the knuckles and the tops of the toes faceted and blocky; the fifth toe a boxy lump.
- 6s23 found the face's facets came from the simplifier: large triangles whose vertex normals (from the field) differ by more than 25 degrees from the triangle's own normal. The same is probably true here; the 0.25 cm grid may add to it at the toes' knuckles.
- A lean adult man up close: the back of the hand a smooth gently domed plate with soft tendon ridges and knuckles; the toes rounded with soft knuckles, no flat facets.

## What to build (`levels/body/skin.js`; `kit/body.js` only if the field is the cause)
1. **Find the causes first**: for the back of each hand (the region of the hand's local box on its back side) and the toes, count the triangles and how many have a vertex normal more than 25 degrees off the triangle's own normal (6s23's measure), in the simplified and in the unsimplified mesh; and sample the field's surface there (as 6s23 did for the face) for creases. Record the old numbers.
2. **Fix them at the cause**: if it is the simplifier, add tiers for the hands and the feet (the 6s23 tier mechanism: each tier simplified on its own with `LockBorder`), at the largest error that removes the facets (try 0.02 to 0.03). If the grid at the toes is a cause, say what a finer grid there would cost and do it only if it fits.
3. **The triangle cap**: `levels/body/body.test.js` 74 caps the skin at 34,000 (6s23 left about 500 spare). It may be raised to **40,000** for this step, with the reason in the test's comment (finer simplifying over the hands and feet; the package stays under 400 KB, which is the real budget). The body data plus manifest must stay under 400 KB (6s23: about 323 KB); report the new size.
4. **Keep**: the hands' and feet's shapes and all their tests (6s5, 6s5b, 6s13, 6s14, 6s17), the face tiers from 6s23, closed mesh, same bytes twice.
5. **New test**: over the back of the hand and the tops of the toes, the share of triangles with a vertex normal more than 25 degrees off the face normal is under a limit (measure the old value; the test fails on the old mesh and passes on the new; say both numbers).
6. The skin stays see-through (owner, 15 Dec).

## Files it may touch
`src/lib/explorer/levels/body/skin.js` (the tiers), `skin.test.js`, `levels/body/body.test.js` (the cap and the new test), `kit/body.js` (only if the field has a crease there), `kit/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s24/`), before and after, solid (`SOLID=1 HIDEBRAIN=1`) and see-through: `handback`, `handclose`, `handpalm`, `handthumb`, `handtips`, `toeclose`, `toefront`, `toeouter`, `footside3q`, `foottop`, `front`. Side-by-side compare images (before | after) for each, both looks. One line each of what still looks wrong compared with photos of a lean adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after the 6s22 merge; 6s23 on its branch)
- `levels/body/skin.js`: `CELL` 0.25, `ERROR` 0.043; 6s23 adds `FACE_TIERS` and a `tiers` option to `skinMesh` (look them up after its merge).
- `levels/body/body.test.js` 74: the cap 34,000; 57 to 59: the package at most 400 KB.
- 6s23's report: skin 33,534 triangles, data 311,563 bytes plus the manifest 11.4 KB.

## Rules
The brief rules (the explorer-step agent type has them). Port 5241. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked (the main dev server on 5231 is running; leave it running). Commit after every working part and push the branch (`git push -u origin cd-6s24`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report. Keep the step to about an hour.
