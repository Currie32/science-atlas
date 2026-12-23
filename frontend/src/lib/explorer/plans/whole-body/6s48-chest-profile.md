# Step 6s48: the chest in profile, a rounded muscle and not a cone (body level, the trunk)

Planned by the scheduled coordinator, 23 December 2026, evening (`realism-loop.md`, "Torso": the pectoral a pointed cone in profile). One skin mesh: it starts from `main` after 6s47 (the eye) is merged.

## What is wrong now
`.claude/worktrees/checks/shots/plan23/r-sideclose.png`, `s-bellyprofile.png`: from the side the chest rises in one straight slope from the neck to a point at the nipple and falls away under it at once, like a breast or a cone. A man's chest from the side is a long, gently convex curve: already full a hand's breadth under the collarbone, fullest over a broad stretch, then a short soft fold onto the ribs.

## The data (measured by the coordinator on `main` at `7ac1c30`, 23 Dec 2026)
The outline from the side (the frontmost and rearmost x over z 0 to 14; the front is -x):

| y | 144 | 142 | 140 | 138 | 136 | 134 | 132 | 130 | 128 | 126 | 124 | 122 | 120 | 118 | 112 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| front | -6.80 | -7.40 | -9.18 | -10.75 | -12.05 | -12.92 | -14.25 | -14.82 | -14.83 | -14.43 | -13.87 | -13.23 | -12.92 | -13.11 | -13.34 |
| depth, side outline | 16.92 | 17.76 | 19.95 | 22.42 | 24.03 | 25.20 | 26.95 | 27.70 | 27.59 | 27.01 | 26.47 | 25.85 | 25.47 | 25.61 | 25.93 |

- On the midline the depth at the nipples is 25.3 cm, the survey's `chestDepth` (25.38). But a caliper on the chest at the nipples and on the back touches the fullest points, not the midline, and there ours is **27.6 cm**. `hsiao-2023` Table 1 gives caliper depths of 27.1 cm for a chest of 104.5 cm round and 23.8 for 97.8. So the outline is 0.5 to 2 cm too deep at the nipples: that is the point of the cone. (The survey's own wording of the measure could not be read from the cloud; the two sources are reconciled by a depth between them.)

## What to build (`kit/body.js`, the trunk's rows, the two pectoral sheets, the clavicular head)
1. **The outline's depth at the nipples (y 129) 26.6 cm, within 0.4**: the front's fullest point back to about -14.1, the rest from the back only if the shoulder blades allow it without a flat spot.
2. **Fuller above, no point**: the front outline at y 138 about -11.2, at 134 about -13.2, 131 to 126 nearly level (within 0.25 cm of each other), then a soft fall of under 1.0 cm to y 121. The front line's slope changes by no more than about 12 degrees over any 2 cm between y 140 and 124. These are shape, inside the two depths.
3. **The girth stays**: the tape at the nipples 104.8 (survey 105.9; at least 104.4), so what the front loses goes into the breadth and the squareness of the rows (the half width up by 0.6 at most; the armpit gap of 6s43 stays open and the arms do not move), and the waist's 95.2.
4. The pectorals still read from the front and at three quarters: two flat sheets with a shallow furrow between, a soft lower border, the nipple relief in place; no breast, no shelf, no hollow under the border (6s20 and 6s25's tests).
5. Skin triangles under 40,000; the package may grow 1,500 bytes at most.
6. **Tests** (`kit/body.test.js`): the outline's depth at the nipples; the level stretch and the slope's turn of point 2. The old code must fail them.

## Files it may touch
`kit/body.js` (the trunk only), `kit/body.test.js` (the trunk only), `levels/body/skin.test.js` (limits, with the reason), `levels/body/skin-scan.baseline.json` and `.allow.json`, `levels/levels.json`, `src/knowledge/figures/body.json` (the note of `chestDepth` only), what `npm run knowledge` regenerates.

## Acceptance
- The table above after. Chest and waist tape, midline depths, half widths at y 129, 125, 122, 118: before, after, source.
- `npm run heavy -- npx vitest related --run` on the changed files plus `kit/body.test.js`, `levels/body/skin.test.js`, `levels/body/body.test.js`: green. eslint clean. Bake body twice. The skin scan, then `--write-baseline`; no region's count up without a reason.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s48/`, before (5231, `main`) and after, see-through (`r`) and solid (`s`, `SOLID=1 HIDEBRAIN=1`): `sideclose`, `bellyprofile`, `chest`, `chest3q`, `chest3qb`, `refSide`, `refFront`, `axilla`, `back3q`; the before/after grid of chest and belly and the compares `maalin-2020-f4side`, `snodgrass-2021-f1a`, `trovato-2022-f2b`. One line each of what still looks wrong.
- Dropped: other places, build, the label checker (no label changes), the full check (after the merge).

## Numbers checked
The tables above (`bodySd` along rays, every 1 cm in z). Pectoral sheets at `kit/body.js` 1174 (h 0.45, dome 2.0) and 1177 (h 0.7, dome 0.5); the clavicular head 1191; the tape test 519.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp; `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (that absolute path, with no `..` in it: with one, Chrome never answers and the shoot script fails with "webSocketDebuggerUrl"), `CHROME=/usr/bin/google-chrome`; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5237, branch `cd-6s48`.

## Result (coordinator, 23 Dec 2026, merged)
Done, first round. From the side the chest is one long curve: the outline 26.98 cm deep at the nipples (was 27.74; the test's limit is 27.0), nearly level from y 131 to 126, falling 0.91 cm to y 121 (1.85), the largest turn of slope 11.7 degrees (18.6). The tape stays 104.7 cm, the waist 95.2. The ellipsoid of the clavicular head is gone (it left a nick by the breastbone); the rows carry it. Skin 39,112 triangles, package 396,063 bytes. The row values come from a search against these figures: shape. Still: the fold under the chest a fairly quick turn; from the front the two pectorals read as rounded pads with a faint furrow; a faint change of shade under them (`chest3q`); a small pinch at the armpit fold (`axilla`); a few flipped slivers at the top of the armpit; the midline depth 25.12 (survey 25.38).
