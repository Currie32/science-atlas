# Handoff: scheduled coordinator, 27 December 2026, evening UTC (smaller files, trees off the page, the page fits a phone)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-27.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." and "Some levels are too slow and basically unusable on mobile." `first-load` and `instant-levels` are finished and off the queue. `mobile-levels` is the top of the queue; then the body realism loop; then the chest organs.

## What this run did (three planned steps and one small repair, one push)
- **`perf-14`**: a level's picking trees are made in a worker (`levels/treeWorker.js`, `kit/raycast.js` `shareTree`); the camera's probe waits for them, a click does not.
- **`perf-15`**: one position grid per mesh (`levels/grid.js`), and tubes sent as centre lines and swept by the decoder (`levels/sweep.js`, codec `tube`, `FORMAT` 2). The hippocampus file went from 2.12 to 1.03 MB.
- **`mob-7`**: on a phone the page's top boxes are one grid, every default view lies inside its bounds (`NAV.holdPose`), zoom buttons keep clear; `scripts/check-phone.mjs`. A level that is a patch of something endless says `fills: true` (`labels.js` `defaultPose`): chromatin and the action potential.
- **`mob-8`** (made by the coordinator, found while reviewing perf-14): the nucleosome's scene stayed in memory for the whole visit, because a setter on one attribute was kept in V8's shared hidden classes. It now sits on a class (`kit/impostor.js` `SphereMatrices`). Do not put an accessor that closes over a scene on a single three.js object.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-perf-14`, `cd-perf-15`, `cd-mob-7`, `cd-mob-8`. No unfinished branch.

## Current state
- Live: `c06af620`, Action run 52189921413: green, with its live check of every place.
- Full check on `5ae52d94` (27 Dec, 23:43 UTC): all 13 steps pass (1,367 tests, eslint, tracker, knowledge, build, labels of `body`, `brain`, `hippocampus`, `neuronCell`, `synapse`, `chromatin`, `actionPotential` at both sizes, 0 problems), and `check-phone.mjs` on all 17 levels at 412x915 and 360x740: no problems. The commit after it changes the tracker only. Not label-checked at 1440x900 and 1100x820: the other 10 places (`nucleus` and `mitochondrion` have known failures).
- Tracker queue (top): `mobile-levels`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push of `main`, whatever the Stop hook says; work can be kept safe meanwhile with `git push origin main:<a merged step branch>`.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`. A dev server stops after two hours: start it when it is needed. A script that starts `npx vite` in the background must kill the listener on the port, not `$!` (that is only the wrapper).
- **Do not bake in the main checkout while a step's worktree is open**: it deletes the packages the worktree links to (it happened in this run).

## Next steps
1. Take the lock.
2. **`mobile-levels`** (`plans/performance/mobile-levels.md`, "Next, in this order"): (a) `neuronCell` under 4 s: its branch tubes and those of `neuron` as lines swept by the decoder (about 0.56 MB less each; the rule of `kit/neuronMesh.js` `addTube` is harder than a plain tube), then the shaders of its first frame (0.8 s); (b) `nucleosome` under 4 s: one block of 1.7 s in its first build; (c) a limit per level in the full check (step 4 there), with `check-phone.mjs` run beside it.
3. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in that plan).
4. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`); no body step for three days now. Also waiting: "Dendrite" and "Synapse" look like models, not tissue.

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: workers and the phone setting; what is left of `neuronCell`; a phone on its side; three small page faults in tours; the nucleosome's "DNA" button outside the default view; the "capillary" label of "CA1 neurons". Closed: the brain cropped on a phone, "Up to ..." behind the tour buttons, the scale bar under the bars, labels over the brain's "Hippocampus ›" (all `d9ab31e2`), the 0.3 s tree of "Inside a neuron" (`cbe09661`), perf-12 and the body's turnable time not measured live (measured, `plans/performance/first-load.md`, "Closed"). For the owner, not a question that blocks: the phone checklist, and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
Phone setting (412x915, processor 4 times slower, 9 Mbit/s), cloud machine, no real phone, opened by the link, middle of 3 runs.
- Live site after this deploy, nothing drawn, can be turned: `hippocampus` **3.41 s**, `neuronCell` **5.06 s**. The morning's build, measured locally at the start of this run (one run each): 4.8 and 6.2 s.
- Live site before this deploy, drawn, plain address: body on screen 0.91 s, can be turned 7.26 s.
- Memory, body to nucleosome to body: 14, 145, 14 MB of arrays (149 at the end before `mob-8`). The whole walk (`perf-levels.mjs --walk`) was not run again after `mob-8`.
- The page's script (`BodyExplorer`): 500.9 kB gzipped (497.6 before). Largest package: `neuronCell`, 2.53 MB with its manifest.
