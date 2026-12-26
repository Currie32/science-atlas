# Step mob-3: memory comes back

Step 2 of "Steps proposed after step 1" in [mobile-levels.md](mobile-levels.md). Sibling steps run at the same time: `mob-2` (ray tests in `kit/` and `engine/freecam.js`) and `perf-9` (the dendrite as a package). The files do not overlap.

## Why
Walking from the body down through all levels and back leaves 237 MB of typed arrays (10 at the start) and a second 80 MB cross-fade target. A phone closes the tab for less.

## Numbers checked (26 December 2026; `mob-1`'s measurements and the code on `7909f9ec`)
- Two holders, confirmed by `mob-1` with heap snapshots: with both taken out of the built file, the arrays are 10 MB after body, `nucleosome`, body; with one of them left they stay at about 142 MB.
  1. `engine/overlay.js` `updateLabels`: the click listener of a "zoom into" button closes over the first marker `m`, and `m.sprite` holds its scene through `parent`. It only needs the child's id.
  2. `levels/nucleosome/runtime.js`: `detail.addProbe('nucleosome', () => near.state())` is never removed; `engine/detail.js` has no way to.
- Cross-fade targets (`engine/transitions.js`, `ensureRT`): `rtA` and `rtB`, full size, half float, 4 samples: 80 MB each at 412x915 at 2 pixels a point. `warmUp` (`engine/instances.js`) makes them ahead of time only to compile the shaders "for a render target"; they are then kept for the whole visit. They also stay when the window changes size, until the next move.

## What to build
1. **The button's listener** keeps the id only. Look for the same pattern in the rest of `engine/` (a listener, map or cache that outlives a place and holds something of its scene) and fix what is of the same kind; name what you find.
2. **`detail.removeProbe(name, fn)`**: removes the probe only if it is still this one (the next scene of the same level may have registered its own before the old one goes). `levels/nucleosome/runtime.js` calls it in `dispose`.
3. **The cross-fade targets live only during a move.** Made when the fade starts, freed when the move ends (also when it is cut short by an instant jump, and at `disposeTransitions`); between the moves of one multi-level jump they may stay. The composite's uniforms let go of the textures too.
4. **`warmUp` compiles against a tiny target** (a few pixels) with the same type, samples and depth, so that the shader variants are the ones the fade uses. Prove it: the number of programs (`renderer.info.programs.length`) does not grow on the first fade frame after a rest, the same as before this step.
5. The first frame of a fade now makes the targets: measure that it does not add a visible stall (the longest block of a move after 20 s of rest, before and after).

## Files it may touch
`engine/overlay.js`, `engine/detail.js`, `engine/transitions.js`, `engine/instances.js`, `engine.js` (only where it owns `rtA`/`rtB`), `levels/nucleosome/runtime.js` (only `dispose` and the probe's line), their tests, `SPEC.md` or `docs/` where the targets or probes are described (one line), the "Targets" table's "Now" column and step list in `plans/performance/mobile-levels.md` (keep to the memory rows; a sibling edits the drag rows). Not `kit/`, `engine/freecam.js`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- `scripts/perf-levels.mjs --walk` on a production build of this branch: typed arrays under 50 MB at the end (237 before) and no cross-fade target left at rest; the same command on `main` in the same hour beside it. If it stays over, take a heap snapshot, name the holder and fix it if it is one line; else say so.
- `--laps=2`: the end of the second lap is no higher than the first by more than 5 MB of arrays.
- Tests: the probe's removal (its own only); the targets after a finished, a chained and a cut-short move; the listener holds no marker (for example the created listener works from the id with the marker gone).
- The cross-fade looks the same: shots in the middle of one move in and one move out, before and after (`docs/CHECKS.md` says how), looked at. If a mid-fade shot cannot be made reproducible, say so and compare the two render paths another way.
- Zoom after 20 s of rest, phone setting, body to brain and `nucleus` to `chromatin`: arrival and longest block, before and after.
- Related tests and `npm run build` pass. `nucleosome` is a level package but its runtime is not part of the package: no package hash may change.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Take timings only while you hold the heavy-job lock.
