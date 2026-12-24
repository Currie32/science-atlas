# Step 6s50: the skin's own colours (body level, the skin's shader)

Planned by the scheduled coordinator, 24 December 2026, morning, from whole-body review 8 (`realism-loop.md`, fault 3). It changes no shape, so it can run beside 6s49.

## What is wrong now
`checks/shots/r9/r-chest.png`, `r-hand.png`, `r-kneefront.png`, `r-toeclose.png`: outside the face the whole body is one flat orange-pink, like a shop dummy. The nipples are bumps with no areola, the nails cannot be seen, the knuckles, elbows and knees are the colour of the belly. Real skin is redder and a little darker over the knuckles, elbows, knees, heels and toes, paler on the inner side of the forearm and upper arm, and pinker on the palms, soles and fingertips.

## The data
- **Areola**: `beer-2001` (100 men; Plast Reconstr Surg 108(7):1947-52, doi 10.1097/00006534-200112000-00015, PubMed 11743381, abstract read by the coordinator): oval in 91 of 100, mean 27 mm across by 20 mm high.
- **Nails** (width by length, men, left hand; PMC12212799, doi 10.1097/md.0000000000043189, Table 4, 320 men, read by the coordinator): index 1.00 by 1.22 cm, middle 1.03 by 1.18, ring 0.96 by 1.16. The thumb, the little finger and the toes: no figure, shape (in proportion to the digit's width).
- The strength of each tint is shape: no source gives colours for this lit, see-through skin. Say so in the code.

## What to build
1. `kit/body.js`: **one new exported function at the end of the file**, `skinColours(frame)` (pure; 6s49 is editing the trunk above it, so touch nothing else there). It returns the places in body cm for the left side (+z), all derived from the frame, never typed in twice: the areola's centre (from the nipple bump in `TORSO_RELIEF`, because 6s49 moves it) and its half sizes; each nail's centre, axes and half sizes from the hand's and foot's own nail frames (`frame.pieces.hand.fingers[].nail`, `thumbNail`, the toes'), with the sizes above; and the soft patches: the finger knuckles, the olecranon, the kneecap, the heel, the ball of the foot, the palm, the fingertips, the inner forearm.
2. `levels/body/bake.js`: `extra.skinColours` (a few hundred bytes).
3. `levels/body/runtime.js`, `skinMaterial`: paint them by position, as the lips and brows are (6s26), mirrored by |z|.
   - The areola: a muted red-brown, clearly darker than the skin, with a soft irregular border and the nipple a little darker; it must read in the see-through look from the chest views and faintly from the `front` view.
   - The nails: a paler, slightly glossier pink plate with a soft pale half moon at the root and a thin pale free edge, sharp at its sides (they are real edges), only on the back of the digit (test the depth along the nail's normal, so the pad is not painted).
   - The patches: soft (each fades over at least its own radius), subtle: seen when compared with the skin beside them, never a spot with an outline.
   - Broad, very soft unevenness of tone over the whole body (low-frequency noise by position, a few percent), no pattern, no freckles.
   - **The opacity stays as it is** and the brain and cord stay as visible as before (owner, 15 Dec: "Keep the skin see through").
4. Cost: group the tests by region with an early `if` on y and |z|, so most fragments skip them. No loop over all nails for every fragment of the trunk. Package at most 1,500 bytes more (it is at 396,063 of 409,600, and 6s49 and 6s51 need room).
5. **The dark patches of the face in the solid look** (`docs/LOOSE-ENDS.md`, Shots): while in the shader, spend at most 15 minutes on finding whether they are the light or the normals, and write down what you find. Do not fix them here.
6. Tests: `skinColours` gives the areola on the skin's surface (within 0.3 cm of the nipple bump's top) and the sourced sizes; the nails on the back of each digit; the shader is the same twice; the package carries it.

## Files it may touch
`kit/body.js` (the new function only), `kit/body.test.js` (one new `describe` at the end), `levels/body/bake.js`, `levels/body/runtime.js`, `levels/body/body.test.js`, `levels/levels.json`, `src/knowledge/sources.json` (`beer-2001` and one id for the nail paper, both Crossref-checked), `src/knowledge/figures/body.json` (the areola and nail sizes), what `npm run knowledge` regenerates.

## Acceptance
- `npm run heavy -- npx vitest related --run` on the changed files and `levels/body/body.test.js`: green. eslint clean. Body baked twice with the same hash; the skin's mesh buffers unchanged (say how you checked).
- Shots after (`r`, and `s` with `SOLID=1 HIDEBRAIN=1`) into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s50/`: `front`, `defaultview`, `chest`, `chest3q`, `handrefback`, `handclose`, `handpalm`, `handtips`, `thumbtip`, `toeclose`, `foottop`, `footback`, `kneefront`, `elbowback`, `face`; before/after grids for chest, wrist and hand, knee, ankle and foot against `shots/r9`; the compares `black-2013-f2`, `black-2013-f4a`. One line each of what still looks wrong.
- `busyMs` of the default view (`__explorer.info()`) before and after: not more than 10 % up.
- Dropped: other places, build, labels, the skin scan (no shape changes), the full check (after the last merge).

## Numbers checked
Nail plates now (`nailOf`, length by width): index 0.67 by 1.02, middle 0.76 by 1.05, ring 0.74 by 0.98: about 40 % too short; 6s51 makes the plate itself longer, so take the painted size from the figures and not from the plate. The digit's last segment is 2.2 to 2.5 cm long. The nipple bump is at [129.11, 9.8] and 6s49 moves it out to about z 11.4.

## Rules
The brief rules (the explorer-step agent type has them). Heavy jobs through the lock; no npm install; nothing in /tmp; `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (that absolute path, no `..`), `CHROME=/usr/bin/google-chrome`; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. The "before" shots of every view exist already: `/home/user/science-atlas/.claude/worktrees/checks/shots/r9/` (`r-<view>.png` see-through, `s-<view>.png` solid, from `main` at `14164ad`): do not shoot them again; the reference figures are already in `checks/refs/`. Make measuring scripts that finish within a minute. Keep the report under 600 words plus tables. Effort: high. Port 5235, branch `cd-6s50`.

## Result (coordinator, 24 Dec 2026, merged)
Done, first round. Areolae (`beer-2001`, 27 by 20 mm), ten nails a side (`li-2025` for the three middle fingers) with a half moon and a pale free edge, soft redder knuckles, elbows, knees and heels, pinker palms, paler inner arms, a few percent of unevenness; the skin's mesh and opacity unchanged. The shader uses 154 vec4 uniforms (phones guarantee 224). The coordinator softened the elbow and knee tint (0.65 to 0.45: a red button at the elbow). At the merge with 6s49 the test of the areola's place failed (0.42 cm): it looked for the nipple across the chest's turn; it now measures the bump itself (0.05 cm, limit 0.15). Item 5: the dark patches of the face in the solid look are the light (small hollows on a dark, saturated colour), not the normals or the colour. Still: areolae and patches faint in the see-through look from the default distance; the toenails sit too far back on the toe (the old plates); the toenails' free edge a little bright.
