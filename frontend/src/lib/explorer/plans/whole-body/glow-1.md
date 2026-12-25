# Step glow-1: the brain's folds show from the first view

Fault 4 of whole-body review 8 ([realism-loop.md](realism-loop.md), "Known faults", Brain): the marker's glow washes the brain's folds out from the default distance.

## Goal
The glow that marks a child place never hides the child. A child too small to see keeps its glow; one that is already plain to see is marked by its button only ("Brain ›"), as now.

## Cause
`engine/overlay.js`, `updateMarkers`: the glow is a light added on top of the picture (`depthTest: false`, additive), as wide as the larger of 3.4 times the child's radius and 6 % of the camera's distance, at up to 0.95 opacity, strongest from far away. On the brain at the default view it is 27.5 cm wide, wider than the head. `zoomK` children (`neuron`) already have an exception.

## Numbers checked (25 December 2026; each child in its parent's first view)
`r/dist` is the child's radius over the camera's distance from its target. Script: `.claude/worktrees/checks/research/perf-7/ratios.mjs`.

| Parent, child | r/dist | glow width over child's width | opacity |
|---|---|---|---|
| body, brain | 0.0249 | 1.7 | 0.95 |
| brain, hippocampus | 0.0208 | 1.7 | 0.95 |
| hippocampus, neurons | 0.0140 | 2.1 | 0.95 |
| neurons, neuron (`zoomK`) | 0.551 | 0.1 | 0.22 |
| neuron, neuronCell | 0.0114 | 2.6 | 0.95 |
| neuron, dendrite | 0.0037 | 8.0 | 0.95 |
| neuronCell, nucleus | 0.1266 | 1.7 | 0.56 |
| neuronCell, mitochondrion | 0.0153 | 2.0 | 0.95 |
| neuronCell, transport | 0.0038 | 7.9 | 0.95 |
| nucleus, chromatin | 0.0074 | 4.1 | 0.95 |
| chromatin, nucleosome | 0.0241 | 1.7 | 0.95 |
| nucleosome, dna | 0.0884 | 1.7 | 0.81 |
| dendrite, synapse | 0.0394 | 1.7 | 0.95 |
| synapse, actionPotential | 0.1094 | 1.7 | 0.65 |
| synapse, membrane and ampa | 0.0065, 0.0069 | 4.5 | 0.95 |

## What to build
1. The width is a share of the distance only (6 %, a steady size on the screen), and the opacity falls smoothly to 0 as `r/dist` grows: full up to about 0.008, gone from about 0.02. Tune the two numbers by looking, with one rule for all levels: no exception by name. The `zoomK` case should then need no line of its own; if it does, say why.
2. The rule as a small pure function with a test: the brain in the body and the nucleus in the cell get no glow, the dendrite on the neuron and transport in the cell keep the one they have, no jump anywhere between; in a tour step it is still a quarter.
3. A marker that is fully gone is not drawn (`sprite.visible = false`), so it costs nothing and does not count as an object to pick.
4. Look at a place where a child in plain view cannot be told from its surroundings without the glow (the hippocampus inside the brain, a nucleosome in the fibre): its button and leader must still say which one it is. If that is not clear on some level, say so with a picture rather than bringing the haze back.

## Files it may touch
`engine/overlay.js`, one small new file beside it if the function needs one, its test, `engine/instances.js` (only if the marker's making must change), `SPEC.md` where it describes the glow. Not the levels, the kit, `tracker.json` or `docs/LOOSE-ENDS.md`. The still first picture has no marker in it (`make-first-picture.mjs` hides sprites), so it does not change; check that its test passes.

## Acceptance
- Before and after pictures side by side: `#body` (`defaultview`, `side`, `front`, `headtop`, `profile`, `headfront3q`) and the first view of every parent in the table. The "before" shots of the body are there already: `.claude/worktrees/checks/shots/glow0/r-<view>.png` (whole set, `main`). Pick views with the environment variable `VIEWS=a,b`; the third argument of `shoot-body.mjs` is the prefix.
- At the default view the folds of the brain can be seen, and nothing round the head is brighter than the background.
- The first view of the body at a phone's size (412x915) looked at too.
- The label check of `body`, `brain`, `neuronCell` and `synapse` at 1100x820 (the synapse's known failures are in `docs/LOOSE-ENDS.md`, Shots).

## Rules
The brief rules (the explorer-step agent type has them); it is not a skin step, so no skin scan and no reference compares. Push the branch when it works; do not merge, do not push `main`, do not move the tracker.
