# Step 6s38: the cortex's real outline (brain level)

Planned by the scheduled coordinator, 22 December 2026, from 6s37's result (`realism-loop.md`, Known faults, "Back of the head" and "Head"). A **brain-level** step: the cortex's smooth shape, the two drawn sulci and the lobe borders. The skull is refitted round it in the next step (6s39, on top of this branch); **the coordinator merges the two together**, so on this branch the body's own fit tests may fail and are listed, not fixed. Realism is decided from data, never asked (owner, 19 Dec). Re-check every line number on `main` first.

## What is wrong now
The cortex is one ellipsoid with a temporal bulge (`baseRadiusOf`), widest and longest at its middle height. A real cerebrum is not: its poles and its widest level sit **low**. Both poles are at 41 % of the height above the temporal lobe's lowest point, ours at 52 to 56 %. So ours is too full above the front and the back (over 1 unit, 1.3 cm, at the forehead and the back) and has too little below, which makes the vault tall and boxy, the forehead steep and the back of the head a high blunt corner. The drawn lateral sulcus also sits too high and runs too far back (its end at x 4.6, y 2.2; the real one ends near x 1.8, y 0).

## The figures (measured by the coordinator, 22 Dec 2026, from published atlas volumes: the Harvard-Oxford cortex, `desikan-2006`, max-probability at 25 %, on MNI152 NLin6 from TemplateFlow, `ciric-2022`; both are in `sources.json`)
Not quoted from any article's text: say in the code comment "measured from the atlas volumes (TemplateFlow), 22 Dec 2026". The MNI cerebrum's box (182 x 133 mm, half width 72) is mapped onto **our** cortex's box, so the size does not change. Brain units, x front to back (the back +x), y up.

**Side silhouette and widths** (x; top; bottom; half width; the height where it is widest):

| x | top y | bottom y | half width | widest at y |
|---|---|---|---|---|
| -7.12 | -1.18 | -1.77 | 1.02 | -1.55 |
| -6.65 | 0.15 | -2.95 | 2.04 | -1.25 |
| -6.19 | 0.89 | -3.54 | 2.92 | -1.77 |
| -5.72 | 1.55 | -3.69 | 3.28 | -1.77 |
| -5.26 | 1.99 | -3.76 | 3.65 | -1.62 |
| -4.79 | 2.36 | -3.84 | 3.86 | -1.62 |
| -4.33 | 2.58 | -3.91 | 4.08 | -1.40 |
| -3.86 | 2.88 | -3.84 | 4.23 | -1.33 |
| -3.40 | 3.17 | -4.43 | 4.30 | -0.74 |
| -2.93 | 3.39 | -5.02 | 4.38 | -0.59 |
| -2.47 | 3.62 | -5.16 | 4.45 | -0.44 |
| -2.00 | 3.84 | -5.24 | 4.67 | -0.37 |
| -1.54 | 3.91 | -5.24 | 4.81 | -0.59 |
| -1.07 | 4.06 | -5.31 | 4.89 | -1.11 |
| -0.61 | 4.13 | -5.09 | 5.03 | -2.80 |
| -0.14 | 4.28 | -4.72 | 5.18 | -2.51 |
| 0.32 | 4.28 | -4.35 | 5.18 | -2.51 |
| 0.79 | 4.35 | -3.98 | 5.25 | -2.14 |
| 1.25 | 4.43 | -3.91 | 5.25 | -1.84 |
| 1.72 | 4.35 | -3.76 | 5.10 | -1.92 |
| 2.18 | 4.21 | -3.76 | 5.10 | -1.62 |
| 2.65 | 3.99 | -3.69 | 4.96 | -1.55 |
| 3.11 | 3.76 | -3.47 | 4.74 | -1.62 |
| 3.58 | 3.62 | -3.17 | 4.52 | -1.55 |
| 4.04 | 3.39 | -3.17 | 4.38 | -1.40 |
| 4.51 | 2.95 | -3.17 | 4.08 | -1.33 |
| 4.97 | 2.36 | -3.17 | 3.79 | -1.48 |
| 5.44 | 1.85 | -3.25 | 3.50 | -1.62 |
| 5.90 | 1.18 | -3.10 | 2.92 | -1.62 |
| 6.37 | 0.37 | -3.02 | 2.48 | -1.48 |
| 6.83 | -0.29 | -2.43 | 1.75 | -1.55 |

The front bottom (x under -3.5) is the frontal lobe's underside; at x -3.4 the temporal pole starts (a notch between the two); the bottom behind x 0.5 is the occipital and temporal underside, nearly level at y -3.2 to -3.7. An average of many brains is a little blurred at the poles and has no folds: take it as the smooth shape, to about 0.2 units.

**Half width at a height** (rows y, columns x; blank is outside): `.claude/worktrees/checks/research/m2.py` prints the grid (run it there with `python3 m2.py`; the volumes are in `atlas/`). Main points: the side is fullest at y -0.6 to -2.9 (4.7 to 5.1 from x -1.3 to 2.4), 4.4 at y 1.8, 3.4 at y 3.0, and at x -5 it is 3.6 at y -1.2 against 2.3 at y 1.2.

**Sulci on the left side** (polylines, brain units):
- lateral sulcus: (-3.40, -3.39), (-2.24, -1.92), (-1.31, -1.62), (-0.38, -1.03), (0.56, -0.52), (1.80, 0.00)
- central sulcus: (1.18, 4.28), (0.56, 3.69), (0.09, 2.95), (-0.22, 2.07), (-0.76, 1.48), (-1.07, 0.59), (-1.15, -0.74)
- the occipital lobe's front border: the parieto-occipital sulcus reaches the top margin near x 4.75 (y 2.8), then the usual straight line down the side to the notch at the lower edge near x 3.6 (y -3.1).

