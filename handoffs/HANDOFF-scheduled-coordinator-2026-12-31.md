# Handoff: scheduled coordinator, 31 December 2026 (the opened heart, the hippocampus as tissue, shoulder and cord)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-29b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner's order (28 December): "Add to the top of the plan the mitral valve", then "make the hippocampus more relastic.. priority 2", then the levels on a phone. The body realism loop and the chest organs come after.

## What this run did (one push)
Both runs of 30 December (08:03 and 20:04 UTC) vanished without a handoff or a deploy, but had pushed their branches. This run took the lock over (it was 23 h 47 min old), finished their work and built two more steps:
- **`mv-2`, live** (built on 30 December, checked and merged now): the mitral valve sits in an opened left heart; still at `#mitralValve` only. Its zoom-out limit was too small for the new default view (a failing test) and was raised.
- **`hr-3`, live** (30 December): the slice joins its neighbouring gyrus as one sheet.
- **`6s57`, live** (30 December): the shoulder slopes and rounds.
- **`6s58`, live** (this run): the spinal cord on its own smooth line.
- **`hr-4`, live** (this run): the solid hippocampus as tissue.
- Review 10 of the whole body (30 December) is in `plans/whole-body/realism-loop.md`. Plan written now, with sourced numbers: `plans/heart/mv-3-beat.md`.

## Where things are
The integration checkout is the clone's root, on `main`. No worktrees. On origin, all merged: `cd-mv-2`, `cd-hr-3`, `cd-6s57`, `cd-6s58`, `cd-hr-4`, and `cd-run-1231` (this run's backup of `main`).

## Current state
- Live: `7950880` pushed 31 Dec, 21:50 UTC; Action run 53043952977 was still building when this was written: check it first.
- Full check on `fea8fd8` (31 Dec, 21:22 to 21:50 UTC): all 12 steps pass (1,476 tests, eslint, tracker, knowledge, build, limits of all 18 levels, phone layout, labels of `body`, `brain`, `hippocampus`, `mitralValve` with 0 problems). The two commits deployed after it change docs and the tracker only. Not label-checked: the other 14 places.
- Tracker: nothing in progress, no open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open, or first put real copies of the packages that will change in place of that worktree's links (done this run, works).
- The Stop hook asks to push `main` before the full check has passed: do not; push `main` to a `cd-` branch as a backup.
- `check-level-limits.mjs` takes no URL and needs a build (`npm run build`) first.

## Next steps
1. Take the lock.
2. **`plans/heart/mv-3-beat.md`**, its first half (`mv-3a`, the heart moves). Large: the plan says what to build first and look at.
3. Beside it, **`plans/whole-body/6s59-back-curve.md`** (the back is a straight board from the side). They share only `levels/levels.json`.
4. Third, if there is room: a small hippocampus step (vessels that branch as trees from the fissure instead of loose pieces, step 1 turned so that the beaded margin shows). Its plan is not written; what is wrong is in the loose ends.
5. Then the elbow and the nape (review 10, faults 4 and 3).
6. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `plans/performance/mobile-levels.md`).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: what is left on the solid hippocampus, the cord's step in width at the brainstem, the two vanished runs. Changed: the skin's budget, the valve's entries and bake time, the slice. For the owner, not questions that block: the phone checklist, and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
- `mitralValve`: 315k of 336k triangles, 15 of 16 draw calls, opens in 2.34 s on the phone setting, `data.bin` 1,504,861 bytes; bake about 45 s.
- `hippocampus`: 206k of 235k triangles, 44 of 45 calls, `data.bin` 850,561 bytes. `brain`: 247k of 255k, 13 of 14 calls.
- `body`: 161k of 162k triangles drawn, 31 of 33 calls, 369,907 of 409,600 bytes. The cord's largest turn: 2.5 degrees per cm (32.4 before).
- BodyExplorer chunk, gzip: 511.56 kB. A bake of all 18 levels: 164 s.
