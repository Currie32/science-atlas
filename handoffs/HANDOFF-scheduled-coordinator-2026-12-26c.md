# Handoff: scheduled coordinator, 26 December 2026, evening UTC (all 17 levels are ready files; the nucleosome under a finger)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-26b.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." and "Some levels are too slow and basically unusable on mobile." Every level a ready-made file (**done with this run**), loaded before the visitor zooms (next); then phones; then the body realism loop; then the chest organs.

## What this run did (three steps, one push)
- **`perf-10`**: "Synapse" (`levels/synapse/`, 749 kB, two layers) is a level package. Same picture. The name "Dendritic dendritic spine" is now "Dendritic spine".
- **`perf-11`**: "Action potential" (`levels/actionPotential/`, 185 kB) is a level package, with the solved Hodgkin-Huxley cable in it, bit for bit; the page no longer solves it. `model.js` there also feeds the "How the model works" panel. Same picture.
- **`mob-5`**: the tails of the neighbour nucleosomes sway in the shader (`kit/impostor.js`, option `sway`), linker atoms are made in the worker (`levels/nucleosome/linkGen.js`, `levels/genWorker.js`), copies arriving at once are filled 34 a frame. Its targets are **partly** met (below).

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-mob-5`, `cd-perf-10`, `cd-perf-11`. No unfinished branch.

## Current state
- Live: pushed as `691cad75`; Action run 52026042852 was still running when this was written (check it first). This handoff's commits change docs only and do not deploy.
- Full check on `afe10198` (26 Dec, 23:35 UTC): all 9 steps pass (1,286 tests, eslint, tracker, knowledge, build, labels of `synapse`, `actionPotential`, `nucleosome` at both sizes, 0 problems). The commit after it changes the tracker only. Not label-checked in this run: the other 14 places; `nucleus` and `mitochondrion` have known label failures (`docs/LOOSE-ENDS.md`).
- Tracker queue (top): `instant-levels`, `first-load`, `mobile-levels`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`. A dev server started at the beginning of a run stops after two hours: start a fresh one before the full check. A background command may not begin with `sleep` (a hook refuses it).
- No level is built in the page any more: `places/index.js` only registers packages. Tests that need a level with a `build` of its own make one up.
- A part's id in `src/knowledge/parts/` may have capitals after the first letter (`check.js`).
- A swaying impostor set: matrices and `positions` hold the resting place; `centre(i, t, out)` says where a sphere is drawn. The formula stands twice in `kit/impostor.js` (shader text and `swayOffset`): change both.

## Next steps
1. Take the lock.
2. **Step 5 of `plans/performance/instant-levels.md`** (plan to write, one or two small steps): loading ahead for the whole way down; the package asked for beside the script when a level is opened by its own link (`#neurons`, `#neuron` and `#dendrite` got slower there); the picking tree built while loading ahead (0.6 s for the brain); nothing ahead of time when the browser asks to save data. Then step 6, a check that no level has a `build` in the page and a size limit per package.
3. **`mob-6`, the rest of the nucleosome's drag** (plan to write; `plans/performance/mobile-levels.md`, item 4): keep a copy in atom form until it is clearly farther, at most one tile a frame, `boundsFromReady` kept until the tiles change; and a way for a level to ask the engine for a frame while the motion is paused.
4. A small clean-up: the engine's unused `prepare` support, `somaStages`, stale comments, the `nucleus` textures freed on leaving (all in `docs/LOOSE-ENDS.md`).
5. `mob-4`, a phone budget, after the owner has tried the checklist on a real phone.
6. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`). Also waiting: the realism faults of "Dendrite" and "Synapse", which look like models.

## Loose ends and open questions
Added to `docs/LOOSE-ENDS.md`: the first visit to the action potential in software drawing (slower, cause not proved); a linker that stays a tube while the motion is paused; the synapse looks like a model, with two small faults close up; the action potential's "rise" close-up; a stale row in `docs/CHECKS.md` 7b. Changed: the nucleosome's drag. Closed: none. For the owner, not a question that blocks: the phone checklist in `plans/performance/mobile-levels.md`, "Owner: what to try on a real phone", and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
Phone setting (412x915, processor 4 times slower), no real phone, before and after in the same hour:
- To the synapse, drawn (software), after 20 s of rest: from the dendrite 3.97 and 4.10 to 1.60 and 1.53 s; from the membrane 3.82 and 4.19 to 1.43 and 1.43 s. By its own link, first frame: 5.8 to 6.0 to 5.6 to 5.8 s.
- Synapse to the action potential: nothing drawn 1.44 to 1.58 to 0.67 to 0.68 s; the click held the page 0.8 to 1.45 s, now 0.01 s; drawn (software), first visit 2.1 to 2.2 to 3.0 to 3.3 s (**slower**), second visit 2.4 to 2.6 to 1.5 to 1.75 s.
- `nucleosome`, finger drag, nothing drawn, middle / 9 in 10 / longest, six runs: 50 to 67 / 167 to 333 / 400 to 550 to 17 to 33 / 50 to 100 / 100 to 167 ms (targets 33 for 9 in 10, 100 for the longest: not met in every run). Opening 11.2 to 13.2 to 6.1 s (target 4). The "before" numbers of this hour were higher than those of the morning (83 and 233 ms): compare only within the hour.
- The page's script (`BodyExplorer`): 496.6 kB gzipped (about 508 to 511 before).
- New packages: `synapse.1de72f29bf`, `actionPotential.a36b259037`; the other 15 unchanged.
