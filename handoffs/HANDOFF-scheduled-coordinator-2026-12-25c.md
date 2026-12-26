# Handoff: scheduled coordinator, 25 December 2026, evening (two neuron levels as ready files; the glow; the synapse's labels)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-25b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." Every level becomes a ready-made file, loaded before the visitor zooms. Then phones, then the body realism loop, then the chest organs.

## What this run did (three steps, one push)
The run before this one took the lock at 04:35 UTC, pushed its last branch at 06:58 and never released the lock or wrote a handoff. Four steps were built on its branches (`mob-1` only in part). This run took over the lock (15.5 hours old), reviewed three and merged them:
- **`perf-6`**: "CA1 neurons" (`levels/neurons/`, 135 kB) and "A whole neuron" (`levels/neuron/`, 1,120 kB) are level packages. Same picture as before.
- **`syn-labels`**: every label of the synapse's steps points at something in view; `scripts/label-known.json` has no entries left.
- **`glow-1`**: a child place's glow shows only while the child is too small to see (`engine/marker.js`). The brain's folds and the cell's nucleus are no longer washed out. Three texts told the reader to zoom into a marker that no longer glows; they now name the button (`levels/brain/bake.js`, `levels/neurons/bake.js`, `places/dendrite.js`).

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-perf-6`, `cd-syn-labels`, `cd-glow-1`. On origin and **not** merged: `cd-mob-1`, `cd-perf-7` (below).

## Current state
- Live: `8f383aca`, Action run 51845690664 green, with its live check of every place. This handoff's commits change docs only and do not deploy.
- Full check on `44cf3285` (25 Dec, 20:45 UTC): all 14 steps pass: 1,164 tests, eslint, tracker, knowledge, build, and the labels of `body`, `brain`, `hippocampus`, `neurons`, `neuron`, `neuronCell`, `dendrite` and `synapse` at both sizes. The commit after it moves the tracker only. The glow's rule holds on every level; `nucleus`, `chromatin`, `nucleosome` and the levels under the synapse were not label-checked.
- Tracker queue (top): `instant-levels`, `first-load`, `mobile-levels`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`.
- Compare load times only between runs made together.
- `scripts/new-step.sh` makes a branch from `main`. To go on with a branch that is only on origin, add the worktree by hand (`docs/WORKFLOW.md`, "Creating a worktree") from `origin/cd-<step>`.

## Next steps
1. Take the lock.
2. **`mob-1`** (`cd-mob-1`, plan `plans/performance/mob-1-measure-levels.md` on that branch): `scripts/perf-levels.mjs`, `perf-lib.mjs` and their tests are written and pushed; not reviewed. Nothing is measured in its docs yet: missing are the table of all 17 levels, the ranking, the owner's checklist for a real phone, the targets (`mobile-levels.md`) and the line in `docs/CHECKS.md`. Merge `main` into it first, so that the numbers include `perf-6`. Not in `tracker.json` yet.
3. **`perf-7`** (`cd-perf-7`): only a plan, the membrane and the AMPA receptor as packages (`plans/performance/perf-7-membrane-ampa-packages.md` on that branch). Its base is `cd-perf-6`, now in `main`: take the plan file and start from `main`.
4. **`neuronCell` as a package** (`plans/performance/instant-levels.md`, step 3, second half; no plan written). It is the last long freeze on the way down: 1.5 s after a rest, phone setting.
5. The rest of step 4 (`dendrite`, `synapse`, `actionPotential`), then step 5 (loading ahead; the package asked for beside the script, which also wins back the slower direct links).
6. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`).

## Loose ends and open questions
Added to `docs/LOOSE-ENDS.md`: the brain's "Hippocampus ›" button mostly covered by a label at 1100x820 (older than this run); direct links to the two neuron levels slower on the phone setting; the scheduled prompt's 3 hours against the docs' 12. Changed: the phone's scale bar (also at a whole neuron). Closed: the synapse's labels (`syn-labels`); in the realism loop, the glow at the brain (`glow-1`). No questions for the owner.

## Measurements / reference numbers
Local production builds, phone setting, before (`ad25d627`) and after in the same ten minutes; the table is in `plans/performance/first-load.md`, "Step perf-6". Software rendering, no real phone, laptop setting not measured.
- Zoom from "CA1 neurons" to "A whole neuron" after 20 s of rest: 1.8 and 1.7 to 0.7 and 0.6 s. To "Inside a neuron": no real change (2.0 to 2.1 s).
- Opened by a link, can be turned: `#neurons` 2.97 to 3.52 s, `#neuron` 3.61 to 4.39 s (slower).
- Packages: `neurons.8543628814`, `neuron.3e90caf4cd`; the others unchanged.
