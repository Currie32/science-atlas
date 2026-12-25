# Handoff: coordinator, 25 December 2026, night (the site opens on the body, fast; the legs)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-24d.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "Open in the body, but why does the brain and other levels have to be built in the browser? Why can't they be ready to go immediately? I'd like everything to feel as instant as possible." The start is done; now every level becomes a ready-made file, loaded before the visitor zooms. Then phones, then the body realism loop, then the chest organs.

## What this run did (three steps, one push, live)
- **`perf-2`**: the plain address opens on the body; the brain is placed without building the body's outline; the camera comes to rest at the bounds, so a phone no longer draws the brain for ever.
- **`perf-3`**: the inside of a neuron is made on first use, a stage at a time in idle moments from "A whole neuron" (`place.prepare`, `engine/instances.js`). Label points are committed data (`places/*.points.json`, checked by `places/points.test.js`).
- **`6s52`**: the legs' outline (thigh swings out and tapers, calf, one line to a slim ankle), the surveyed girths kept.
- A new plan, `plans/performance/perf-4-brain-package.md`, with the packed size already measured: 851 KB, no detail lost.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees, no unmerged branch (`cd-perf-2`, `cd-perf-3`, `cd-6s52` are on origin and merged).

## Current state
- Live: `4e94245`, Action run 51702195156 green, with its live check of every place. This handoff's commit changes docs only and does not deploy.
- Full check on `0ec29f8`: 1,124 tests, eslint, tracker, knowledge, build, and the labels of `body`, `brain`, `neuronCell`, `transport` pass. **Labels of `neuron` (14) and `mitochondrion` (4) fail.** The version live before this run (`169bc51`) gives the same 12 lines at 1100x820; it was not run at 1440x900, where `neuron` has 6 more lines, for the same three labels.
- Tracker queue (top): `perf-4`, `instant-levels`, `first-load`, `mobile-levels`. No open questions.

## Running right now
Nothing. The lock file is `free`.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- Compare load times only between runs made together.
- Merging a body step bakes a new package in the main checkout and deletes the old folder that other worktrees link to: bake again in those worktrees (`docs/LOOSE-ENDS.md`, Infra).

## Next steps
1. Take the lock.
2. **`perf-4`** (`plans/performance/perf-4-brain-package.md`): one builder. The brain must look the same: look at the before/after shots and the zoom from the body yourself.
3. Beside it, a small **neuron step**: tour step 2 of "A whole neuron" shows spines floating in the air, because the nearest dendrite is not drawn (`docs/LOOSE-ENDS.md`, Shots). Find out why first (level of detail, near plane, or only `detail=low`), then write its plan. It touches `places/neuron.js`, which `perf-4` leaves alone.
4. Then `instant-levels.md` step 3 (`neurons` and `neuron`, then `neuronCell`): it ends the 2.5 to 3 s freeze and the 8.5 to 10 s wait at the first visit to "Inside a neuron".
5. `first-load.md` step 4 (something to see at once): the wait is now a bare "Loading Body..." on an empty background.
6. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`).

## Loose ends and open questions
Added to `docs/LOOSE-ENDS.md`: the floating spines and the label failures; an outdated entry in `label-known.json`; the brain cropped on a phone; the wait at the first visit to "Inside a neuron"; the "Loading" note over the Look bar on a phone; bakes that break linked worktrees; the ankle's girth near its limit. Closed: the `/tracker` redirect (301 to `/tracker/` on the live host, 25 Dec). No questions for the owner.

## Measurements / reference numbers
Slow-phone setting, software rendering, middle of 3 runs, no real phone:
- `#body` can be turned: 21.80 to 12.38 s (`perf-2`, built together), then 12.24 to 8.03 s (`perf-3`, built together). Laptop 6.00 to 4.33 s, then 4.55 to 3.41 s.
- Live, plain address, 25 Dec: first frame 5.16 s, can be turned 6.67 s, 936 kB.
- First visit to "Inside a neuron": 5.8 to 6.4 s after 20 s on "A whole neuron" (before 5.5 to 6.4); 8.5 to 10.4 s with a click at once (before about 3).
- Body: 38,796 of 40,000 triangles, 395,609 of 409,600 bytes, `body.ebd7101950`.
