# Step 6s29: the fingers and knuckles

From review 5 (`realism-loop.md`, 19 Dec 2026, fault 3) and the hands' known faults (after 6s14 and 6s24). The owner wants `#body` to look like a real average adult man (`docs/DECISIONS.md`, 18 Dec). One body step at a time (one skin mesh). Re-check every line number below on `main` first.

## What is wrong now (coordinator, from `.claude/worktrees/checks/shots/r6/`, 19 Dec; git-ignored, so take your own before shots)
- **The fingers are equal parallel tubes from the back** (`s-handback`, `r-handback`): the index, middle and ring fingers look nearly the same length and run side by side like sausages; no knuckle bumps over the MCP joints when the hand hangs relaxed, no narrowing at the shafts between the PIP and DIP joints, the tips round blobs.
- **From the palm side** (`s-handpalm`, `r-handpalm`): the fingers are smooth sausages with no pads between the creases; the thenar ball flat (known).
- Known since 6s24: the knuckles a soft arc, not separate bumps; the free thumb a little short and wide (`handclose`); the nails rounded rectangles.

## What to build (biggest wins first; about an hour; split what is left)
1. **Finger lengths and the knuckle line**: a relaxed adult hand from the back shows the middle finger clearly longest, the index and ring a little shorter (the ring usually a little longer than the index in men), the little finger ending near the ring finger's DIP joint; the MCP knuckles lie on an arc that falls away toward the little finger. Check what the spec gives now (`spec` in `handPiece`: lengths 0.90, 1.00, 0.93, 0.75 of the middle finger and the MCP positions `a` 9.30, 9.70, 9.25, 8.40) against what the shots show, find why they read as equal (the curl, the MCP `a` positions, the camera), and fix that. Keep `handLength` (wrist to the middle fingertip, 19.33 cm) and `handBreadth` (8.83 cm) exactly as the tests hold them. No source for the finger ratios is in `figures/body.json`: shape, marked in the code; do not invent one (a Crossref-checked source may be added if read in full).
2. **Knuckles and shafts**: the MCP knuckles separate soft bumps over the back of the hand's edge (only when the finger is bent at the MCP is the bump strong; relaxed, they are low), the PIP joints a little wider than the shafts, the shafts a little narrower between joints, the tips a soft taper to a rounded pad (not a ball).
3. **The pad side**: the soft pads of each segment between the creases (the crease carve exists, `creasesOf` near line 370); fingers that read as jointed from the palm.
4. **Keep**: the hand's plate and its tiers (`LIMB_TIERS`, 6s24's shading tests), the thumb and its web (6s14), the nails, the wrist, the creases test limits, the toes (`finger` is shared with the toes: change the toes only if their tests still pass and their shots are unchanged).
5. **Meshing and size**: closed skin, same bytes twice, skin under the 40,000 cap, package under 400 KB. The budget is `docs/CHECKS.md` 8d (6s32): the skin is 32,684 triangles, so there are about 7,300 to spend; the fingers are in the rest of the body (error 0.12 with the field's normals, about 6.5 triangles per cm2), with no tier of their own. Spend only what the shots need and say in the report how many triangles the step used. Run the skin scan and write its baseline again (`npm run heavy -- node scripts/scan-skin.mjs --name=main --write-baseline`, CHECKS.md 8c); no region's facet count may rise without a reason in the report; heat shots (`HEAT=`) of the hand views before and after.
6. **New tests**: the middle fingertip farthest from the wrist, the ring's tip beyond the index's, the little finger's tip short of the ring's DIP joint (each measured along the hand's axis on the skin field); each finger narrower at its shaft than at its PIP joint.

## Files it may touch
`src/lib/explorer/kit/body.js` (`finger` about line 378, `handPiece` about 399, the finger `spec` about 406 to 411, `handSd` about 460), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (`LIMB_TIERS` only), `levels/body/skin.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). Not the face. If the engine or another place must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new tests.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s29/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `hand`, `handback`, `handbackc`, `handpalm`, `handthumb`, `handpinky`, `handtips`, `handclose`, `front`, and the toes `toetopc`, `footinner` (unchanged), and the default view (`shoot-steps.mjs` body step 1). Side-by-side compares for each, both looks; look at every one yourself. One line each of what still looks wrong compared with photos of an average adult man's relaxed hand.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; bake body twice (the second "up to date").
- Dropped: other places, build, label checker (no label change).

## Numbers checked (21 December 2026, on `main` at `ec98f28` after 6s32, body `body.8b3d62b09c`)
- `kit/body.js`: `creasesOf` line 372, `finger` 380, `handPiece` 401, `sec` 405, `spec` 408 to 413, `prop` 414, `handSd` 462; `FIG.handLength` 19.33, `FIG.handBreadth` 8.83 (line 24).
- Skin 32,684 triangles (6s32); package 317 KB. Fingers 1,669 + 1,664 triangles (scan, 6s32).

### Earlier (19 December 2026, on `main` after 6s28, body `body.c14e497c1a`)
- `kit/body.js`: `finger` line 378, `handPiece` 399, `sec` 403, `spec` 406 to 411, `prop` 412, `handSd` 460; `FIG.handLength` 19.33, `FIG.handBreadth` 8.83 (line 24; `figures/body.json`, `gordon-2014`).
- Skin 39,126 triangles (6s28 report); package data 363,899 bytes.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake. Commit after every working part and push the branch (`git push -u origin cd-6s29`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID), before you report. Keep the step to about an hour.
