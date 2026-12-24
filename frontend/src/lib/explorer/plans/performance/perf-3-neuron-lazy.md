# Step perf-3: "Inside a neuron" is built when it is opened

Second part of step 2 of [first-load.md](first-load.md), after `perf-2`. It removes most of the rest of the block (about 31 %).

## Why
`places/neuronCell.js` makes its whole layout when the module loads, whatever level is shown: `layoutCell` (line 99), the mitochondrion models (103), `makeNissl` (125) and `makeCrowd` (126); `ca1()` is called by `neuron.js:27` and `neuronCell.js:47`. About 1.4 s in Node.

## What to build
1. The layout, models, Nissl sheets and crowd are made on first use and kept. The hard part is who reads them at load time:
   - `levels/mitochondrion/anchor.js` and `levels/transport/anchor.js` compute `MITO_ANCHOR`, `MITO_MODEL` and `TRANSPORT_ANCHOR` from `LAYOUT` when they load, and the page needs the anchors to register the places;
   - `CARGO_PATH`, the marked spine and the label points in `neuronCell.js` itself;
   - the bakes and tests of the mitochondrion, nucleus and transport levels, `kit/nissl.test.js`, `kit/mitochondrion.test.js`, `kit/cytoplasm.test.js` and `neuronCell.snapshot.test.js` import the names.
   `neuronCell` becomes a package later ([instant-levels.md](instant-levels.md)): shape the data so that it can move into the package's `place`.
   Preferred way: the numbers that registration needs (anchors, label points) are written by the bake or committed as data, with a test that they equal the computed ones; everything else sits behind a function. Choose another way if the code shows a simpler one, and say why.
2. **The order of random draws does not change**: every seeded stream gives the same cell. The snapshot test and the package bytes prove it.
3. The counter test of `perf-2` also covers `layoutCell`, `makeNissl`, `makeCrowd` and `ca1`.
4. The first zoom into "Inside a neuron" now pays this cost: measure it before and after, and say what the visitor sees meanwhile. If it freezes for over about 1 s on the phone setting, make the layout while the reader is one level above (an idle moment), not at the start.

## Files it may touch
`places/neuronCell.js`, `places/neuron.js`, the two anchor files, their bakes and tests, `plans/performance/first-load.md`.

## Numbers checked (24 December 2026, on `main`)
Shares of the 12.6 s block: `makeNissl` 15 %, mitochondrion models 7 %, `makeCrowd` 5.5 %, `ca1()` 2.5 %, `layoutCell` 1.5 %.

## Acceptance
- All packages the same byte for byte; the snapshot tests unchanged.
- The longest block before the body is asked for is under 1 s on the phone setting (`perf-load.mjs`, before and after in the same hour).
- Direct links to `#neuronCell`, `#mitochondrion` and `#transport` still open (`check-places-load.mjs` on a local build); label checks of `neuron`, `neuronCell`, `mitochondrion`, `transport`.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker.
