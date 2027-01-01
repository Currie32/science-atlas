# Step 6s59: the curve of the back (body level)

Planned by the coordinator, 30 December 2026, from whole-body review 10 ([realism-loop.md](realism-loop.md), fault 1), for after [6s58](6s58-cord-line.md) (the cord no longer follows the skin). A skin step of middle size: shape only.

## What is wrong now
From the side the back is a straight board (`side`, `flank`, `ownerside`, `refSide`; `snodgrass-2021-f1a`, `trovato-2022-f2b`, `maalin-2020-f4side`). The outline of the back lies between x 12.3 and 12.9 from y 134 to 108, 11.5 at 102 to 104, 13.9 at 88 to 90, 11.6 at 82. On the midline the hump is 11.7 at y 128.5 and the deepest point 10.2 at y 97, over the sacrum instead of the loin: a lumbar arrow (hump to hollow, level) of 1.5 cm.

## Numbers checked
| What | Value | Source |
|---|---|---|
| Lumbar arrow, men, standing | 4.12 ± 1.26 cm (n 980) | 10.3389/fresc.2026.1930857 (Crossref: Front Rehabil Sci 7, 2026) |
| the same | 4.28 ± 1.16 cm (n 85, aged 22 to 35) | 10.1038/s41598-023-31491-1 (Crossref: Sci Rep 13, 2023) |
| Height of the deepest point | about y 106 to 112: our estimate, no source found | |
| Held by tests (`torso.test.js`) | waist depth 23.78 ± 1, waist girth 94.1 ± 1.2, buttock depth 24.58 ± 1 | |

Before starting, read how each paper defines the arrow (from which vertical line) and measure ours the same way; put both sources into `sources.json` once their text has been read. Skin room: about 340 triangles under the phone limit, so no new tier.

## What to build
1. The arrow 3 to 4 cm, deepest in the loin, running in one curve into a sacrum that slopes back to the buttock. What the loin loses, the belly's front and the upper back's rounding share, so that the waist's depth and girth stay in their tests; the belly must not become a pot.
2. The erectors as two soft columns on either side of the hollow, fading over the sacrum; no hard groove beside them.
3. The buttock's upper slope starts from the new sacrum; judge its fold again (review 10, fault 7), change it only if the new slope makes it worse.

## Files it may touch
`kit/body/torso.js` (core rows from line 373, erectors at 216 and 227, spine groove at 243, `GLUTE_BAND` from 303) and its test, `levels/body/skin.test.js`, `skin-scan.baseline.json` / `.allow.json`, `src/knowledge/sources.json`, `levels/levels.json`, `src/assets/first-body.*`, this plan.

## Acceptance
Grids before and after of the back, belly, flank, hip and whole-body regions in both looks; the reference compares named above; the skin scan with no new hot spot; a test of the arrow and its height (the present shape must fail it); the body's phone limits; related tests, eslint, labels of `body` at 1100x820. Look at the first shape from the side before any fine work.

## Rules
The brief rules. One extra round of your own at most.

## Result (1 January 2027)
Done. The arrow is measured as both studies define it: on the midline of the back, the level distance from the kyphotic apex to the lumbar apex, from a vertical line (full texts read; `yin-2026`, `roggio-2023` in `sources.json`, on the skin's card). The height of the deepest point now has a source too: `yin-2026` puts the men's lumbar apex 42.0 ± 3.4 cm below the C7 spine (so about y 106 to 110 here).

| | before | after | held by |
|---|---|---|---|
| Lumbar arrow (cm) | 1.5 | 3.6 (apexes 12.38 at y 132, 8.77 at y 108) | new test "6s59", 3 to 4.5 |
| Waist depth / girth (cm) | 23.45 / 95.2 | 23.05 / 94.25 | 23.78 ± 1, 94.1 ± 1.2 |
| Buttock depth (cm) | 25.33 | 25.31 | 24.58 ± 1 |
| Outline depth at the nipples (cm) | under 27 | 26.97 | 26.2 to 27.0 |
| Columns over the midline furrow at y 108 / 124 (cm) | 1.9 / 0.9 | 1.4 / 0.7 | 6s12 test, its pin 1.8 lowered to 1.1 to 1.7 (a 2 cm furrow read as a hard groove) |
| Skin triangles / package (bytes) | 41,098 / n.a. | 41,036 / 369,981 | 43,000 / 409,600 |

What changed, all in `kit/body/torso.js` (every number is shape): the core rows from y 97 to 137.5 (the loin up to 2 cm forward at the back, the front 0.8 cm forward at the waist, the upper back up to 0.45 cm back); a broad midline bump at y 132; the spine furrow shallower; the erector ridges and relief lower; the gluteal slab's upper rows (y 94 to 102) fuller at z 4 to 12 and its fade moved up from y 99–103 to 100–105, so the buttock's upper slope starts at the sacrum. The fold itself is unchanged: the new slope does not make it worse.

## Next round (left over, for a later step)
- From behind, close (`backlow`, `buttockclose`, solid): the top of the buttocks and the sacrum read as two flat squarish plates with small dimples.
- From the side (`flank`): the turn from the loin into the buttock at about y 103 is still a little quick; the buttock's fold is still a drawn arc (review 10, fault 7).
- The belly's front now reaches 0.85 cm in front of the chest's in the side silhouette (level before). Not a pot in the shots; judge it at the next review.
- Skin scan: high crease, facet and layer spots 38 as before; `belly_L` has three edge slivers and one inverted triangle at y 101 (the simplifier's; the field has no crease there), `neck` edge 3 to 5, `back_R` two facets over the low limit; `back_L` edge slivers 3 to 0. Baseline written again.
