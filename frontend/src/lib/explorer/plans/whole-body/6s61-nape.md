# Step 6s61: the nape as one long hollow (body level)

Planned by the coordinator, 1 January 2027, from whole-body review 10 ([realism-loop.md](realism-loop.md), fault 3), for after 6s60. A small skin step: shape only.

## What is wrong now
In profile the back of the neck is two straight lines that meet in a corner. Measured on the field (midline, after 6s59; x to the back, cm):

| y | 165 | 162 | 160 | 158 | 157 | 156 | 155 | 154 | 153 | 152 | 150 | 148 | 146 | 144 | 142 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| back x | 10.55 | 9.93 | 9.20 | 8.35 | 7.95 | 7.77 | 7.93 | 8.36 | 8.75 | 8.99 | 9.25 | 9.36 | 9.63 | 10.20 | 10.40 |

It leans in by 23 degrees down to y 158 and out by 23 degrees at y 154: 46 degrees in 4 cm. Below it comes a flat shelf (y 150 to 147, 3 degrees), then a step (17 degrees at y 145) and a shelf again (y 142): two corners more.

## Numbers checked
| What | Value | Source |
|---|---|---|
| Cervical arrow: level distance from the kyphotic apex to the neck's deepest point, men 20 to 29 / 30 to 39 | 68.0 (middle half 55.8 to 78.7, n 126) / 69.7 mm (58.8 to 80.9, n 90) | 10.3390/ijerph20054131 (Crossref: Int J Environ Res Public Health 20, 2023), table 2, read as PMC10001505 (the table's head says cm; the values are mm) |
| the same, other studies | 5.4 ± 1.5 and 6.9 ± 1.9 cm | `yin-2026`, `roggio-2023` (review 10) |
| Ours now | 4.6 cm (12.38 at y 132 less 7.77 at y 156) | measured |
| C7 spine's height | y 151.7 (`cervicaleHeight`) | the survey |
| Neck's least girth | 39.76 ± 1 cm, held by `head.test.js` | the survey |
| Neck now at y 154 | half width 6.18, so 12.4 wide | measured |
| Height of the deepest point | y 154 to 157: our estimate | |

