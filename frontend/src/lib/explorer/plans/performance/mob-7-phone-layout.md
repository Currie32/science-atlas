# Step mob-7: the page fits a phone

Part of [mobile-levels.md](mobile-levels.md). Sibling steps at the same time: [perf-14](perf-14-trees-in-worker.md) (`kit/raycast.js`, `levels/loader.js`, `probe` in `engine/freecam.js`) and [perf-15](perf-15-smaller-files.md) (`levels/bake.js`, `levels/format.js`, the hippocampus). Keep to your files.

## Why
Owner, 24 December 2026: some levels are "basically unusable on mobile". Speed is one half; the other is that at a phone's width the page's own boxes cover each other and some levels do not fit the screen.

## Numbers checked (27 December 2026, `fa8f0fef`, all 17 levels opened by their link at 412x915, touch, `?still`; pictures and every box's place in `.claude/worktrees/checks/research/run-1227b/phone/` of the main checkout: `a.png`, `b.png`, `c.png`, `<level>.png`, `rep.json`; the script is `../phone.cjs`)
- **The scale bar is half under the Look or Layer bar** on every level that has one (`hippocampus`, `neuron`, `neuronCell`, `synapse`, `mitochondrion`, `nucleus`, `transport`): the scale card is at y 100 to 138, the bar starts at y 132.
- **The breadcrumb runs into the buttons and "All places"** where it wraps to two lines (`mitochondrion`, `transport`): the crumbs reach x 328, y 104; the buttons start at x 310, "All places" at y 100.
- **The brain and the hippocampus are cropped at both sides**, though their default pose fits the width: the pose is outside the place's nav bounds (`brain`: max z 38), so the camera glides in and rests too close (`docs/LOOSE-ENDS.md`, "`#brain` on a phone"). Check `nucleus` and `chromatin` as well (their "Chromatin" button is at the very edge of the view).
- **A zoom button under the sheet**: "Transport on a microtubule ›" on `neuronCell` is at y 878 to 902, under the closed details sheet (from y 869). The 3D view runs on behind the sheet.
- "Up to ..." at the zoom-out edge lies behind "Resume motion" and "Take the tour" (seen 26 December on most levels).
- Labels cover each other or a zoom button on `neurons` ("A whole neuron ›" under "apical dendrite (input)").

## What to build
1. **The top boxes never overlap** at widths from 320 to 700 px, with the longest breadcrumb, with and without the Look or Layer bar, in explore mode and in a tour, with the bar wrapped to two rows. Prefer one flow or grid that places them over more fixed `top` numbers. The crumbs may shorten (keep the current level's name whole; the hidden ones stay behind "…").
2. **The default view fits**: a level's default pose for the screen's shape always lies inside its bounds (with a little room to zoom out), by one rule in the engine, not a number per level. On arrival nothing glides, and "home" gives the same pose. Wide screens keep exactly what they have.
3. **Nothing to press is hidden**: zoom buttons, labels and "Up to ..." keep clear of the closed sheet and of the play and tour buttons, or those make room. The view's centre is the centre of what can be seen above the closed sheet, if that is simple (the still first picture of the body must stay in place: `docs/CHECKS.md`, section 12, `scripts/first-picture-plugin.mjs`).
4. **A zoom button is never under a label**: in explore mode the labels keep clear of the child buttons (the same fault is known at 1100x820 on the brain: "Hippocampus ›" under the temporal lobe's label). If this is more than a small change of the label placing, leave it and say so.
5. **A check**: a small script or a mode of the label checker (`scripts/check-explorer-labels.mjs`) that opens levels at 412x915 and 360x740 in explore mode and fails on overlapping page boxes, a hidden zoom button, or a default pose outside its bounds. It must finish in a few minutes for all 17 levels. A line in `docs/CHECKS.md`, section 7.

## Files it may touch
`src/pages/BodyExplorer.jsx`, `src/components/explorer/` (`Breadcrumb`, `ScaleBar`, `TourBar`, `LayerToggle`, `LookToggle`, `PlacesMap`), `pageLayout.js`, `engine/camera.js`, `engine/overlay.js`, `engine/freecam.js` (`bounds` only; `probe` is perf-14's), `labels.js`, `nav.js`, `engine.js` (only the size of the view), their tests, `scripts/check-explorer-labels.mjs` or a new `scripts/check-phone.mjs`, `docs/CHECKS.md` section 7, this plan. Not any `bake.js` or `levels.json` (no package hash may change), `labelSizes.json` unless the layout above 700 px changed (it must not), `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- Pictures of all 17 levels at 412x915, before and after, in explore mode, and one tour step of `mitochondrion`, `synapse` and `neuronCell`, looked at. Also `body`, `brain`, `transport` at 360x740 and 740x360 (a phone on its side: nothing worse than before).
- The new check passes on all 17 levels and fails on the code before (say how many problems it found there).
- Above 700 px nothing moves: the boxes' places at 1100x820 and 1440x900 for `brain`, `mitochondrion` and `neuronCell` are the same numbers before and after, and so is the camera's default pose.
- The body's still first picture and the live view still lie on each other at 412x915 (within 1 CSS px).
- Related tests, eslint on the changed files, `npm run build`, the label check of `brain` and `synapse` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Keep each command short (under about 5 minutes), and run what does not need the heavy-job lock side by side.
