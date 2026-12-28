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