## What to build
1. One hollow from under the occiput (y about 161) to the C7 spine: arrow 5.4 to 6.2 cm, turning by at most 9 degrees per cm anywhere (the present shape must fail both).
2. C7 as a soft low bump at y 151 to 152, then one even slope into the upper back: no shelf at y 150 to 147, no step at y 145. Find what makes the step (the trapezius tube's upper end, or the torso's top row).
3. From behind, two soft columns (the neck's extensor muscles) with a faint furrow between them that fades above C7. Nothing drawn hard.
4. The girth that the back loses: first let the front of the neck come forward a little below the larynx (a neck leans forward), then the sides. The neck must not get wider as seen from the front: it already reads as a column.

Take care: the spinal cord's line (`levels/body/anchor.js`, `KNOTS`) must stay 2.5 to 6 cm under the skin of the back (its test); move its knots if needed, in one smooth curve. The occiput and the crown stay as they are (their tests in `head.test.js`). Skin room: about 340 triangles under the phone limit, so no new tier.

## Files it may touch
`kit/body/{head.js,index.js,torso.js}` and their tests, `levels/body/{anchor.js,body.test.js,skin.test.js}`, `skin-scan.baseline.json` / `.allow.json`, `src/knowledge/sources.json`, `levels/levels.json`, `src/assets/first-body.*`, this plan.

## Acceptance
Grids before and after of the head, neck, shoulder, back and whole-body regions in both looks; the compare with `marcolin-2026-f11a`; the skin scan with no new hot spot; the two tests above; the body's phone limits; related tests, eslint, labels of `body` at 1100x820. Look at the first shape from the side before any fine work.

## Rules
The brief rules. One extra round of your own at most.

## Next round (first worker, 1 January 2027; context ran out)

### Decided by the coordinator (after looking at `p3.png`)
The back is right in kind: one long curve, and the warp is accepted as the way to make it, with the changed "no step" test. The front is not: the throat came so far forward that the neck is a thick block under a short chin, and the Adam's apple has gone. The chin-to-neck angle is a measured figure and its limit stays. So:
1. **Front:** at most 0.7 cm forward at y 150.5 and at most 1.0 at y 146.5; `face.test.js` passes unchanged, and the Adam's apple shows again as before (its tests pass and it is seen in `profile`).
2. **The girth comes from two other places.** (a) The hollow's deepest point goes up to y 155 to 155.5 (now 153.9): the skin at y 151.7 then lies further back, and C7 reads as the end of the hollow. Arrow still 5.4 or more, turn still at most 9 degrees per cm. (b) The back corners of the neck's section, where the upper trapezius and the splenius lie (|z| 3.5 to 5.5, behind the widest point), fuller: a real neck is round there, and the width from the front does not change. That also gives the two columns their outer side.
3. If the girth then still misses by a few millimetres, measure it as the survey does: square to the neck's axis, just under the Adam's apple, not in a level plane. A neck that leans forward has a longer level section than a square one. Change the test to that only if its figure still lies within 1 cm of 39.76, and say by how much the two differ.
4. The jags at the notch of the breastbone in `neckside` and the sharp fold under the jaw (`jaw3q`) go: they should mostly go with the smaller front shift.
5. Then the acceptance: final shots, grids, the compare, scan and baseline, first picture, labels, related tests, eslint. Tidy the long comments in `head.js` to what a reader needs; cite the sources by their ids and add `10.3390/ijerph20054131` to `sources.json` and to the skin's card beside `yin-2026` (read it as PMC10001505 over the EBI XML route).
One hour. If 1 and 2 cannot both hold, keep the front as on `main`, let the arrow be as large as it can be from 5.0 up, say so, and finish.

### Done (committed)
- `kit/body/head.js`: "the nape (6s61)": `NAPE_ANGLES` (the midline's angle by height), `napeShape` (measures the parts' midline once, in `bodyFrame`) and `napeShift`. `kit/body/index.js`: `bodySd` reads the parts' field (`partsSd`) at `x + napeShift`, a warp that moves the skin forward. Back of the neck, two extensor columns (`NAPE_COLUMNS`), a C7 bump (`NAPE_C7`), and the front of the neck forward (`NAPE_FRONT`) to keep the girth.
- `kit/body/head.test.js`: the two new tests (arrow 5.4 to 6.2; turn at most 9 degrees per cm from y 161.5 to 138), and the "no step" test now ignores jumps deeper than 1 cm inside (a sample landed on the middle of the floor-of-the-mouth ellipsoid, where an ellipsoid's distance bound has no single value).
- Midline now: arrow 5.45 cm (was 4.62 by the test's measure), deepest x 6.93 at y 153.9, apex x 12.38 at y 131.9, turn at most 8.8 degrees per cm (was 20.7). Cord 3.24 to 5.50 cm under the skin with its knots unchanged. Occiput and crown tests pass.

### Still wrong: one failing test, the front of the neck
`face.test.js` "the chin and the jaw ... mentocervical angle" fails: 116.7 degrees (main 103.3; limit 94.3 + 15 = 109.3). The front moved as far forward at y 150.5 as at 146.5 (`NAPE_FRONT` d 1.75), so the neck's line under the chin starts 1.76 cm further forward.
The two limits that pull against each other:
- **Girth** (`head.test.js`, least 38.76): the least is at y 151.7, where the back moved 1.9 cm. Now 38.87. With less front shift at 151.7 it drops about 0.9 cm for each 1 cm less of depth.
- **Mentocervical angle**: at y 150.5 (chin - 1.5) the front may come about 0.8 cm forward if y 146.5 comes the same; more if y 146.5 comes further than y 150.5 (the probe: C = front at 150.5, N = at 146.5).
Ideas not tried: a front shift by height with more at 146.5 than at 150.5 (2.1 against 1.4) and 1.7 at 151.7; a little width behind the widest point at y 150 to 153 (a negative push at |z| about 4.5, which does not change the front silhouette); C7 kept a little further back (a slightly steeper slope under the deepest point, within 9 degrees per cm).
Also tried: front z fade 3.5 to 7.5 with the gate at x -8.5 moved the jaw (the chin pad's "flat facet" and the jaw's lower edge tests failed); the fade is now |z| 1.5 to 4.5 and the gate x -7.5 to -6, and both pass.

### Checks: state
- Passed on an earlier form of the shape (before the front's last change): `test:quiet related` 961 of 965. Its 3 failures: the two face tests above and `firstPicture.test.js` (run `npx -y node@22 scripts/make-first-picture.mjs` and commit `src/assets/first-body.*` once the shape is final). `skin.test.js` 6s57 (shoulder outline) failed once at |z| 18 (triangles only) and passed after `NAPE_COLUMNS.a` went 0.75 to 0.72.
- Not run on the final front: `head.test.js` and `face.test.js` ran (only the angle fails); `body.test.js`, `skin.test.js`, eslint, the related set.
- Skin scan (earlier form, a = 0.75): neck facet 0 to 2 (low), head crease 0 to 22 vertices over 250 deg/cm (none over 400) at (-4.7, 152.7, +-2.9), view `jaw3q`: the fold under the chin where the throat came forward; check it again after the front is settled, then `--write-baseline` (the baseline here is still main's; head crease was over the test's margin with it). 41,006 triangles (main 40,992).
- Not done: final shots, before/after grids, the compare with `marcolin-2026-f11a`, labels of `body` at 1100x820, `levels.json` is baked for the committed code (bake again after any change).

### Files for a fresh worker (in `.claude/worktrees/checks/`)
- "Before" shots from main, both looks, 51 views: `shots/6s61/before/` (the list: `6s61-views.txt`; script `6s61-shoot-before.sh <port> <folder name>` shoots the same list for "after").
- Probes (`6s61/`, `npx -y node@22`): `turn.mjs` (turn, arrow), `girth.mjs`, `mc.mjs` (the angle), `nape.mjs`, `cross.mjs` (cross sections, front line), `front.mjs`; `pair.py` (before | after sheet), `cmp.py` (scan counts against the baseline).
- Looked at (solid, mid-shape, `shots/6s61/try2`): the profile is now one long curve from the occiput into the upper back; the columns are faint from behind; two small jags on the front silhouette near the notch in `neckside` (clavicle or sternocleidomastoid at the front shift's z fade: look again).
- The dev server of port 5235 is stopped.
