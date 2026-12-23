# Step 6s43: a chest as big round as an average man's (body level, the trunk)

Planned by the scheduled coordinator, 23 December 2026 (review 7, fault 2: the worst fault left). One skin mesh: the only body-shape step running. Realism is decided from data, never asked (owner, 19 Dec).

## What is wrong now
From the front and behind (`refFront`, `refBack`, `front`, `back`, `chest`) the man is a pear: the trunk is widest at the waist and hips and the arms hang off a narrow chest. The chest was built so that its **whole width** is the survey's `chestBreadth` (28.94 cm). That figure cannot be the skin's whole width: with the surveyed depth (25.38) even a full ellipse is only 85 cm round.

## The data (all read by the coordinator, 23 Dec 2026)
`hsiao-2023`: Hsiao H, Whisler R, Bradtmiller B, "Needs and Procedures for a National Anthropometry Study of Law Enforcement Officers", Human Factors 65(3):403-418, doi 10.1177/00187208211019157 (Crossref checked: title, authors, journal, volume, issue, pages, online 2 June 2021; full text read from PMC11061802 through eutils). Two tables:
- **Table 7, the men of our own survey (ANSUR II, n 4082): chest circumference 1059 mm (SD 87), waist circumference 941 mm (SD 112)**; the same table gives stature 1756, bideltoid 510 and crotch height 846, which are our `gordon-2014` figures, so it is the same data. (`waistCircumference` of the survey is at the navel, like our `waistBreadth` and `waistDepth`.)
- **Table 1, three male manikins measured with caliper and tape** (chest breadth x depth, circumference, mm): 332 x 238, 978; 341 x 271, 1045; 374 x 293, 1122. So a chest of 1059 is about **34 to 35 cm wide** where the arms do not press on it. The armpit is 2.3 to 5.4 cm above the chest height (nipples) in the three.
- Table 2: the survey's own allowable error is 15 mm for the chest circumference and 12 for the waist's.

Ours on `main` (a tape round the convex outline of the trunk; the script is `.claude/worktrees/checks/research/chest.mjs`, run from a `frontend/` with `npx vite-node <script> "$PWD"`):

| y | tape | half width | front | back | the arm's inner face |
|---|---|---|---|---|---|
| 105.65 (navel) | 97.5 | 16.36 | -14.24 | 12.04 | 23.5 |
| 110 | 94.4 | 15.30 | -13.74 | 12.67 | 22.6 |
| 114 | 92.0 | 14.72 | -13.30 | 12.58 | 21.5 |
| 118 | 93.7 | 15.14 | -13.25 | 12.55 | 19.7 |
| 122 | 94.7 | 15.39 | -13.05 | 12.70 | 18.1 |
| 125 | 95.5 | 15.07 | -13.69 | 12.80 | 17.5 |
| 129.11 (nipples) | 96.4 | 14.23 | -14.68 | 12.98 | 17.0 |
| 133 | 93.0 | 14.33 | -13.30 | 12.56 | 16.4 |

So **the chest is 9.5 cm too small round and the waist 3.4 cm too big**.

