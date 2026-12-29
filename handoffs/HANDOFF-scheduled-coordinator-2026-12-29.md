# Handoff: scheduled coordinator, 29 December 2026, morning UTC (hippocampus slice, "Inside a neuron" on a phone, mitral valve unfinished)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-28b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner's order (28 December): "Add to the top of the plan the mitral valve", then "make the hippocampus more relastic.. priority 2", then the levels on a phone. The body realism loop and the chest organs come after.

## What this run did (three steps, one push)
- **`hr-1`, live**: the hippocampus slice has CA1's layers as measured in people (cell-body layer 0.29 to about 1.13 mm, loosely spread cells), natural borders, no bands that stop dead, no blank areas.
- **`perf-17`, live**: "Inside a neuron" opens in 3.7 s on the phone setting (4.55 before). A level opened by a link gets its shaders compiled while its file loads (`engine/stage.js`; a runtime opts in with `standIns()`).
- **`mv-1`, not merged**: the mitral valve, two rounds, on the branch `cd-mv-1`. Real from a distance and from the atrium, sizes from six verified sources. Close up it is below the realism bar (where the cords join the leaflet, the fold at the commissure, the muscle tips).
- Brought onto `main` from side branches: the owner's hippocampus request (`claude/optimistic-mayer-uz5sts`) and `plans/PLAN-ca1-tissue.md` with its queue item `ca1-tissue` (`claude/exciting-lamport-dlabc7`). Nothing else is on those branches.

## Where things are
The integration checkout is the clone's root, on `main`. No worktrees. On origin: `cd-mv-1` (**unfinished, not merged**, at `2312f45`), `cd-hr-1` (merged, moved forward to this run's merges as a backup), `cd-perf-17` (merged).

## Current state
- Live: `72c87ce5`, Action run 52500130150: green (29 Dec, 10:26 UTC), with its live check of every place.
- Full check on `08692612` (29 Dec, 10:07 to 10:23 UTC): all 11 steps pass (1,411 tests, eslint, tracker, knowledge, build, limits of all 17 levels, phone layout, labels of `hippocampus`, `neurons`, `neuronCell` with 0 problems). The four browser steps passed on a rerun: the dev server had reached its time limit in the first one. The commit deployed after it changes the tracker only. Not label-checked: the other 14 places.
- Tracker: `mv-1` in progress; no open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open (`docs/LOOSE-ENDS.md`).
- The Stop hook asks to push `main` before the full check has passed: do not; push the merges to a `cd-` branch as a backup.

## Next steps
1. Take the lock.
2. **`plans/heart/mv-1c-relief.md`**: the valve's third round, on `cd-mv-1`. The cords become relief of the leaflet's own mesh instead of ribbons laid on it. One strut arrival first, looked at, before the rest. Then review, merge (detached, reached by `#mitralValve` only), and `mv-2` (the opened wall round it; plan to write from `plans/heart/PLAN-mitral-valve.md`).
3. Beside it, **`plans/hippocampus/hr-2-close-up.md`** (ready; shares no files with the valve except `levels/levels.json`): the highlight that hides CA1's cells, the white glare, cells and fibres close up.
4. Third, if there is room: **`plans/whole-body/6s55-knee-front.md`** (ready since 28 December; its table is measured again first), then whole-body review 10.
5. The skin's triangles: 914 left under the cap of 40,000; the outline of the shoulders and arms needs more (review 9, fault 5).
6. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `plans/performance/mobile-levels.md`).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: what hr-1 left in the slice, its unsourced strata, the dev server's time limit in a full check. Changed: "Inside a neuron" on the phone setting. For the owner, not questions that block: the phone checklist, and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
- CA1 at `u` 0.3, mm: alveus 0.34, oriens 0.06, pyramidale 1.14, radiatum 0.64, lacunosum-moleculare 0.74. `hippocampus` package 954 kB (was 1,027).
- `neuronCell`, phone setting, production builds in turn, 3 runs: 4.34, 4.55, 4.57 s before; 4.02, 3.73, 3.68 after. Programs in the first frame 26 to 22, none new in it.
- `cd-mv-1`: 218,202 triangles, 981.6 KB of 1 MB, 9 draw calls, 2.34 s on the phone setting.
