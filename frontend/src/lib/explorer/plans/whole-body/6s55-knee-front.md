# Step 6s55: the front of the knee (body level)

Planned by the coordinator, 28 December 2026, from whole-body review 9 ([realism-loop.md](realism-loop.md), fault 3). After 6s54 (both change `kit/body/leg.js`).

## What is wrong now
The lower thigh hangs over the kneecap (`kneeside`, `kneefront`, `legfront`): the kneecap sits in a hollow under a shelf, with a dark dimple on each side. On a straight standing leg (`trovato-2022-f2a`, `f2b`) the thigh's front runs down to the kneecap in one slope, the kneecap is the foremost point of the knee or level with the thigh just above it, and the vastus medialis ends as a soft teardrop above its inner corner.

## Numbers checked (review 9, on the field `bodySd` at `20a814f5`; cm; y height, z out from the midline, minus x the front)

| Where | x at y 53 | x at y 47 | step back |
|---|---|---|---|
| kneecap, z 7.6 | -7.0 | -5.4 | 1.6 |
| inner side, z 5 | -6.5 | -3.4 | 3.1 |
| outer side, z 10.5 | -6.7 | -2.9 | 3.8 |

- The cause: the four front muscles of the thigh (the first four of `LEG_SOLIDS`, `kit/body/leg.js`) end over the joint. Without them y 52 is at -6.0 / -4.9 / -4.9 (tried).
- The lower thigh's girth, 40.93, is surveyed and measured at y 52.5: its test stays, so what leaves the front has to go to the sides and the back at that height.

Measured again on the present code (29 Dec 2026, `5ebaa892`, after 6s53, 6s54 and 6s56): the same to 0.01 cm (steps 1.60, 3.14, 3.83; front x at y 53 -7.03 / -6.60 / -6.74, at y 47 -5.43 / -3.46 / -2.91), the girth at 52.5 41.23. The fault is unchanged and so are the targets. The dark dimples are the two carves beside the patellar tendon (`LEG_CARVES`, blend 3.4): with them removed from the old field the dimples go.

## What to build
1. The front muscles end higher and run out to a thin edge (the quadriceps tendon) above the kneecap; the vastus medialis lower than the lateralis.
2. The kneecap a low rounded shield, level with or just in front of what is above it; the patellar tendon and the tuberosity below as now.
3. The two hollows beside the tendon shallower or gone, once the shelf is gone: no dark dimples.
4. The rows of `LEG_ROWS` near y 50 to 56 take up the girth. The front outline of 6s52 (widths at y 71, 65, 50, 35, 13) stays in its tests.
5. Tests: the step back from y 53 to 47 at z 5 and 10.5 under 1.8 and at the kneecap under 0.6; the kneecap in front of both sides at y 49.6. The old code must fail them.

The shapes are ours ("shape"): cite no source for them.

## Files it may touch
`kit/body/leg.js`, `kit/body/leg.test.js`, `levels/body/skin.test.js`, `skin-scan.baseline.json` / `.allow.json`, `levels/levels.json`, `src/assets/first-body.*` (remade by its script if the first picture moves), this plan.

## Acceptance
- Before/after grids and reference compares of the knee, thigh and calf regions, both looks; the views `kneeside`, `kneefront`, `kneeback`, `legfront`, `side`, the default view.
- The table above, after. The skin scan of `knee`, `thigh`: no new hot spot.
- Triangles and package inside the limits. Related tests, eslint, the label check of `body` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). The skin stays see-through. One extra round of your own at most.

## Result (29 Dec 2026)
Done, with these changes from the plan.
- `kit/body/leg.js`: the rectus femoris and the lateralis end higher (about y 57 and 54), the medialis is smaller and lower at the inner side, the central muscle over the joint is replaced by a thin tendon strip. The rows from 45 to 60 are fuller at the front and squarer, and wider at the outer side from 51 to 57 (without it the knee read as a knob under a notch from the three-quarter side). The kneecap is lower and flatter (prot 0.6, rz 2.5), the patellar tendon a narrower strap (rz 1.7, prot 0.45), the condyle knobs broader and lower.
- **The two carves beside the patellar tendon are gone** (not only shallower): with any depth they read as two dark dimples or pits. So the old test "the patellar tendon stands in front of the leg beside it by over 1 cm" (which only those carves reached) is now over 0.35 cm; the tendon is a soft strap. The quadriceps tendon is faint and the hollows above the kneecap are not built.
- Tests: the new one (6s55) passes; the old code fails it (steps 1.60, 3.14, 3.82). The kneecap-in-front-of-both-sides part passes on the old code too (a guard).

| | before | after | limit |
|---|---|---|---|
| step back y 53 to 47: kneecap (z 7.6) / inner (z 5) / outer (z 10.5) (cm) | 1.60 / 3.14 / 3.83 | 0.24 / 1.15 / 0.52 | 0.6 / 1.8 / 1.8 |
| front at y 49.6: z 5 / 7.6 / 10.5 (cm) | -5.05 / -6.51 / -5.18 | -6.02 / -6.93 / -6.00 | kneecap in front of both |
| girth at y 52.5 (survey 40.93) | 41.23 | 41.26 | within 1 |
| hollow along y in the knee front (front x against the chord 2.5 cm up and down, worst, cm) | 1.15 | 0.44 | none |
| normal turn round the knee (degrees per cm; inner-back / anywhere) | 34.8 / 56.7 | 35.5 / 35.5 | 36 / 62 |
| skin triangles | 39,086 | 38,932 | 40,000 |
| package (bytes) | about 360,000 | 359,096 | 409,600 |

Skin scan (before to after): knee worst crease 58.6 / 56.6 to 33.7 / 31.8 degrees per cm, no count over a limit in knee or calf (calf_R had 3 sliver edges); thigh_L has 2 sliver edges near the groin at y 79 to 81 (the simplifier's; the field there is unchanged). Baseline rewritten.

Left: the kneecap is soft and reads faintly from the front; no quadriceps tendon hollow, no crease behind the knee, the head of the fibula still a small separate knob (as before).