## What to build (`kit/body.js`; about an hour and a half)
1. **The chest: 105.9 cm round at `chestHeight`, within 1.5 cm**, the depth as it is (`chestDepth` within 1 cm). About 17 cm half width, and the wall between front and side fuller. The width comes from the right anatomy, not a balloon: the ribcage a broad flattened barrel (widest at about y 118 to 126, at the 7th to 9th ribs), and over it the **latissimus and teres major** running up and out from the lower ribs to the back of the armpit, with the pectoral's outer part running to the front of the armpit. From behind and from the front the outline goes from the waist up and out in one gentle line to the armpit: an average man's soft taper, not a bodybuilder's V.
2. **The armpit**: at y 129 the arm's inner face is at z 17.0, so the trunk's side meets the arm there. Real: with the arms a little away, the side of the chest touches the inner arm just under the armpit, and the gap opens below as a narrow V. Put the armpit's top at y 129 to 132 (was about 134) with soft front and back folds, and let the gap open steadily below it (at y 125 at least 0.7 cm, so the 0.25 cm grid holds it; wider at every lower height). No thin slit with parallel walls, no web, no crease. The arms do not move, and their circumference tests hold.
3. **The waist: 94.1 cm round at `waistHeight`, within 1.2 cm**, breadth and depth unchanged (within 1 cm each): the section is too square; make it rounder (the squareness numbers of the rows, the belly's reliefs). Between waist and hips no new band.
4. **The rows in between** (y 108 to 141) follow in one smooth change; the waist stays the one narrowest place in width. The upper chest runs under the collarbones and the deltoid without a groove (6s19's test), the shoulder blades and the back's furrow stay soft.
5. **The figures**: add `chestCircumference` 105.9 and `waistCircumference` 94.1 to `src/knowledge/figures/body.json` (`source` `hsiao-2023`, `where` "Table 7, ANSUR2 men, n 4082"), and `hsiao-2023` to `sources.json` with what was read. Say in the note of `chestBreadth` that it is a caliper breadth and is not used as the skin's whole width, and why (the arithmetic above). `kit/body.js` `FIG` follows.
6. **Tests** (`kit/body.test.js`): the chest breadth test (line 506) becomes the chest and waist circumferences (a tape round the convex outline of the trunk without the arms; find a way that does not count the arm where they touch, for example the hull of the torso piece alone); must fail on the old code (96.4, 97.5). Redo with real anatomy, each with its reason: line 759 ("the ribs at 118 as wide as the chest"), 595 to 597, 6s16's flank test (665) and any that forced the narrow chest. Add: the gap under the armpit opens steadily.
7. **Budget**: the skin has 39,050 triangles (cap 40,000) and the package 401,031 of 409,600 bytes. Step 6s44 changes the brain in the same package at the same time and may use about 3 KB. If you go over, save where nobody sees it (a coarser error on the trunk's broad smooth back or the thighs) and show with the scan that nothing got worse; do not raise a limit.

## Files it may touch
`kit/body.js` (the torso; the deltoid's and the arm's join only if the armpit needs it), `kit/body.test.js`, `levels/body/skin.js` (tiers or shift only), `levels/body/skin.test.js` (limits, with the reason), `levels/body/skin-scan.baseline.json`, `levels/body/skin-scan.allow.json` (the armpit's fold, if it moved), `levels/body/body.test.js` (trunk numbers only), `levels/levels.json`, `src/knowledge/figures/body.json`, `src/knowledge/sources.json`, what `npm run knowledge` regenerates. **Not** `kit/brain.js`, `places/brain.js`, `levels/body/runtime.js` or `levels/body/bake.js` (6s44 works on the brain at the same time).

## Acceptance
- The table above again, after. Plus chest and waist against the source.
- `npm run heavy -- npx vitest related --run` on the changed files plus `kit/body.test.js`, `levels/body/skin.test.js`, `levels/body/body.test.js`: green. eslint clean. Bake body twice (same bytes). The skin scan, then `--write-baseline`; no region's count up without a reason.
- Shots at 1100x820, see-through (`r`) and solid (`s`, `SOLID=1 HIDEBRAIN=1`): `front`, `back`, `side`, `side3q`, `back3q`, `chest`, `chest3q`, `abdomen`, `backclose`, `sideclose`, `axilla`, `refFront`, `refBack`, `refSide`, `defaultview`. **Before: already shot** in `/home/user/science-atlas/.claude/worktrees/checks/shots/6s43/before/`; after into `.../6s43/after/`. The before/after grids, and the reference compares of the chest, back and whole body (`maalin-2020` f4front and the others the list names). Look at each: does he read as an average man (chest a little wider than the waist, arms hanging from it)? One line each of what still looks wrong.
- Dropped: other places, build, the label checker unless a label anchor moved, the full check (after the merge).

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5233, branch `cd-6s43`.

## Result (coordinator, 23 Dec 2026, merged)
Done; sent back once (the arm's new blend ran a step round the whole upper arm, and an edge across the upper back). The chest 96.4 -> 104.8 cm round (105.9), the waist 97.5 -> 95.2 (94.1), depths kept; the half width at the nipples 16.8; the armpit's top at y 129.2, the gap opening as a V below it. The shoulder-blade ellipsoid is gone (it made two oval pads on the wider back). Skin 39,106 triangles. Still: the pectoral a pointed cone in profile; the blades flat and faint; the armpit's top a thin dark line close up; the taper gentle.
