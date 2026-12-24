# Step 6s49: the chest runs into the arm (body level, the trunk and the front of the shoulder)

Planned by the scheduled coordinator, 24 December 2026, morning, from whole-body review 8 (`realism-loop.md`, Review log, fault 1). One skin mesh: 6s51 (the hand) waits for this step.

## What is wrong now
`checks/shots/r9/s-chest.png`, `s-shoulderfront.png`, `s-chest3q.png`, `r-headtop.png`: the chest is an egg with the arms hung beside it. A deep curved groove runs from under the collarbone round the outer side of the chest down to the armpit, and the arm starts behind it. On a man the pectoral does not end there: it narrows into a thick flat band that crosses in front of the armpit and goes under the front edge of the deltoid to the upper arm. Its lower edge is the front fold of the armpit. From the front (`trovato-2022-f2a`, `maalin-2020-f4front`) chest and shoulder are one surface with a shallow line between them.

Two smaller faults of the same muscle: its lower border runs on as a level belt across the ribs to the side (`s-chest`, `s-flankf`, the default view), where a real one turns up toward the armpit; and the nipples sit too near the middle.

## The data (measured by the coordinator on `main` at `14164ad`, 24 Dec 2026; front surface x, the front is -x)
| y | z 9 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 140 | -7.7 | -7.0 | -7.0 | -7.2 | -7.3 | -7.2 | -6.9 | -6.4 | -6.0 | -5.9 | -5.9 | -5.8 | -5.5 |
| 138 | -9.9 | -8.7 | -7.8 | -7.1 | -6.7 | -6.5 | -6.5 | -6.4 | -6.4 | -6.3 | -6.3 | -6.3 | -6.1 |
| 136 | -11.4 | -10.5 | -9.9 | -8.9 | -7.4 | -6.2 | -5.9 | -5.8 | -6.0 | -6.1 | -6.2 | -6.3 | -6.3 |
| 134 | -12.6 | -11.9 | -11.4 | -10.7 | -9.6 | -7.7 | -5.1 | -3.8 | -4.3 | -4.9 | -5.5 | -6.0 | -6.3 |
| 132 | -13.4 | -12.9 | -12.5 | -11.9 | -10.9 | -9.3 | -6.3 | -2.6 | -3.4 | -4.1 | -4.9 | -5.6 | -6.1 |

Under the straight line from the chest at z 12 (z 9 at y 138) to the arm's fullest point (z 21 to 22) the surface lies up to about 1.5 cm at y 138, 2.5 at y 136, 4.8 at y 134.

The nipple: `beer-2001` (100 men aged 20 to 36; Plast Reconstr Surg 108(7):1947-52, doi 10.1097/00006534-200112000-00015, PubMed 11743381, abstract read by the coordinator): from the midline to the nipple A = 2.4 cm + 0.09 x the chest's girth. Ours is 104.7 cm round, so A = 11.8 cm; ours is at z 9.8.

## What to build (`kit/body.js`)
1. **The outer part of the pectoral**, a flat, thick band (a chain of blended solids or a tube of oval sections, about 2 cm thick; shape) from the sheet's outer edge (about z 11 to 13, y 127 to 138) narrowing to the front of the upper arm under the deltoid's front edge (about z 18 to 20, y 131 to 137). After it, over y 134 to 138, the front surface lies at most **1.2 cm** under the straight line named above, with one soft concave turn (the line between the muscles) and no second groove. It replaces 6s19's fifth solid if that is simpler.
2. **The front fold of the armpit** is its lower edge: from about (y 126, z 13.5) up and out to the arm at about (y 131 to 132, z 18), rounded (radius about 1 cm; no knife edge, no web). The armpit stays open behind it. The top of the gap seen from the front stays where 6s43's test has it (y 129 to 132), and the gap under it stays an open V.
3. **The lower border**: past about z 11 the fold under the chest fades and turns up toward the armpit; no level belt across the ribs at y 119 to 123 in `flankf`, `chest`, `defaultview`. (Find what makes the belt first: the sheet's edge, the row at 121, or the costal groove.)
4. **The nipple** at the arc length A = 11.8 cm (within 0.3) from the midline along the skin at its own height (`chestHeight`, unchanged).
5. **Sizes stay**: the tape of the chest 104.7 (within 0.5) and of the waist; the outline's depth from the side (6s48's test); bideltoid breadth; the arms do not move.
6. Skin under 40,000 triangles (39,112 now) and the package under 400 KB (396,063 of 409,600 bytes): spend at most 300 triangles. Leave the rest for 6s51.
7. **Tests** (`kit/body.test.js`): point 1's limit and point 4. The old code must fail both (give the old numbers). 6s19's test stays.

