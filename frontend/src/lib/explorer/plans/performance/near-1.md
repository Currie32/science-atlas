# Step near-1: nothing thin is cut away in front of the camera

A small engine and neuron step, beside `perf-4` (no file in common).

## Why
Tour step 2 of "A whole neuron" shows spines floating in the air: the branch they sit on is not drawn, and three labels point at nothing (`docs/LOOSE-ENDS.md`, Shots, 25 Dec).

## The cause (measured 25 December 2026, `main` at `55da22b`, 1100x820)
The near plane of the camera lies behind the branch. `engine/freecam.js` `probe` finds the nearest surface with five rays; a branch 1 µm wide is missed by all five, and with no hit the distance is guessed as half the way to the middle of the place's bounds. Step 2: camera 24 µm from the branch, guess 497 µm, near plane (5 %) at **24.9 µm**. So the branch and the spines on this side of it are cut away; the spines behind it stay. It is the same on every device (no level of detail, no `detail=low`). In free flight it also happens when a ray hits something far behind a thin branch.

## What to build
1. `engine/camera.js` `updateCameraPlanes`: when the place has no exact `nav.distance`, the near plane goes by the smallest of the probe's distance, the camera's distance to its target, and the place's own `nearest(position)` where it has one (`nav.js` `nearestOf`). The probe's distance itself stays as it is: it also sets the flying speed.
2. `places/neuron.js` gives `nearest(position)`: the distance to the nearest point of any branch (`kit/neuronMesh.js` `nearestBranch`).
3. `updateSpineLod` refills the spines when the near plane changes, not only when the camera moves (it leaves out spines in front of the near plane).

## Files it may touch
`nav.js`, `nav.test.js`, `engine/camera.js`, `kit/neuronMesh.js`, a test beside it, `places/neuron.js`, `places/neuron.points.json` (the "collateral" label of step 5 sat under the page's controls at 1100x820: it now names the collateral that climbs to the right of the cell), `scripts/label-known.json` (the outdated `neuronCell` entry), this plan.

## Acceptance
- Step 2 of `neuron` shows the branch with its spines, in both looks; its three labels pass the label checker.
- The near plane of every step of every place, `main` against the step: which ones change, and those places' shots compared.
- A test: at step 2's camera the near plane is well in front of the branch.

## Rules
The brief rules. Small enough for the coordinator to build itself.
