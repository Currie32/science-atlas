# Handoff: scheduled coordinator, 1 January 2027 (the back's curve, the hippocampus's vessels, the heart beats on its branch)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-31.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner's order (28 December): "Add to the top of the plan the mitral valve", then "make the hippocampus more relastic.. priority 2", then the levels on a phone. The body realism loop and the chest organs come after.

## What this run did (one push)
- **`6s59`, live:** from the side the back curves, with a hollow in the loin of 3.6 cm (1.5 before; men 4.1 to 4.3).
- **`hr-5`, live:** the hippocampus opens on its inner side, with the beaded margin in view; its vessels branch as trees; rounded ends.
- **`mv-3a`, not merged, on `origin/cd-mv-3a` (`018a0bba`):** the whole heart beats. Parts 1 (leaflets and cords) and 2a (wall, muscles, ring) are accepted; five workers. Part 2b is left.
- Plan written: `plans/whole-body/6s60-elbow.md`.

## Where things are
The integration checkout is the clone's root, on `main`. No worktrees. On origin: `cd-mv-3a` (open), `cd-6s59`, `cd-hr-5` (merged), `cd-run-0101` (this run's backup of `main`, older than `main`).

**The plan of `mv-3a` on the branch is newer than the one on `main`:** read `plans/heart/mv-3-beat.md` there, from "Next round 5", "Decided by the coordinator". The helper scripts and three grids are in `reports/mv-3a/` on the branch (its `README.md` says how to put them back); remove that folder when merging.

`scripts/new-step.sh` refuses a branch that exists. For `mv-3a`: `git fetch origin cd-mv-3a`, `git worktree add .claude/worktrees/cd-mv-3a cd-mv-3a`, then do by hand what the script does after that (the `node_modules` link, a link for each package folder, a copy of `.input-hashes.json`), and bake `mitralValve` there. First merge `main` into the branch: both changed `levels/levels.json`.

## Current state
- Live: `ab83b51f`, Action run 53126909296: green (1 January, 10:44 UTC), with its live check of every place.
- Full check on `cb0d7e4c` (1 January, 10:39 UTC): all 11 steps pass (1,478 tests, eslint, tracker, knowledge, build, limits of all 18 levels, phone layout, labels of `body`, `brain` and `hippocampus` with 0 problems). The one commit deployed after it changes the tracker only. Not label-checked: the other 15 places.
- On `cd-mv-3a`: 812 related tests and eslint pass at `dec3140d`. Not run there: labels, phone limits, the full check.
- Tracker: `mv-3a` in progress, no open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open, or first put real copies of the packages that will change in place of that worktree's links (done twice this run, works).
- The dev server on 5231 ends after two hours. Start one in the same command as the full check, which stops it after.
- A worker fills its context in about one part of a step: give each an order of work, and write what you decided under the plan's "Next round" heading before the next one starts.
- Pictures committed to a branch: small JPEGs, under 3 MB in all.

## Next steps
1. Take the lock.
2. **`mv-3a`, part 2b** (branch above): first the outline while it contracts (cause and figures are in the plan), then the leaflets' and cords' maths into the shader, then phone limits, labels, the page while it beats, the literature search, the words. Two workers, probably. Then merge.
3. Beside it, **`plans/whole-body/6s60-elbow.md`**. They share only `levels/levels.json`.
4. Then `mv-3b` (the tour, labels, cards; same plan), and the nape (review 10, fault 3; no plan yet).
5. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `plans/performance/mobile-levels.md`).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Closed: the cheaper steps are measured (`docs/DECISIONS.md`, 2026-12-31). Changed: the solid hippocampus, the skin's budget, the two-hour dev server. Added: step 1 of the hippocampus draws 51 calls. For the owner, not a question that blocks: the phone checklist.

## Measurements / reference numbers
- `body`: skin 41,036 of 43,000 triangles, package 369,981 of 409,600 bytes at 6s59. `hippocampus`: 205,574 of 235,000 triangles, 44 of 45 calls (steps 4 and 5), `data.bin` 849,991 bytes.
- `mitralValve` on the branch: `data.bin` about 1.69 MB (1,504,861 bytes on `main`; 0.35 MB more is allowed); moving the leaflets and cords takes 6 to 20 ms of script a frame in Node, before the glued vertices.
- BodyExplorer chunk, gzip: 512.83 kB. A bake of all 18 levels: 105 s; the full check: 17 minutes.
- Written to the workers' cache: 1.45 M tokens for the first seven workers of eight.
