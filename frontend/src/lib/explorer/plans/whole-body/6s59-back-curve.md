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
