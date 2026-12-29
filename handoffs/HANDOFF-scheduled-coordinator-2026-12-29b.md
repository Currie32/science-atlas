# Handoff: scheduled coordinator, 29 December 2026, evening UTC (mitral valve live by its link, hippocampus slice close up, the knee)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-29.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner's order (28 December): "Add to the top of the plan the mitral valve", then "make the hippocampus more relastic.. priority 2", then the levels on a phone. The body realism loop and the chest organs come after.

## What this run did (three steps, one push)
- **`mv-1`, live**: the mitral valve at true size, still, a third open, at `#mitralValve` only (detached: nothing leads to it yet). Rounds three and four: the cords' ends are relief of the leaflet, and each cord tree is one closed surface. The camera is kept 25 mm from it, because nearer than that faults still show.
- **`hr-2`, live**: the hippocampus slice close up: cells show through the highlights, no white glare, cells with a body, fibres that fade.
- **`6s55`, live**: the thigh runs down to the kneecap in one slope. One test limit was lowered with it (the patellar tendon, 1 to 0.35 cm; why: loose ends).
- Plans written, with sizes from sources: `mv-2`, `hr-3` with `hr-4`, `6s57`.

## Where things are
The integration checkout is the clone's root, on `main`. No worktrees. On origin: `cd-mv-1`, `cd-hr-2`, `cd-6s55`, all merged (`cd-mv-1` and `cd-6s55` were moved forward to this run's merges as a backup).

## Current state
- Live: `258ffc51`, Action run 52632166564: green (29 Dec, 23:00 UTC), with its live check of every place.
- Full check on `c2982793` (its docs-only child `4a94ade2` was committed while it ran; 29 Dec, 22:39 to 22:57 UTC): all 11 steps pass (1,445 tests, eslint, tracker, knowledge, build, limits of all 18 levels, phone layout, labels of `body`, `hippocampus`, `mitralValve` with 0 problems). The commit deployed after it changes the tracker only. Not label-checked: the other 15 places.
- Tracker: nothing in progress, no open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open (`docs/LOOSE-ENDS.md`). What works for a merge: copy the step's new package folder from its worktree into `frontend/public/explorer/levels/`, and bake after the last worktree is gone.
- The Stop hook asks to push `main` before the full check has passed: do not; push the merges to a `cd-` branch as a backup.

## Next steps
1. Take the lock.
2. **`plans/heart/mv-2-opened-heart.md`**: the opened heart round the valve (the ventricle's wall with its meshwork, the muscles' feet, the atrium's floor, the curtain). Large: if the first look at one foot with its meshwork takes long, split it there and write the rest as its own step.
3. Beside it, **`plans/hippocampus/hr-3-outline.md`**, its first half (`hr-3`, the join with the gyrus). It moves the outline that the brain and body levels also draw. `hr-4` (the solid organ, which looks like plastic) only after it.
4. Third, if there is room: **`plans/whole-body/6s57-shoulder-outline.md`**. It shares `levels/levels.json` with both, and the body's package with `hr-3`: merge `hr-3` first, then bake `body` again.
5. Whole-body review 10 when 6s57 is in.
6. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `plans/performance/mobile-levels.md`).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: the valve nearer than 25 mm and at 25 mm, its slow bake, the hippocampus organ's plastic look, two thin margins at the knee. Changed: what is left in the slice, the skin's budget. For the owner, not questions that block: the phone checklist, and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
- `mitralValve`: 223,380 triangles, 971 KB, 8 draw calls, opens in 2.48 s on the phone setting; its bake about 17 s. Cord widths 0.55, 0.81, 1.15 mm (marginal, basal, strut).
- `hippocampus`: 230k of 235k triangles, 42 of 45 calls, 3.13 s, `data.bin` 959 kB. Burnt pixels in the natural close view 11.4 % to 0.
- `body`: 38,932 of 40,000 triangles, 359,096 of 409,600 bytes. Step back at the knee, y 53 to 47: 0.24, 1.15, 0.52 cm (1.60, 3.14, 3.83 before).
- BodyExplorer chunk, gzip: 507.45 kB.
