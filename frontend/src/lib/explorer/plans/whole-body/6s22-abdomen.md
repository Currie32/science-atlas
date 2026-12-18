# Step 6s22: the front of the abdomen (the rectus a narrow lumpy strip with hard lines to the groin)

From whole-body review 4 (18 Dec 2026, third scheduled run; `plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/r5/`: `s-abdomen.png`, `s-chest.png`, `s-front.png`, `s-side3q.png`, `s-thighfront.png`, `r-abdomen.png`, `r-chest.png`, `r-front.png`). **Visible at the default view** (`front`: two lines down the belly to the groin, a column of lumps), clear up close and in the solid view. After 6s21 (one skin mesh). Re-check every line number below on `main` first.

## What is wrong now
- **The rectus reads as a narrow raised column** (`s-abdomen`, `s-chest`, `s-front`): from the front the six-pack is a strip about a third of the belly's width, its pads small irregular lumps (only z 0.8 to 3.2, each side), with an outer strip beside them.
- **Two hard, near-straight vertical lines** run from the ribs past the navel down to the groin and meet at the pubis (`s-abdomen`, `s-thighfront`, `r-front`): the outer edges of the rectus panel (`TORSO_RELIEF`, the panel polygon reaching z 5.2 to 6.4 with edge blur w 2.4, h 0.5) and of the 6s20 outer strip (z 2.8 to 6, w 3.6, h 0.7, down to y 98) stand side by side, so the edge shows twice and stays sharp all the way to the pubis. They read as seams.
- **A lump at the front of each hip** above the groin (`s-abdomen`, the lit side; `r-abdomen`): the anterior superior iliac spine bump (h 0.2, r 3) and the front part of the iliac crest ridge over the flank. Check whether it is a lump or a real, soft flank pad.
- A lean adult man from the front: each rectus is a broad, gently domed panel, about 7 to 9 cm wide at the navel and widest under the ribs, narrowing to about 3 cm each side at the pubis (shape: anatomy atlases; no measurement in `sources.json`, so every number is "shape"). Its outer border (the linea semilunaris) is a soft curved groove, convex outward, from the tip of the ninth rib cartilage down to the pubic tubercle, fading out below the navel. Three tendinous intersections cross the panel above and at the navel, as soft grooves running across most of its width, deepest near the linea alba and shallower outward; the pads between them broad rounded rectangles, not small lumps. Below the navel the lower belly is smooth with no intersections; the groin lines (the inguinal fold) run as a soft V from the front of the hip down to the pubis. The front of the hip is a small soft point, not a lump.

## Suspects (to be checked, not assumed)
- The panel polygon's narrow outline (outer border at z 5.2 to 6.4) and its edge blur, and the 6s20 outer strip lying on top of it with its own edge (two edges side by side).
- The pads only covering z 0.8 to 3.2 (6s20 kept the side profile smooth that way).
- The panel's outline below y 98 staying wide (z 5.2 at y 94) and ending square at the pubis (y 91).
- The ASIS relief (`c: [100.8, 12.4]`, h 0.2) and the iliac crest ridge (`TORSO_RIDGES`, the front part) for the hip lump; the inguinal fold groove (`TORSO_GROOVES`).

