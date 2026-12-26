# Handoff: scheduled coordinator, 26 December 2026, morning UTC (cheaper picking, memory comes back, the dendrite as a ready file)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-26.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." and "Some levels are too slow and basically unusable on mobile." Every level becomes a ready-made file, loaded before the visitor zooms; then phones; then the body realism loop; then the chest organs.

## What this run did (three steps, one push)
- **`mob-2`**: a ray (the camera's probe, a hover, a click, the label checks) tests atoms and instanced copies in blocks (`kit/rayblocks.js`, used by `kit/impostor.js` and `kit/raycast.js`), with the same hits as before.
- **`mob-3`**: old levels are let go after a visit (`engine/overlay.js`, `engine/camera.js`, `detail.removeProbe`), and the two 80 MB cross-fade targets exist only during a move (`engine/transitions.js`, `freeRT`, `warmTarget`).
- **`perf-9`**: "Dendrite" (`levels/dendrite/`, 50 kB) is a level package. Same picture.

15 of 17 levels are packages now. Left: `synapse`, `actionPotential`.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-mob-2`, `cd-mob-3`, `cd-perf-9`. No unfinished branch.

## Current state
- Live: `b5c54bf5`, pushed 26 Dec, 10:25 UTC; Action run 51934220987 was still running when this was written. This handoff's commits change docs only and do not deploy.
- Full check on `5079ecea` (26 Dec, 10:20 UTC): 14 of 16 steps pass (1,244 tests, eslint, tracker, knowledge, build, labels of `dendrite`, `synapse`, `actionPotential`, `neuronCell`, `transport`, `chromatin`, `nucleosome`, `dna` at both sizes). **`labels:nucleus` (14 problems) and `labels:mitochondrion` (4 lines, two labels) fail** at 1100x820, Alzheimer's layer, exactly as listed in `docs/LOOSE-ENDS.md` before this run, so it was pushed. The commit after `5079ecea` changes the tracker and the loose ends only. Not label-checked: `body`, `brain`, `hippocampus`, `neurons`, `neuron`, `membrane`, `ampa`.
- Tracker queue (top): `instant-levels`, `first-load`, `mobile-levels`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`. A dev server started at the beginning of a run stops after two hours: start a fresh one before the full check. A background command may not begin with `sleep` (a hook refuses it).
- `nucleus` and `mitochondrion` fail their label check for a known reason: compare with `docs/LOOSE-ENDS.md`.
- Whoever moves or grows an impostor sphere or an instanced copy must set `instanceMatrix.needsUpdate` (after `addUpdateRange` for each changed part, if parts are named), or picking uses old places (`kit/impostor.js`, header of `createImpostorSpheres`).

## Next steps
1. Take the lock.
2. **`mob-5`, the nucleosome follows a finger** (plan to write; `plans/performance/mobile-levels.md`, "Steps proposed after step 1", item 4): the swaying tails worked out on the processor every frame, and linker atoms built in the page.
3. **The last two packages**: `synapse` (73,330 welded vertices, 408,000 triangles, build 63 to 279 ms in Node, about 1.1 MB by a rough gzip, two layers), then `actionPotential` (14,954 welded vertices, 670,000 triangles drawn, about 170 kB). Both are moving scenes: geometry baked, motion in `runtime.js` (`plans/performance/instant-levels.md`, step 4). Two steps, not one. Then step 5 (loading ahead; the package asked for beside the script, which wins back the slower direct links).
4. `nucleus` textures freed on leaving (small; `docs/LOOSE-ENDS.md`), with any step that touches that level.
5. `mob-4`, a phone budget, after the owner has tried the checklist on a real phone.
6. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`).

## Loose ends and open questions
Added to `docs/LOOSE-ENDS.md`: the nucleosome's drag still over its target; textures left by `nucleus`; a geometry count that grows over a walk; the 1.4 s block from the synapse up to the dendrite; the dendrite level looks like a model (a realism fault, older). Changed: the slower direct links (also `#dendrite`); stale comments (also `places/dendrite.js`); the label failures of `nucleus` and `mitochondrion` seen again. Closed: none (the two memory holders and the probe were in `mobile-levels.md`, not in the list). For the owner, not a question that blocks: the phone checklist in `plans/performance/mobile-levels.md`, "Owner: what to try on a real phone".

## Measurements / reference numbers
Phone setting (412x915, processor 4 times slower), nothing drawn unless said, no real phone, before and after in the same hour:
- One probe in Node: `nucleosome` 22.4 to 0.3 ms, `neuronCell` 16.8 to 1.6, `dna` 9.6 to 0.4, `nucleus` 4.9 to 0.2.
- Finger drag, middle / 9 in 10 / longest frame: `nucleosome` 33/283/417 to 33/83/233 ms; `neuronCell` 17/67/67 to 17/17/17. Untouched for 6 s: long tasks 4 and 3 to none.
- Walk through all levels and back: typed arrays 237 MB after one lap and 369 after two, to 15 and 15. The tab's process 723 to 328 MB after two laps. No cross-fade target at rest.
- Making the targets at the first fade adds about 10 to 35 ms to the longest block of a move (0.17 to 0.22 s before).
- Synapse up to the dendrite (drawn, software): 2.00 and 2.05 to 1.44 and 1.42 s. `#dendrite` by its link: 2.83 and 2.96 to 3.38 and 3.33 s (slower).
- New package: `dendrite.99e3d18a45`; the others unchanged.
