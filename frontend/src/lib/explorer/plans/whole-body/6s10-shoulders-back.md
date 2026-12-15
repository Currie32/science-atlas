# Step 6s10: shoulder line and shoulder blades

From the realism-loop review of 15 Dec 2026 (`plans/whole-body/realism-loop.md`, Review log; shots `.claude/worktrees/checks/shots/review-1215/r-*.png`, git-ignored, may be gone). A smaller step. **Visible** at `#body`. After 6s9 (one skin mesh); if 6s8 already fixed the shoulder line, drop item 1.

## What is wrong now
- A thin hard line runs across the top of the chest from one shoulder to the other, over the collarbones, and on round the top of the back (`front`, `chest`, `chest3q`, `shoulder`, `neckbase`, `axilla`). It reads as a seam or a necklace, not anatomy. The 6s4 handoff called it "a faint line at the neck base". Probably where the trapezius, clavicle or pectoral pieces meet the torso with a small blend radius, or a slab or relief-mask edge (`addRelief`, `makeMask`); find it first with a scan of the surface across it, as 6s5b did for the ankle ring.
- The shoulder blades (`backclose`, `back`, `shoulderback`) are two near-rectangular raised plates with a hard rim, like armour pads. A real shoulder blade shows as a soft triangle: its spine as a ridge from the acromion inward, its inner (medial) border a gentle edge a few cm from the spine furrow, its lower angle a soft point, with the infraspinatus and teres muscles as soft fullness over it.
- The navel is a raised knob in front (`abdomen`, `thighfront`, `armfront`); it should be a hollow with a soft rim. Fix it here only if it is a small change in the torso's relief list; otherwise list it in the report.

- Update after 6s8 (15 Dec): 6s8 found a 0.3 cm jump in `torsoSd`'s far-field shortcut at the shoulder top (moved from 8 to 12 cm), which removed scratchy creases there; re-shoot `chest`, `shoulder` and `neckbase` first to see whether the shoulder line is gone. Also take on the flipped triangles 6s8 left (tiny dark specks at the shoulder top and below the elbow, about 5 in the upper body; not `ERROR` or grid shift; maybe `orient()` in `levels/body/skin.js`): find the cause and fix it (`skin.js` may change for this).

## What to build (`kit/body.js`, torso relief and shoulder girdle only)
1. Remove the shoulder-line seam at its cause (keep the collarbones' S-curve and the sternal notch from 6s4).
2. Rebuild the shoulder blades as soft triangles with a spine ridge, a medial border and a lower angle, blended into the back (no rim).
3. The navel as a hollow (if small).
4. Sizes: keep `biacromialBreadth`, `bideltoidBreadth`, `chestBreadth`, `chestDepth` within their current test tolerances. Every new size is "shape". Never invent a figure or a source.
5. Meshing: closed mesh, same bytes twice; triangle limit as left by 6s8 and 6s9.
6. The skin stays see-through (owner, 15 Dec).

## Files it may touch
`src/lib/explorer/kit/body.js` (torso relief, trapezius, clavicle, shoulder blade, navel), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass; a test that the surface across the old shoulder line is smooth (no step over 0.05 cm).
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs`, before and after: `front`, `back`, `chest`, `chest3q`, `neckbase`, `axilla`, `shoulder`, `shoulderback`, `backclose`, `abdomen`. One line each of what still looks wrong compared with photos of a lean adult man's back and shoulders.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (15 December 2026, re-checked on `main` after 6s7 and 6s9, merge `40b0894`)
- `kit/body.js` (1232 lines): relief helpers `makeMask` 824, `addRelief` 846, `prepRelief` 863; `torsoSd` 899 (its far-field shortcut and the 6s8 note at 901; the muscles loop 910); building the torso's muscles from 929; `torsoPiece` 1039; `pieces.trapezius` 1117, `clavicle` 1118; their unions in `bodySd` 1161 and 1162, the deltoid 1164. `levels/body/skin.js` `orient()` line 40.
- Skin after 6s9: about 31,700 triangles, `levels/body/body.test.js` cap 34,000 (package about 300 KB, cap 400 KB). 6s7 and 6s9 met closed-mesh failures and pinpricks from features thinner than about 2 cells (0.5 cm) and from pointed ellipsoid ends: keep relief broad, ends rounded.
- The legs (6s9) part at about 79 cm because the torso rows start at y 80 with a full-width bottom (crotch height 84.59). Not this step: noted for a later torso step.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start, before you report.