## What to build (`kit/body.js`; pure)
1. **Find the causes first**: (a) horizontal sections across the front of the belly (the surface's depth x at each z from 0 to 14, every 0.25 cm) at y 118, 114, 110, 106, 102, 98 and 94: the panel's width (where the surface turns down at its outer border) and every place the slope turns by more than about 20 degrees per cm (a crease or edge line); (b) the same across the hip front at y 100 to 106, z 8 to 16, for the lump. Switch off one suspect at a time. Record the findings (old numbers) in the report.
2. **Fix them at the cause**:
   - One rectus panel each side, broad and gently domed: its outer border about z 8 to 9 under the ribs (y 118), about z 7.5 at the navel (y 105.7), curving in to about z 3 at the pubis (shape), as **one** soft edge (no second, parallel edge from a strip on top of it). The border a soft groove above the navel that fades out below it.
   - Pads across most of the panel's width; the intersection grooves across the panel, deepest near the linea alba and fading outward. **Keep 6s20's side profile**: the test at `kit/body.test.js` (the profile, "6s20: the front of the trunk in profile ...") must still pass unchanged (no notch over 0.12 cm, no drop over 0.4 cm in 1 cm); fade the grooves toward the outer border so the frontmost line stays smooth.
   - Below the navel smooth (no lines down to the pubis); the inguinal fold a soft V from the hip's front to the pubis.
   - The front of the hip a small soft point (no lump standing proud of the flank), only if step 1 finds it is a lump.
3. **Sizes stay**: the waist breadth and depth, the chest breadth and depth and the hip breadth (`kit/body.test.js` "chest breadth and depth, waist breadth and depth, hip breadth are within 1 cm"; note the chest breadth is only 0.84 cm from its limit: do not widen the chest), the buttock depth, the abdomen test ("a rectus panel with a midline groove and a navel ... the groin lines to the pubis"), the iliac crest test, 6s16's flank test, 6s20's profile test. Every new number is "shape". Never invent a figure or a source.
4. **Keep**: the pectorals and the dent under their border, the navel, the linea alba, the serratus slips, the flanks, the pubic mound, the hips and thighs (6s21).
5. **Meshing**: closed mesh, same bytes twice; skin triangles under the test's cap (34,000); body data under 400 KB.
6. **New tests**: (a) the panel is broad: at y 110 and 114 its outer border (defined in the test as you measured it in step 1) is at z 7 or more; (b) one edge, no seam: along each of the horizontal sections of step 1 at y 110 to 98, the slope turns by under a limit (degrees per cm) everywhere outside z 0 to 1 (the linea alba); (c) the intersections still show: at y 112 or so the groove's depth across z 1 to 5 is at least a limit. Set every limit by measuring the old code first **with the test's own definition**: (a) and (b) must fail on the old code (say the old numbers in the test's name) and pass on the new.
7. The skin stays see-through (owner, 15 Dec). The body is symmetric (mirrored relief): check both sides in the shots.

## Files it may touch
`src/lib/explorer/kit/body.js` (`TORSO_RELIEF` (the rectus panel, the pads, the outer strip, the ASIS bump), `TORSO_RIDGES` (the iliac crest's front part), `TORSO_GROOVES` (the inguinal fold, the linea alba, an outer border groove if added)), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new tests.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s22/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `front`, `chest`, `abdomen`, `side3q`, `front3qr`, `chest3qb`, `bellyside`, `bellyprofile`, `sideclose`, `flankf`, `thighfront`, `crotchup`. Side-by-side compare images (before | after) for each, both looks. One line each of what still looks wrong compared with photos of a lean adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after the 6s21 merge, body `body.d241f914c1`)
- `kit/body.js` (1,324 lines): `TORSO_RELIEF` 1041 (the ASIS bump 1044, the rectus panel 1055, the pads 1060 to 1062, the outer strip 1063); `TORSO_RIDGES` 1079 (the iliac crest's front 1081); `TORSO_GROOVES` 1097 (the inguinal fold 1098, the linea alba 1100, the navel 1101, under the costal margin 1103); `addRelief` 909, `prepRelief` 926.
- Tests (`kit/body.test.js`): 449 (breadths within 1 cm), 459 (buttock depth), 527 (the abdomen), 541 (the iliac crest), 602 (6s16 flanks), 621 (6s20 profile).
- The navel at y 105.65 (`TORSO_GROOVES`). No source in `src/knowledge/sources.json` gives the rectus' width: all the widths above are "shape".

## Rules
The brief rules (the explorer-step agent type has them). Port 5237. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked (the main dev server on 5231 is running; leave it running). Commit after every working part and push the branch (`git push -u origin cd-6s22`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report. Keep the step to about an hour.