## What to build (about an hour and a half)
1. **The smooth shape** (`kit/brain.js`, `baseRadiusOf`, `insideSmooth`, `C0`): our own formula, a radius from one middle point, that follows the figures: the middle point lowered to about the poles' level (y about -1.4), separate half axes up, down, front and back (superellipse exponents as the fit asks; a quarter ellipse at the same level joins smoothly), the underside of the frontal and occipital lobes flatter and higher than the temporal lobe, the temporal lobe a bulge down and out with its pole in front (the notch under the frontal lobe soft: it must stay one radius per direction). Fit the few constants to the tables with a small script (keep it in the checks folder, not in the repo) and write the constants with a comment. It must be smooth: no crease anywhere (the skull and the folds read it).
2. **The size stays**: the built cortex's box within 0.05 units of `BRAIN_UNITS` (`kit/body.js` line 110: x -7.12 to 6.99, y -5.39 to 4.43, z to 5.25). The body places the brain by this box.
3. **The sulci and borders** (`LATERAL_0`, `CENTRAL_0`, `OCCIP_0`, `lobeAt`, `fT`, `fO`, `fF`): at the measured lines. The polylines are in the old frame (divide by SX, SY). The temporal border behind the lateral sulcus' end runs on to the occipital border in the usual way (a line back from its end to the middle of the occipital border). The central sulcus stops just above the lateral one. The folds' noise is unchanged.
4. **What hangs on it**: the hippocampus must **not** move (`HIP_CTRL`, the anchor in `levels/hippocampus/bake.js`) and must lie inside the new shape (the width test checks it); if a point no longer does, say so and stop. The entorhinal patch stays on the medial temporal surface. The cerebellum follows the cortex's underside by itself (`cerebrumUnderside`): look at it, keep its tests, and note that its top may now reach the atlas's (y about -1.7 at the front middle). The brainstem stays.
5. **The brain level** (`places/brain.js`): labels, the bounds comment, the snapshot regenerated. The default view must still show the whole brain.
6. **Tests** (`kit/brain.test.js`): the smooth silhouette (top, bottom, half width) against the table at about eight x values, within 0.35 units (measure the old code with the same test: it must fail); both poles between 36 and 46 % of the height; the box of item 2.

## Files it may touch
`src/lib/explorer/kit/brain.js`, `src/lib/explorer/kit/brain.test.js`, `src/lib/explorer/places/brain.js`, `src/lib/explorer/places/brain.width.test.js` (numbers only, say which), `src/lib/explorer/places/__snapshots__/brain.json`, `src/lib/explorer/pins/brain.json` (with `npm run labels:pins`, if it moves), `src/lib/explorer/levels/levels.json` (the bake writes it). Not `kit/body.js` or the skull (6s39), the hippocampus or another level.

## Acceptance
- A table: silhouette and pole heights before, after and atlas.
- `npm run heavy -- npx vitest related --run src/lib/explorer/kit/brain.js src/lib/explorer/places/brain.js`: green but for the body's own fit tests (`kit/body.test.js`, `levels/body/*.test.js`: list each failure and its number; 6s39 fixes them). eslint clean.
- `npm run heavy -- npm run bake:levels`: say which levels changed.
- Label checker at brain and hippocampus, `--sizes=1100x820`: 0 new problems.
- Shots at 1100x820, before (`main`'s packages) and after, absolute out dir `/home/user/science-atlas/.claude/worktrees/checks/shots/6s38/`: the brain level's default view, from below, from behind, from the front and from above. One montage before/after. Look at each: does it read as a real brain (the photograph in your mind: a long low oval, the frontal and occipital poles low, the temporal lobe with its own pole under the lateral sulcus, the cerebellum under the occipital lobe)? One line each of what still looks wrong.
- One `explorer-prof` run at the brain level (closes a loose end of 6s37: the brain level's cerebellum was not frame-timed). Give the number.
- Dropped: the skin, the skin scan, other places, build, the full check (after the merge).

## Numbers checked (22 December 2026, on `main` at `9f13cf5`)
- `kit/brain.js`: `C0`, `A0`, `B0`, `Cz` lines 21 to 25; the polylines 35 to 39; `lobeAt` 73; `baseRadiusOf` 82; `HIP_CTRL` 107; `insideSmooth` 110; the borders 171 to 173.
- Ours now, same frame as the table (built mesh, folds in it; atlas in brackets): top at x -5.5 2.88 (1.8), at x -2.7 4.13 (3.5), at x 4.3 3.39 (3.2), at x 5.7 2.73 (1.5); bottom at x 6.1 -1.99 (-3.1); widest near y -0.4 (-1.5); the poles at 52 to 56 % of the height (41).
- Built cortex box: x -7.130 to 7.003, y -5.395 to 4.428, z to 5.256.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Port 5233. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-6s38`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report.

## Result (coordinator, 22 Dec 2026, merged with 6s39)
Done. The smooth cortex follows the atlas's silhouette within 0.35 units at ten values of x; the frontal pole at 37.4 % and the occipital at 40.7 % of the height (were 55 and 57; atlas 41); the box unchanged; the sulci and borders at the measured lines; the hippocampus did not move. Changes from the plan, accepted: the medial face is a disc inside the midline section (it hung under the lifted underside); the border test measures coverage, not length (the border now runs back and forth over folds); the cuts may add 4.5 % (high) and 12 % (low) of triangles. Still: see `realism-loop.md`, "Head", and `docs/LOOSE-ENDS.md`.
