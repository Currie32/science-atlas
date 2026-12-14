# Step 6s5: real hands and feet

The owner (14 Dec 2026, chat): "The body still isn't very realistic. Look at the torso and fingers. You should verify work more before calling it done." 6s4 did the torso; this step does the hands and feet. One subagent turn. **Visible** at `#body`. Starts after 6s4 is merged (the same skin mesh).

## What is wrong now (the coordinator's shot `.claude/worktrees/checks/shots/owner-look/now-handclose.png`, `now-handpalm.png`)
- The four fingers are near-straight parallel tubes of almost one thickness, hanging side by side like sausages; the curl (`spec` bends 8-44°) hardly shows; no finger pads, no nails, no creases at the joints; the knuckles are bumps on a flat box.
- The thumb is a single sausage sticking out from the wrist end of the palm, not rising from the thenar pad at the side of the palm.
- The palm is a rounded flat box (`palm` knots); the back of the hand has no tendons or the dip between the metacarpals; the wrist joins the forearm with no narrowing.
- The toes are tubes merged into one paddle (`smin(..., 0.8 * s)` in `footSd` with 1 cm radii and 2 cm spacing): no clefts between them, no nails, no toe pads.

## What to build (`kit/body.js` `digit`, `handPiece`, `handSd`, `footPiece`, `footSd`; pure, symmetric in z)
1. **Fingers** of real proportions (phalanx length ratios from a source if one is found and checked, else "shape"): tapered from base to tip, flattened a little front-to-back, a fleshy pad on the palm side of each segment and the tip, the joints a little wider than the shafts, a nail plate on the back of each tip (a slightly raised, flatter area: geometry only), a relaxed curl that increases from the index to the little finger and **clearly** shows from the side, a slight spread (fingers not touching along their length, but not splayed).
2. **Thumb** rising from the thenar eminence at the side of the palm (its metacarpal inside the pad), two segments, rotated so its nail faces sideways (about 90° from the fingers' nails), resting forward and a little in.
3. **Palm and back of the hand**: the palm hollow between the thenar and hypothenar pads and the pad below the fingers; the back slightly domed with the knuckles as a gentle arc; the wrist narrower than the palm, with the forearm's taper.
4. **Toes**: separate toes with clefts (no web beyond the first joint), the big toe thicker and slightly turned up at the tip, the lesser toes curled down a little with pads, nail plates; the ball of the foot as a pad.
5. Meshing: the 0.25 cm grid may be too coarse for clefts between fingers and toes; if so mesh the hands and feet with a finer grid in their own boxes, joined without cracks (prove it in `skin.test.js`), or another way you prove. Closed mesh; package ≤ 400 KB.
6. Keep `handLength`, `handBreadth`, `footLength`, `footBreadth`, `bimalleolarBreadth` (tests: within 0.5 cm); the hand does not touch the thigh.

## Files it may touch
`src/lib/explorer/kit/body.js` (hand and foot only), `kit/body.test.js`, `src/knowledge/figures/body.json` (new ANSUR figures only), `src/knowledge/sources.json` (only a source you checked on Crossref, with its DOI), `src/lib/explorer/levels/body/skin.js`, `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `public/data/*` (regenerated only). If anything else must change, stop and say why.

## Acceptance (verify more than before)
- All body and skin tests pass (as 6s2's list, plus the new ones above).
- Shots at 1100x820 with the UI hidden, before (your worktree first) and after: the hand from the back, the palm, the thumb side, the little-finger side, from below (fingertips); the foot from above, the inner side, the outer side, the front (toes); and the whole body at the default view. Coordinator's script: `/tmp/claude-0/-home-user-science-atlas/ab70ddef-f54e-5c40-9f1b-e1bcba43489d/scratchpad/shoot-body.mjs` (copy it; point its imports at your worktree; the body faces -x).
- In the report, one line per after-shot: what a person would see wrong compared with photos of a relaxed adult male hand and foot. Fix what you can before reporting; do not report done while the fingers read as parallel tubes or the toes as one paddle.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL).
- Dropped: other places, build.

## Numbers checked (14 December 2026, before 6s4; re-check the line numbers after 6s4 merges)
- `kit/body.js`: `digit` line 75, `handPiece` 91 (finger `spec` radii 0.56-0.95 cm, bends 8-44°, `prop` [0.47, 0.30, 0.23]; thumb from [1.9, -2.9, 0.9]), `handSd` 126 (fingers `smin` 0.3 s, thumb 0.6 s), `footPiece` 151 (toe radii 0.58-1.42 cm), `footSd` 184 (toes `smin` 0.8 s).
- `FIG.handLength 19.33, handBreadth 8.83, footLength 27.12, footBreadth 10.19, bimalleolarBreadth 7.48` (ANSUR II men's means).
- `levels/body/skin.js`: `CELL` 0.25 cm, `SLAB` 12 cm, grid `SHIFT` [0.0611, 0.0407, 0.0523] (6s2).

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp except reading the coordinator's script (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
