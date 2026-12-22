# Step 6s42: a real brainstem (brain level, body level's brain)

Planned by the scheduled coordinator, 22 December 2026 (review 7, fault 4). Build after 6s40 is merged (both change `kit/brain.js`).

## What is wrong now
The brainstem is a smooth bent tube, 0.5 to 0.78 units in radius, with an open cut top. The real one is a midbrain with two peduncles, a broad pons bulging forward, and a medulla that narrows to the cord.

## The figures (the coordinator, 22 Dec 2026, the Harvard-Oxford subcortical atlas, 25 %, mapped as 6s38's table; brain units; y up, x back; the half width at y -3.7 to -4.7 includes part of the cerebellar peduncles)

| y | midline x, front | midline x, back | half width |
|---|---|---|---|
| -1.7 | 0.94 | 1.25 | 0.58 |
| -2.1 | 0.71 | 1.71 | 0.87 |
| -2.5 | 0.63 | 1.79 | 1.09 |
| -2.9 | 0.32 | 1.86 | 1.16 |
| -3.3 | -0.30 | 1.94 | 1.16 |
| -3.7 | -0.37 | 1.79 | 1.45 |
| -4.1 | -0.30 | 1.94 | 1.67 |
| -4.5 | -0.22 | 2.17 | 1.59 |
| -4.9 | 0.17 | 2.25 | 1.09 |
| -5.3 | 0.63 | 2.33 | 0.87 |
| -5.7 | 1.01 | 2.48 | 0.72 |
| -6.1 | 1.17 | 2.56 | 0.65 |
| -6.5 | 1.40 | 2.56 | 0.51 |

## What to build
A loft of sections through the table (not a tube): the pons's bulge with a shallow midline groove and faint cross fibres, the peduncles parting above it, the pyramids and olives low on the medulla (shape), the middle cerebellar peduncles running into the cerebellum, a closed top inside the hemisphere; its lower end at the present `stemEnd` or the cord's top moved with it (`levels/body/bake.js` `stemEnd`, `cordLine`). The cerebellum (6s37) and its tests: the stem sits in its front notch without cutting into it. Tests: the midline front and back within 0.25 units of the table at six heights (the tube must fail). Files, checks and shots as 6s40's plan (brain level default view, from the front, from below; the body's `profile`); recheck the numbers on `main` first.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5233, branch `cd-6s42`.

## Result (coordinator, 22 Dec 2026, merged)
Done. The midline front and back within 0.08 units of the table at six heights; the lower end is the old `stemEnd`, so the cord did not move. 33,824 triangles in the brain level, 2,100 in the body. The surface details are shape. Still: the midbrain can hardly be seen from any view; from the front the right half stands past the flat medial face (the stem is whole, only the left hemisphere is drawn); no nerve roots, superior peduncles or fourth ventricle.