## Files it may touch
`kit/body.js` (trunk, the solids, the deltoid's front head and blend if needed), `kit/body.test.js`, `levels/body/skin.test.js` and `levels/body/body.test.js` (limits, with the reason), `levels/body/skin-scan.baseline.json` and `.allow.json`, `levels/levels.json`, `src/knowledge/sources.json` (`beer-2001`, Crossref-checked; the sibling step 6s50 adds the same entry with the same id), `src/knowledge/figures/body.json` (the nipple's distance), what `npm run knowledge` regenerates. **Not** `levels/body/runtime.js` or `bake.js` (6s50 is in them).

## Acceptance
- The table above, after. Tapes, side depth, bideltoid, armpit top: before and after.
- `npm run heavy -- npx vitest related --run` on the changed files, and the three body test files, green. eslint clean. Body baked twice with the same hash. The skin scan, then `--write-baseline`; no region's count up without a reason.
- Shots after (`r`, and `s` with `SOLID=1 HIDEBRAIN=1`) into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s49/`: `chest`, `chest3q`, `chest3qb`, `shoulderfront`, `shoulderfront3q`, `shoulder`, `axilla`, `sideclose`, `flankf`, `neckbase`, `headtop`, `front`, `side3q`, `refFront`, `defaultview`; before/after grids of chest and shoulders against `shots/r9`; the compares `trovato-2022-f2a`, `maalin-2020-f4front`. One line each of what still looks wrong.
- Dropped: other places, build, labels (no label changes), the full check (after the last merge).

## Numbers checked
The table (`bodySd` along x every 1 cm of z). `kit/body.js`: the pectoral sheets in `TORSO_RELIEF` (about 1155 to 1170), the rows (1236 to 1252), the solids (1257 to 1259), `bodySd` (1348), `armBlendAt` (1386). Tests: 6s19's at 908, 6s43's at 818, 6s48's.

## Rules
The brief rules (the explorer-step agent type has them). Heavy jobs through the lock; no npm install; nothing in /tmp; `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (that absolute path, no `..`), `CHROME=/usr/bin/google-chrome`; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. The "before" shots of every view exist already: `/home/user/science-atlas/.claude/worktrees/checks/shots/r9/` (`r-<view>.png` see-through, `s-<view>.png` solid, from `main` at `14164ad`): do not shoot them again; the reference figures are already in `checks/refs/`. Make measuring scripts that finish within a minute. Keep the report under 600 words plus tables. Effort: high. Port 5233, branch `cd-6s49`.

## Result (coordinator, 24 Dec 2026, merged)
Done, first round. The outer pectoral is a slab with a rounded rim (`PEC_BAND`, 2.4 cm thick) from the sheet's edge to the arm; its lower edge is the front fold of the armpit. Under the line from chest to arm the surface lies 0.45 to 0.69 cm at y 134 to 138 (was 1.76 to 5.17; limit 1.2). The belt across the ribs was the core's rows at y 121 and 125. The nipple 11.79 cm along the skin (was 9.95). Tape 105.19 cm (was 104.68; survey 105.9), waist, side depth, bideltoid and the armpit's top unchanged. Skin 39,260 triangles. 6s19's fifth solid stays: without it the back of the armpit creased. Still: a faint diagonal ridge under the deltoid's front edge (`shoulderfront`); the fold narrows to a thin, slightly web-like tip at the arm; the hollow under the outer collarbone nearly flat; the crease at the back of the armpit; the shoulder's top outline polygonal; the midline strip down chest and belly reads as a band; the pectoral's lower border softer than `maalin-2020` f4front's.
