# Step 6s52: the legs' outline from the front (body level)

Planned by the coordinator, 24 December 2026, from whole-body review 8 (`realism-loop.md`, fault 5). It touches the leg only, so it can run beside the speed steps (`perf-2` edits `kit/body/head.js` and `index.js`).

## What is wrong now
`checks/shots/legs0/ref/whole-body-trovato-2022-f2a.png` (ours beside the photo) and `legs0/s-legfront.png`, `s-kneefront.png`, `s-calfback.png`: from the front each leg is one column. On a real man the thigh swings out from the hip and tapers in one long line to the knee, the calf swells below it, and the leg narrows to a slim ankle. The girths are right (surveyed); **where they sit is wrong**: our sections are too narrow across and too deep front to back in the thigh, and too wide and too shallow at the ankle. And the girth jumps just above the ankle (y 17 to 20): the ends of the soleus ellipsoids, a visible step from behind and the side.

## The data (measured by the coordinator on `main` at `169bc51`; left leg, cm)
| y | inner z | outer z | width | depth | girth |
|---|---|---|---|---|---|
| 83 | 0.92 | 16.75 | 15.83 | 21.91 | 64.45 |
| 77 | 1.43 | 16.48 | 15.04 | 22.68 | 61.84 |
| 71 | 1.68 | 15.54 | 13.86 | 21.62 | 59.16 |
| 65 | 1.80 | 15.07 | 13.27 | 19.09 | 54.83 |
| 59 | 2.06 | 14.56 | 12.50 | 16.00 | 48.58 |
| 53 | 1.87 | 13.70 | 11.83 | 12.55 | 41.84 |
| 50 | 1.98 | 13.39 | 11.41 | 11.65 | 38.67 |
| 44 | 2.44 | 13.08 | 10.63 | 11.36 | 35.55 |
| 35 | 2.09 | 12.91 | 10.82 | 13.10 | 39.29 |
| 26 | 2.65 | 12.57 | 9.92 | 10.45 | 33.32 |
| 23 | 2.79 | 12.33 | 9.54 | 9.73 | 31.87 |
| 20 | 3.06 | 11.93 | 8.87 | 8.56 | 29.07 |
| 17 | 3.61 | 11.21 | 7.60 | 6.71 | 23.53 |
| 14 | 3.50 | 11.00 | 7.49 | 6.76 | 22.42 |
| 12 | 3.52 | 10.84 | 7.31 | 6.85 | 22.15 |
| 8 | 3.36 | 11.06 | 7.69 | 9.03 | 26.35 |

The coordinator searched for measured widths and depths of men's thighs, calves and ankles (Europe PMC, web, 24 Dec) and found none that can be read. So the girths stay the survey's (`gordon-2014`) and **the section's shape is ours ("shape" in the code)**, judged against the photos. Do not cite a source for it.

## What to build (`kit/body/leg.js`: `LEG_ROWS`, then the muscles that no longer fit)
Aim (shape; a guide, the eye against the references decides):

| y | width | depth | outer z about |
|---|---|---|---|
| 77 | 16.0 | 21.5 | 17.2 |
| 71 | 15.6 | 19.8 | 17.0 |
| 65 | 14.8 | 17.6 | 16.4 |
| 59 | 13.4 | 15.0 | 15.4 |
| 53 | 12.0 | 12.4 | 13.9 |
| 50 (knee) | 11.3 | 11.8 | 13.3 |
| 44 | 10.4 | 11.4 | 12.9 |
| 35 (calf) | 11.6 | 12.4 | 13.3 |
| 26 | 9.0 | 9.9 | 12.0 |
| 20 | 7.4 | 8.4 | 11.2 |
| 13 (slimmest) | 6.4 | 7.9 | 10.4 |

