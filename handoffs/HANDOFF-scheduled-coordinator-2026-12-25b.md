# Handoff: scheduled coordinator, 25 December 2026, early morning (the body at once; the brain a ready file)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-25.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "Open in the body, but why does the brain and other levels have to be built in the browser? Why can't they be ready to go immediately? I'd like everything to feel as instant as possible." Every level becomes a ready-made file, loaded before the visitor zooms. Then phones, then the body realism loop, then the chest organs.

## What this run did (three steps, one push)
- **`perf-4`**: the brain is a package (`levels/brain/`, 854 KB); `places/brain.js` is gone and the brain's and body's generators have left the page's script.
- **`perf-5`**: a still picture of the body (37.6 KB, our own render) is in the page from the first paint, in the same place as the live body, which fades in over it. A body step that changes the look must make it again: `levels/body/firstPicture.test.js` fails and names the command (even a comment changed in `levels/body/runtime.js` counts).
- **`near-1`**: "spines float in the air" was the camera's near plane cutting away the branch in front of it, on every device. Fixed in `engine/camera.js` with `nearestOf` (`nav.js`) and `nearest()` in `places/neuron.js`.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees here. `cd-perf-4`, `cd-perf-5`, `cd-near-1` are on origin and merged.

## Current state
- Live: `a1b61a3`, Action run 51724849245 green, with its live check of every place. This handoff's commits change docs only and do not deploy.
- Full check on `c50c234` (25 Dec, 04:05 UTC): 1,138 tests, eslint, tracker, knowledge, build, and the labels of `body`, `brain`, `hippocampus`, `neuron` and `neuronCell` at both sizes pass. **Labels of `synapse` fail**, not from this run: the version live before it (`55da22b`) gives the same 7 problems at 1440x900 and the same 2 at 1100x820 (a second run of `main` at 1100x820; the first had one more, the calcium label of step 8 in the Alzheimer's layer, which comes and goes). `mitochondrion` was not label-checked; its four step pictures did not change with `near-1`.
- Tracker queue (top): `instant-levels`, `first-load`, `mobile-levels`. No open questions.

## Running right now
Nothing from this run. **`perf-6` is being built in the owner's chat session** (message from that session, 25 Dec 03:42 UTC): "CA1 neurons" and "A whole neuron" as ready files, the first half of `plans/performance/instant-levels.md` step 3, on branch `cd-perf-6` (on origin), based on this run's three branches. It is not in `tracker.json` yet. Look at that branch and at the lock before starting anything on `neurons` or `neuron`, and do not build it twice.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`. Without it, it stops at once with exit code 0 when piped.
- A dev server started in the background stops after two hours: start it again before the full check of a long run.
- Compare load times only between runs made together.

## Next steps
1. Take the lock.
2. **`perf-6`**: see above. If its branch is finished, review and merge it (before/after shots, the zoom from the hippocampus down to a neuron); add it to the tracker. `places/neuron.js` has a new `nearest()` in what `build()` returns: the package's runtime must keep it, or step 2's branch disappears again (`kit/neuronMesh.test.js`).
3. Then `neuronCell` as a package (`plans/performance/instant-levels.md` step 3, second half): it ends the 2.5 to 3 s freeze and the 8.5 to 10 s wait at the first visit to "Inside a neuron".
4. A small **synapse label step**: 7 label problems at 1440x900 and 2 to 3 at 1100x820 that are not in the known list (`docs/LOOSE-ENDS.md`, Shots).
5. `instant-levels.md` step 4 (`dendrite`, `synapse`, `actionPotential`, `membrane`, `ampa`), then step 5 (loading ahead, with the tree for picking built then too).
6. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`).

## Loose ends and open questions
Added to `docs/LOOSE-ENDS.md`: the live time to turnable; the tree for picking built on arrival (0.62 s, phone setting); the first picture seen in Chrome only; the scale bar under the Layer bar on a phone at the nucleus; thin things off the camera's rays in places without `nearest()`; the mitochondrion's Alzheimer's labels; the synapse's labels. Closed: the floating spines (`near-1`), the "Loading" note over the Look bar (`perf-5`), the outdated `neuronCell` entry of `label-known.json` (`near-1`). No questions for the owner.

## Measurements / reference numbers
Local production builds, software rendering, middle of 3 runs, no real phone:
- The body on screen (`perf-5`): phone setting 6.84 to 0.65 s, laptop 4.00 to 0.46 s. It can be turned at 7.3 to 8.0 s (phone; `main` 7.0 to 8.7 s) and 4.02 s (laptop; 4.16 s): no real change.
- The zoom from the body to the brain after a rest (`perf-4`): phone 8.5 to 0.7 s, laptop 4.3 to 0.6 s. `#brain` opened directly, phone, can be turned: 25.49 to 18.89 s.
- Live, plain address, phone setting, 25 Dec 04:33 UTC: the body on screen 0.87 s, first live frame 5.59 s, can be turned **8.12 s** (8.56, 7.88, 8.12), 1,837 kB (875 kB of it the brain, loaded ahead). The night before: 5.16 and 6.67 s, 936 kB. Not runs made together, so the 1.5 s may be the machine; or it is the brain made ready ahead while the page settles (`docs/LOOSE-ENDS.md`, Infra).
- Body: 38,796 of 40,000 triangles, 395,609 of 409,600 bytes, `body.ebd7101950`; brain `brain.b5204b22b1`.
