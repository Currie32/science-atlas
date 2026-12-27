# Handoff: scheduled coordinator, 27 December 2026, morning UTC (levels ready before you zoom; the nucleosome follows a finger)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-26c.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "I'd like everything to feel as instant as possible." and "Some levels are too slow and basically unusable on mobile." All six steps of `plans/performance/instant-levels.md` are done with this run. Then phones; then the body realism loop; then the chest organs.

## What this run did (three steps, one push)
- **`perf-12`**: a script in the page's head asks for the opened level's `manifest.json` and `data.bin` (and in a build its script chunks) at once; `levels/loader.js` takes them (`scripts/level-ahead-plugin.mjs`).
- **`perf-13`**: the neighbours are made ready one after another, likeliest first, with their picking trees; nothing is downloaded ahead with "save data"; the engine's `prepare` support is gone; `levels/packages.test.js` keeps every level a package and under a size limit.
- **`mob-6`**: the nucleosome's copies and tiles hold their form until another is clearly nearer; `build` gets `redraw` (asks the engine for a frame); the nucleus frees its three textures.

## Where things are
The integration checkout is the clone's root, on `main`. No other worktrees. On origin and merged: `cd-perf-12`, `cd-perf-13`, `cd-mob-6`. No unfinished branch.

## Current state
- Live: `56cbc901`, Action run 52088420946: still running when this was written; see the next commit to this file.
- Full check on `fe7927dc` (27 Dec, 09:30 UTC): all 11 steps pass (1,340 tests, eslint, tracker, knowledge, build, labels of `body`, `brain`, `neuron`, `neuronCell`, `nucleosome` at both sizes, 0 problems). The commit after it changes the tracker only. Not label-checked: the other 12 places. `nucleus` was touched (only how it frees textures) and left out because it has 14 known label failures.
- Tracker queue (top): `instant-levels` (done, still to be moved), `first-load`, `mobile-levels`. No open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- `check:explorer` needs the server's address: `--browser http://127.0.0.1:5231 --only=...`. A dev server started at the beginning of a run stops after two hours: start a fresh one before the full check. A background command may not begin with `sleep`.
- A level that outgrows its limit in `levels/packages.test.js` says why in its step's plan and moves its number there.
- In the nucleosome the holding rules start only after the visitor has moved; a fresh arrival is nearest first. Compare pictures from a fresh arrival.

## Next steps
1. Take the lock.
2. Move `instant-levels` from the queue to `tracker-done.json` in the same commit as other work (the script refuses a queue item: see `docs/LOOSE-ENDS.md`), never as a push of its own: it deploys.
3. **`first-load`** (`plans/performance/first-load.md`): read what is left of it. Measure the live site with `scripts/perf-load.mjs` (phone setting) now that the files come beside the script. If only small things are left, close the item.
4. **`mobile-levels`** (`plans/performance/mobile-levels.md`): `neuronCell` opens in about 7 s and `hippocampus` in 5.6 s with nothing drawn (step 1's figures, before perf-8 and perf-12: measure again first; target 4 s). `mob-4`, a phone budget, waits for the owner's try on a real phone. Step 4 there, a limit per level in the full check, can be planned now.
5. The body: whole-body review 9 when a run has time (`plans/whole-body/realism-loop.md`). Also waiting: the realism faults of "Dendrite" and "Synapse", which look like models.

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: the uneven edge of the nucleosome's chain after moving; one slow arrival frame there; the 0.3 s picking tree of "Inside a neuron"; a download ahead that is not stopped; perf-12 not measured on the live site; `tracker:step` and queue items. Closed: the unused `prepare` and `somaStages`, the stale linker while paused, the nucleus's textures (all `3c71686c` and `fe7927dc`), the first ray's block on arrival (`fe7927dc`), levels opened by a link being slower (`95140769`), the nucleosome's drag (`3c71686c`). For the owner, not a question that blocks: the phone checklist in `plans/performance/mobile-levels.md`, "Owner: what to try on a real phone", and the scheduled task's prompt still says 3 hours where the docs say 12.

## Measurements / reference numbers
Phone setting (412x915, processor 4 times slower), cloud machine, no real phone, production builds, before and after in the same hour; reported by the steps' agents:
- Opened by a link, can be turned: `neurons` 4.04 to 3.09 s, `neuron` 4.84 to 3.71, `dendrite` 3.61 to 2.73, `hippocampus` 16.5 to 15.8 (software drawing), `body` 6.6 to 5.7 with a spread of about 30 %, so only "not worse".
- After 20 s of rest, nothing drawn: the block at arrival, brain 280 and 226 to 62 and 59 ms, `neuronCell` 617 and 651 to 155 and 147 ms. Arrival times unchanged (about 0.58 s).
- `nucleosome`, finger drag, nothing drawn, middle / 9 in 10 / longest: 17 / 33 / 50 to 67 before, 17 / 17 / 33 ms after, three runs each. The "before" was 50 to 100 / 100 to 167 on 26 December; why it is better today is not known.
- Memory: about 2 to 2.6 MB more arrays (the picking trees); no growth over a repeated walk.
- The page's script (`BodyExplorer`): 497.6 kB gzipped. No package hash changed.
