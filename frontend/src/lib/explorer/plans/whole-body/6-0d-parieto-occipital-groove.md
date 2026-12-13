# Step 6-0d: a shallow parieto-occipital groove

Part of `../PLAN-whole-body.md`, tracker item `p6-0d`. The owner's decision (13 December 2026, `docs/DECISIONS.md`): the parieto-occipital border (`OCCIP` in `kit/brain.js`) reads as a painted line; add a shallow groove along it. One subagent turn, under an hour, a small diff. **A visible change** to the brain level (and the body level later, which builds the brain from the same kit).

## Anatomy (what to aim for)
The parieto-occipital sulcus is deep on the medial surface and reaches over the top (dorsal) margin of the hemisphere as a short notch on the lateral surface; lower down the lateral surface there is no groove (the parietal-occipital border there is only a line drawn between landmarks). In our model the medial face is a flat cut at z = 0 that the camera never sees, so what shows is the notch: deepest where `OCCIP` crosses the top margin (z near 0), fading out within about 2 to 2.5 cm across the lateral surface, nothing further down.

## Change
1. In `brainGeometry` (`kit/brain.js`), next to the lateral and central grooves (sampled in the old frame, `xo`, `yo`, `zn`), add a third: `depth += d(zn) * exp(-((distToPoly(xo, yo, OCCIP_0) / w) ** 2))`, with `w` about the central sulcus's 0.14, and `d(zn)` about 0.35 at the medial margin (`zn` 0; below the lateral sulcus's 0.7 and the central's 0.42), falling to under 0.05 by `zn` about 1.0 (on the built hemisphere `zn` 1.0 is about surface z 1.9 units, 2.4 cm round from the margin; see Numbers checked). A smooth fall, e.g. `0.35 * exp(-((zn / 0.6) ** 2))`; tune by eye on the shots. Do **not** use the lateral/central `lat` weight (it is smallest at the margin, the opposite of what this groove needs).
2. The lobe border already follows `OCCIP`, so the border stays in the groove: check it in the shots (no colour edge on a groove wall).
3. No dark sulcus tube for this groove (the lateral and central have one; the notch is short and the shading should show it). If the groove does not read in the shots without one, say so in the report rather than adding one.
4. The vertex shade (`colorShade`) already darkens with `depth`; nothing to add.
5. Regenerate `places/__snapshots__/brain.json` once (on purpose; say so in the commit). Triangle counts must not change (only vertex positions move), but the lobe-border cut points may move a little: report high and low counts before and after. `kit/brain.test.js` cortex-area bases may change slightly; update the numbers only, say which.
6. `pins/brain.json`: run `npm run labels:pins` only if the label checker reports a pin problem.

## Files it may touch
`kit/brain.js`, `kit/brain.test.js` (numbers only), `places/__snapshots__/brain.json` (regenerated), `pins/brain.json` (only if needed). Nothing else; ask in the report if you need more.

## Acceptance
- A small test (in `kit/brain.test.js`): the cortex has a dip along `OCCIP` near the top margin (a cortex vertex within 0.15 units of the polyline, at old-frame zn < 0.3, lies at least 0.2 units inside the smooth surface `baseRadiusOf`), and none on the lower lateral surface (vertices near `OCCIP` with zn > 1.5 lie within the ordinary fold depth, i.e. no extra dip: compare with the same test on a copy of the polyline shifted 0.6 units forward in x, or another simple way you can defend).
- `npm run heavy -- npx vitest related --run src/lib/explorer/kit/brain.js`.
- **Browser** (port 5239, through the lock): brain shots at 1100x820, **before** (on your branch before any change) and **after**: the default view, and a view from above and behind (use `window.__explorer.setCamera` in a short Playwright script, e.g. camera at about `[10, 14, 8]` looking at `[4.5, 3, 1]`; look at `places/layout.js` and `engine/camera.js` for the call's form), so the notch over the top margin shows. Look at both pairs and say what changed: a groove over the top margin, fading on the lateral face, the border inside it, no stripe down the lateral side.
- Label checker on `brain` at 1440x900 and 1100x820: no new problems.
- Shots to `.claude/worktrees/checks/shots/po-groove/` (repo root).
- Dropped: hippocampus bake and labels (the hippocampus tube and the anchor do not move), bounds, build, full vitest (the coordinator runs `check:explorer --only=brain` after the merge).

## Numbers checked (13 December 2026, `main` 4ffa3ce, after 6-0c; a vite-node run of `baseRadiusOf` along `OCCIP`)
- `OCCIP` built `[[4.235, 4.064], [4.719, 1.27], [4.84, -2.032]]` (old frame `[[3.5, 3.2], [3.9, 1.0], [4.0, -1.6]]`, SX 1.21, SY 1.27, K 1.9).
- Smooth surface along it, (x, y) → surface z (zn = z / K): (4.23, 4.06) → 0.00 (0.00, the top margin); (4.30, 3.56) → 0.85 (0.45); (4.36, 3.30) → 1.81 (0.95); (4.48, 2.54) → 3.14 (1.65); (4.72, 1.27) → 4.02 (2.12); (4.78, −0.38) → 4.20 (2.21). So `zn` < 1 is the top 1 unit or so of the lateral face below the margin; `zn` > 1.5 is the lower lateral face, where there must be no groove.
- Existing grooves: lateral sulcus depth 0.7, width 0.2; central 0.42, width 0.14; both weighted by `lat = clamp((zn + 1) / 2)`.

## Rules
The brief rules (the explorer-step agent type has them). Worktree `.claude/worktrees/cd-po-groove`, port 5239 only; heavy jobs through the lock; one background wait command; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after each working part. Stop your server and any Chrome you started. Don't merge, push or deploy.
