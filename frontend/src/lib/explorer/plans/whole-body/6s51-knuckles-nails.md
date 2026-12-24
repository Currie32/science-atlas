# Step 6s51: knuckles and nails (body level, the hand)

Planned by the scheduled coordinator, 24 December 2026, morning, from whole-body review 8 (`realism-loop.md`, fault 2). One skin mesh: it starts from `main` after 6s49 and 6s50 are merged.

## What is wrong now
`checks/shots/r9/s-handrefback.png`, `s-handbackc.png`, `r-handrefback.png` against `black-2013-f2` and `f4a`: the back of the hand is one thick pad that ends in a curved ledge, and the fingers come out from under it like pegs. On a real hand each knuckle is its own rounded head with a shallow valley to the next, the back of the hand falls into those valleys well before the webs, and the finger leaves its knuckle in one line. The nails are short stubs that cannot be seen.

## The data (measured by the coordinator on `main` at `14164ad`; height of the back over the hand's middle plane, cm; a is the distance from the wrist)
| a | index b -3.3 | valley -2.2 | middle -1.12 | valley 0 | ring 1.06 | valley 2.1 | little 3.15 |
|---|---|---|---|---|---|---|---|
| 7.0 | 1.62 | 1.74 | 1.86 | 1.90 | 1.86 | 1.74 | 1.54 |
| 8.0 | 1.54 | 1.68 | 1.80 | 1.84 | 1.80 | 1.68 | 1.44 |
| 8.5 | 1.42 | 1.54 | 1.72 | 1.76 | 1.76 | 1.56 | 1.36 |
| 9.0 | 1.42 | 1.36 | 1.70 | 1.68 | 1.72 | 1.38 | 1.16 |
| 9.5 | 1.36 | 1.18 | 1.66 | 1.60 | 1.62 | 1.18 | 0.80 |
| 10.0 | 1.22 | 1.00 | 1.56 | 1.40 | 1.38 | 0.96 | 0.60 |
| 10.5 | 1.06 | 0.86 | 1.34 | 1.10 | 1.06 | 0.76 | 0.46 |
| 11.0 | 0.98 | 0.74 | 1.08 | 0.82 | 0.88 | 0.46 | 0.30 |

- The valleys are as high as the knuckles until a 9, then everything drops 0.6 to 0.8 cm within 1.5 cm: that is the ledge. The joints (MCP) are at a 9.25, 9.70, 9.20 and 8.40.
- Nails (width by length, men, left hand; PMC12212799, doi 10.1097/md.0000000000043189, Table 4; the source id is the one 6s50 added): index 1.00 by 1.22, middle 1.03 by 1.18, ring 0.96 by 1.16. Ours (`nailOf`): 1.02 by 0.67, 1.05 by 0.76, 0.98 by 0.74.

## What to build (`kit/body.js`, `handPiece` and `handSd`)
1. **Valleys**: from about a 6.5 the back sinks between the metacarpal heads, so at a = the MCP joint each knuckle stands 0.25 to 0.45 cm above the valleys beside it (shape), the index's and the middle's the strongest; the plate's far edge no longer shows as one arc.
2. **No ledge**: along each finger's own line the back falls from the knuckle to the first shaft with at most 0.30 cm in any 0.5 cm of a (0.26 at the middle finger now, but the valleys fall too), and its slope turns once, softly.
3. **The extensor tendons** a faint ridge to each knuckle, as now or a little clearer; no veins.
4. **Nail plates** of the sourced length and width, flat, with a small step at the sides and the free edge that the grid can hold (about 0.05 to 0.1 cm); the thumb's in proportion. They must sit exactly where 6s50 paints them: `skinColours` (end of `kit/body.js`) slides the painted nail toward the tip, its free edge 0.2 cm short of the finger's end, and does not use the old plate's centre. Move the plate there (one shared source for both: let `nailOf` own the place and size and `skinColours` read it), and keep 6s50's tests green. The fingertips' facets (`docs/LOOSE-ENDS.md`, 6s29) must not get worse.
5. The hand's length and breadth, the finger lengths, the clefts and the wrist stay (their tests).
6. Skin under 40,000 triangles and the package under 400 KB: `main` now has 39,260 triangles and 398,955 bytes of 409,600; take what the ledge frees; if short, raise the error of the palm side a little and say so.
7. **Tests**: knuckle over valley at the four joints; no fall over the limit of point 2; the nails' sizes. The old code must fail the first and the third.

## Files it may touch
`kit/body.js` (the hand only), `kit/body.test.js` (the hand only), `levels/body/skin.js` (the hand's tiers), `levels/body/skin.test.js`, `levels/body/skin-scan.baseline.json` and `.allow.json`, `levels/levels.json`, `src/knowledge/figures/body.json` (a note), what `npm run knowledge` regenerates.

## Acceptance
- The table above, after; hand length, breadth, finger lengths, nail sizes before and after.
- `npm run heavy -- npx vitest related --run` on the changed files and the three body test files: green. eslint clean. Body baked twice with the same hash. The skin scan, then `--write-baseline`.
- Shots after (`r`, and `s` with `SOLID=1 HIDEBRAIN=1`) into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s51/`: `handrefback`, `handback`, `handbackc`, `handclose`, `hand`, `handthumb`, `handpinky`, `handtips`, `thumbtip`, `handpalm`, `wristback`, `ownerside`; the before/after grid of wrist and hand; the compares `black-2013-f2`, `black-2013-f4a`. One line each of what still looks wrong.
- Dropped: other places, build, labels, the full check (after the last merge).

## Numbers checked
The table (`bodySd` in the hand's frame, script `checks/research/r9/hand.mjs <frontend>`, 2 s). `handPiece` at `kit/body.js` 452, `nailOf` 401 (its length is capped at 0.9 s or 0.3 of the segment), `handSd` 518 (line numbers from before 6s49 and 6s50); the palm's end `palmEnd` 10.6 with `HAND_END_R` 2.6.

## Rules
The brief rules (the explorer-step agent type has them). Heavy jobs through the lock; no npm install; nothing in /tmp; `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (that absolute path, no `..`), `CHROME=/usr/bin/google-chrome`; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. The reference figures are already in `checks/refs/`. Make measuring scripts that finish within a minute. Keep the report under 600 words plus tables. Before shots for this step: the merged `main` server on 5231, not `shots/r9` (6s49 and 6s50 have changed the chest and the colours since). Effort: high. Port 5237, branch `cd-6s51`.

## Result (coordinator, 24 Dec 2026, merged)
Done, first round. Valleys run between the metacarpal heads from a 6.5: each knuckle stands 0.27 to 0.43 cm over the valleys beside it (some were level or lower), and the back falls at most 0.26 cm in 0.5 cm of the hand (was 0.37). Nail plates at `li-2025`'s sizes (index 1.22 by 1.00 cm), one source for the shape and the colour (`nailOf`). To clear the ledge at the little finger its joint moved 0.25 cm toward the back and it bends 17 degrees (21). Hand length 19.40 (survey 19.33), breadth unchanged; skin 39,388 triangles, package 399,805 bytes; the fingers' facets over the high limit 191 to 113. Still: the valleys read as narrow, slightly corrugated grooves (`handrefback`); small glints where finger meets palm (`handbackc`); the nails squarish (`handtips`); the tendons faint, no veins; the fingers smooth tubes with no creases over the joints (`black-2013` f4a).
