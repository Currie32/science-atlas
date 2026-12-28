# Handoff: scheduled coordinator, 28 December 2026, morning UTC (16 of 17 levels under 4 s in the phone test, a limit per level, whole-body review 9)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-27b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." and "Some levels are too slow and basically unusable on mobile." `mobile-levels` is the top of the queue and nearly finished; then the body realism loop; then the chest organs.

## What this run did (three steps, one push)
- **`perf-16`**: the branches of the neuron are sent as lines and swept by the decode worker (`levels/branchSweep.js`, codec `branch`; `kit/neuronMesh.js` builds through the same code). `neuronCell` 2.47 to 1.86 MB, `neuron` 1.07 to 0.46 MB.
- **`mob-9`**: the nucleosome's empty sphere stores (about 1.3 million places) are made without a loop per sphere (`kit/impostor.js`, `blank: true`; flat colours).
- **`mob-10`**: `scripts/check-level-limits.mjs` and `scripts/level-limits.json`: triangles, draw calls, open time and longest block of all 17 levels, in every full check (`limits`, about 5 minutes); `check-phone.mjs` runs there too for the places of `--only` (`phone`). `docs/CHECKS.md` 11b.
- **Whole-body review 9** and four step plans from it (`plans/whole-body/realism-loop.md`).

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-perf-16`, `cd-mob-9`, `cd-mob-10`. No unfinished branch.

## Current state
- Live: `fcd104e6`, Action run 52277062836: green (28 Dec, 10:38 UTC), with its live check of every place.
- Full check on `cc064c09` (28 Dec, 10:34 UTC): all 12 steps pass (1,396 tests, eslint, tracker, knowledge, build, limits of all 17 levels, phone and labels of `neuron`, `neuronCell`, `nucleosome`, `dna`, 0 problems). The commit deployed after it changes the tracker only; the ones after that are Markdown only. Not label-checked in this run: the other 13 places (their code did not change).
- Tracker queue (top): `mobile-levels`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open (`docs/LOOSE-ENDS.md`).
- A review or a step that shoots from the main checkout's server is disturbed by a merge there (the page reloads). In this run the review got a frozen worktree with a server of its own (`scripts/new-step.sh review9-frozen 5241`, removed afterwards); start the next review that way.
- A job that waits for the heavy lock inside `gtimeout 1500` can end with 124 during a full check without having run: give it 5400.

## Next steps
1. Take the lock.
2. **The body** (four plans ready, none in `tracker.json` yet: add those you start to the queue before `p6-e`, in the run's own commits). No body step has been built since 24 December, so take these first:
   - `plans/whole-body/6s53-shoulder-back.md` (the worst fault: a trench up to 6.5 cm deep between the blade and the arm, seen from behind);
   - `plans/whole-body/6s56-eye-tint.md` beside it (shader only: the brown eyeballs in the look every visitor sees);
   - then `6s54-buttocks.md`, then `6s55-knee-front.md`, one after the other (they change the same files and the skin's scan).
   Before the first one: about 1,200 triangles are left under the skin's cap of 40,000.
3. **`mobile-levels`**: `neuronCell` from 4.4 s to under 4 s (fewer shader variants in its first frame, or compiled while the file is on its way; `plans/performance/mobile-levels.md`, "Next"; the shader list is in `perf-16-branches-as-lines.md`). Then lower its limit in `scripts/level-limits.json`.
4. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `mobile-levels.md`).
5. Also waiting: "Dendrite" and "Synapse" look like models, not tissue.

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: the nucleosome's 105 MB of instance buffers in its first frame; the timed limits can hide a slowdown on a busy machine. Changed: what is left of `neuronCell` (4.4 s), the neuron's outside sent twice (now at most 0.46 MB), the phone check is part of the full check, the skin's budget. For the owner, not questions that block: the phone checklist, and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
Phone setting (412x915, processor 4 times slower, 9 Mbit/s), nothing drawn, opened by the link, cloud machine, no real phone, middle of 3 runs, before and after in the same hour.
- `neuronCell` 4.93 to 4.39 s; `neuron` 2.95 to 2.77 s; `nucleosome` 4.27 to 3.36 s (its longest block 1.44 to 0.75 s); `dna` 2.25 to 2.16 s.
- Merged code, one run each, scaled by the limits script: `neuronCell` 4.44, `neuron` 2.51, `nucleosome` 3.24, `chromatin` 2.60, `dna` 2.04 s.
- Memory, body to nucleosome to body: 11.4, 137.3, 11.6 MB of arrays.
- The page's script (`BodyExplorer`): 502.7 kB gzipped (500.9 before).