1. **The thigh**: the outer line runs from the hip in one long, slightly bulging curve (the vastus lateralis) to the knee, with no straight stretch over about 8 cm; the inner line keeps the gap between the thighs (the 6s21 tests stay). What the width gains the depth gives back, front and back, so the girth stays.
2. **The knee** reads as the narrow place between thigh and calf from the front; the inner bulge of the vastus medialis just above it stays.
3. **The calf**: the inner head bulges lower and further than the outer from the front and behind, its outline curved on both sides.
4. **One taper from the calf to the ankle**: no step at y 17 to 20. The girth falls steadily (at most about 1.3 cm in any cm of height from y 30 to 14, and never rises going down); the soleus runs out into the Achilles instead of ending.
5. **The ankle** is slim from the front and deeper from the side (the Achilles stands behind it); the ankle bones (breadth 7.48, `bimalleolarBreadth`) stand out from it. Mind the join with the foot (`kit/body/foot.js`; its files are not part of this step: if the ankle bones have to move, say so).
6. The side view must not get worse: the front of the thigh a soft bow, the calf's belly behind, the shin nearly straight.
7. Skin at most 40,000 triangles (now 39,388) and the package at most 409,600 bytes (now 399,805).
8. **Tests** (`leg.test.js`): the widths at y 71, 65, 50, 35 and 13 in windows round what you build, thigh wider than knee and calf wider than the leg above and below it; the taper of point 4. The old code must fail them. The surveyed girths stay within 1 cm. Change an old test only if it guards the old shape, and say which and why. "Depth minus width at 68 cm over 2" may go down to over 1.

## Files it may touch
`kit/body/leg.js`, `kit/body/leg.test.js`, `levels/body/skin.test.js` and `skin-scan.baseline.json` / `.allow.json`, `levels/levels.json`, `scripts/shoot-body.mjs` (`kneeback` only, see below).

## Acceptance
- The data table again, after (script: `checks/research/legs/leg.mjs`; from your `frontend/`: `npx vite-node <checks>/research/legs/leg.mjs -- "$PWD"`, about 20 s).
- Related tests and the body tests green, eslint clean, the body baked twice with the same hash, the skin scan of the legs not worse, then `--write-baseline`.
- After shots (`r`, and `s` with `SOLID=1 HIDEBRAIN=1`) in `/home/user/science-atlas/.claude/worktrees/checks/shots/6s52/`, the same views as the before shots in `shots/legs0/`: `refFront`, `refBack`, `legfront`, `legside`, `leg3q`, `leg3qb`, `thighfront`, `thighback`, `thighside`, `kneefront`, `kneeback`, `calfback`, `calfside`; the before/after grids of thigh, knee, calf; the compares `trovato-2022-f2a`, `-f2c`, `maalin-2020-f4front`, `snodgrass-2021-f1c` (already in `checks/refs/`). One line each of what still looks wrong.
- `kneeback` comes out blank in both looks (9.5 KB, three tries, 24 Dec): find out why (the camera may be inside something) and fix the view.
- Dropped: other places, build, labels, the full check (after the run's last merge).

## Rules
The brief rules (the explorer-step agent type has them). `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (absolute, no `..`). Make measuring scripts that finish within a minute. Commit after every working part, push the branch; do not merge, push main or move the tracker. Report under 600 words plus tables.

## Result (coordinator, 24 Dec 2026, merged)
Done, first round. Widths (y 71, 65, 35, 20, 12): 13.86, 13.27, 10.82, 8.87, 7.31 became 15.39, 14.61, 11.50, 7.43, 6.50 cm; depths moved the other way, so the girths stay the survey's (upper thigh 62.1, lower 41.2, calf 39.6, ankle 22.0 against 22.93, just inside 1 cm). The step above the ankle is gone. The thigh is 0.5 to 0.8 cm deeper than the aim (at the aim a ridge showed under the groin). Skin 38,796 triangles, package 395,609 bytes. Still: the knee's dimple and groove, a smooth inner thigh, a leaner calf from the side, the level fold under the buttocks (old).
