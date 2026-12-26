# Handoff: scheduled coordinator, 26 December 2026, early morning UTC (three more levels as ready files; every level measured for phones)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-25c.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." and "Some levels are too slow and basically unusable on mobile." Every level becomes a ready-made file, loaded before the visitor zooms; then phones; then the body realism loop; then the chest organs.

## What this run did (three steps, one push)
- **`perf-7`**: "The cell membrane" (`levels/membrane/`, 188 kB) and "AMPA receptor" (`levels/ampa/`, 99 kB) are level packages. Same picture.
- **`perf-8`**: "Inside a neuron" (`levels/neuronCell/`, 2.6 MB, the largest) is a level package. Same picture. What makes the inside of the cell is now in `kit/cells/ca1Inside.js`; the bakes of its children import it from there.
- **`mob-1`**: all 17 levels measured at a phone setting with the new `scripts/perf-levels.mjs`; table, ranking, causes, targets and a checklist for the owner's phone in `plans/performance/mobile-levels.md`.

14 of 17 levels are packages now. Left: `dendrite`, `synapse`, `actionPotential`.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-perf-7`, `cd-perf-8`, `cd-mob-1`. No unfinished branch.

## Current state
- Live: `3f97e384`, Action run 51897635082 (its live check was still running when this line was written; see the last commit of this file). This handoff's commits change docs only and do not deploy.
- Full check on `557b74b2` (26 Dec, 04:32 UTC): 12 of 13 steps pass (1,215 tests, eslint, tracker, knowledge, build, labels of `synapse`, `membrane`, `ampa`, `neuron`, `neuronCell`, `transport` at both sizes). **`labels:nucleus` fails** with 14 problems at 1100x820, Alzheimer's layer. The same 14 were there on `26ac9347`, the version live before this run, so it was pushed; it is in `docs/LOOSE-ENDS.md`. The commits after `557b74b2` change the tracker and the loose ends only. Not label-checked: `mitochondrion` (known failure), `chromatin`; their packages did not change.
- Tracker queue (top): `instant-levels`, `first-load`, `mobile-levels`. No open questions. The summary of `instant-levels` still says nine levels are built in the browser: correct it (three) in the next run's own push.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says; commit locally to keep it quiet.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`.
- Leaving out `nucleus` and `mitochondrion` from `--only` is right when neither changed; if one did, compare its failures with those in `docs/LOOSE-ENDS.md`.
- Two steps that both make packages conflict in `levels/index.js`, `scripts/baseline-lib.mjs`, `SPEC.md`, `docs/PLACES.md` and `instant-levels.md`: keep both sides, then bake and see that `levels/levels.json` does not change.

## Next steps
1. Take the lock.
2. **`mob-2`, the free camera's probe** (plan to write; `plans/performance/mobile-levels.md`, "Steps proposed after step 1"). `probe()` in `engine/freecam.js` casts five rays at every part of the level, every 100 ms while moving and every 1.5 s at rest; on `nucleosome` each ray tests every sphere. Same answer, much cheaper. Check with `perf-levels.mjs --drag`: 9 frames in 10 under 33 ms.
3. **`mob-3`, memory comes back** (plan to write; same section): the click listener in `engine/overlay.js` `updateLabels` keeps each level's first scene, and the probe `levels/nucleosome/runtime.js` gives to `engine/detail.js` is never removed (both must go; one alone wins nothing), and the 80 MB cross-fade targets. Check with `--walk`: under 50 MB of arrays at the end. Touches other files than `mob-2`, so the two can run side by side.
4. **The last three packages**: `dendrite`, then `synapse` and `actionPotential` (`plans/performance/instant-levels.md`, step 4), then step 5 (loading ahead; the package asked for beside the script).
5. `mob-4`, a phone budget, after the owner has tried the checklist on a real phone.
6. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`).

## Loose ends and open questions
Added to `docs/LOOSE-ENDS.md`: `nucleus` labels in the Alzheimer's layer; microtubules that run through the mitochondria in "Inside a neuron" (a realism fault, older); the AMPA receptor's text that says "enlarged"; the membrane's water that jumps at the loop's end; the neuron's outside sent twice; code nothing uses after `perf-8`; on a phone, the "Up to ..." button behind the bottom bar and two tour views with little in them. Changed: "Inside a neuron" clicked at once (faster, still "Loading"). Closed: none. For the owner, not a question that blocks: the phone checklist in `plans/performance/mobile-levels.md`, "Owner: what to try on a real phone".

## Measurements / reference numbers
Phone setting (412x915, processor 4 times slower, 9 Mbit/s), software rendering, no real phone, before and after in the same hour:
- "A whole neuron" to "Inside a neuron" after 20 s of rest: 2.22 and 2.11 to 1.08 and 1.28 s; longest block 1.56 and 1.49 to 0.74 and 0.76 s. Clicked at once: 5.4 to 5.7 to 4.0 to 4.4 s in 17 of 20 runs, 5.9 to 6.1 s in 3.
- Synapse to membrane or AMPA receptor after 20 s: 0.86 to 0.93 to 0.66 to 0.68 s; the longest block stays at about 0.4 s.
- The page's script (`BodyExplorer`, gzip): 562 to 509 kB.
- Worst for phones: `nucleosome` (opens in 8.7 to 9.3 s with nothing drawn; 1 dragged frame in 10 takes 267 ms or more). Walking all levels and back leaves 237 MB of arrays (10 at the start). `mob-1`'s row for `neuronCell`, `membrane` and `ampa` is from before their packages.
- New packages: `membrane.3cf7679e10`, `ampa.dae80aa2c7`, `neuronCell.f99831c9d9`; the others unchanged.
