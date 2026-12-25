# Step syn-labels: every label of the synapse points at something you can see

A small label step beside `perf-6` (no file in common).

## Why
The label checker fails on `synapse` (`docs/LOOSE-ENDS.md`, Shots, 25 Dec): at 1440x900 seven problems in steps 3, 7, 8 and 10 (boxes that disappear while the step plays, targets not in view); at 1100x820 the calcium label of step 8 and "SNARE proteins zip up" at t 2.7. Three older ones at 1100x820 sit in `scripts/label-known.json` (steps 3, 7 and 10). A visitor sees a label that points at nothing, or that vanishes while they read it.

## What to do
1. Run the checker once at both sizes (`docs/CHECKS.md`, section 7) and list the problems with their cause: what the label's target is at that moment, and why it cannot be seen (behind something, faded, outside the view, not there yet, moved away).
2. Fix each by its cause, the smallest true change first: a label whose target is one of many (a calcium ion, a SNARE bundle, a receptor) names one that is in view for the whole of the time the label shows, by an `at` or a target that follows the thing; a label shows only while its thing is there; the framing (`focusOn`) moves a little if the thing is out of view. The scene, the motion, the materials and the texts stay as they are.
3. Remove each entry of `label-known.json` for `synapse` that no longer occurs. Do not add entries, and do not loosen the checker, a time or a limit in it. If a problem cannot be fixed without changing the scene, leave it, and say why in the report.

## Files it may touch
`places/synapse.js` (the timeline's labels, `at`, `focusOn`, and where a label's moving target is given), its tests, a snapshot that holds those labels or pins, `labelPins`/pin data of the synapse if there is any, `scripts/label-known.json`, this plan. Not `places/index.js`, `xrefs.js`, `levels/`, `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- The checker finds no problem on `synapse` at 1440x900 and at 1100x820, two runs in a row (some come and go), in the healthy layer and the Alzheimer's layer.
- The pictures of the steps you changed (3, 7, 8, 10), at both sizes, at the start, middle and end of the step, looked at: each label's line ends on the thing it names, and no box jumps.
- The tests that cover the synapse and the labels pass (`test:quiet -- related`).

## Rules
The brief rules (the explorer-step agent type has them). The heavy-job lock is shared with another builder: expect to wait. Push the branch after every working part; do not merge, push `main` or move the tracker.
