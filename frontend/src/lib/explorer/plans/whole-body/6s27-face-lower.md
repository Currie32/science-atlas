# Step 6s27: the face, part 2: its breadth, the lips and the chin

The owner, 18 December 2026 (`docs/DECISIONS.md`): "The face could look more human. Remember that this should look quite realistic since it's the first level that people might see." 6s26 (merged 19 Dec) did the eyes and the face's colour; this step does the parts of `6s26-face-human.md` it left (items 3 and 4). One body step at a time (one skin mesh). Re-check every line number below on `main` first.

## What is wrong now (coordinator, from the 6s26 shots of 19 Dec)
Shots: `.claude/worktrees/checks/shots/6s26/after2/` (`solid-faceclose`, `solid-face`, `see-face`, `solid-profileclose`, `solid-face3q`, `solid-facebelow`). If they are gone (a reclaimed machine), take your own before shots first.
- **The lower lip and the chin are pads**: from the front the lower lip is a flat horizontal lozenge with square ends, and below it the chin pad is a second lozenge with a flat facet in its middle (`solid-faceclose`). A real lower lip is a full curve narrower than the mouth, with a soft shadowed hollow (the mentolabial sulcus) under it, then a rounded chin narrower than the jaw.
- **The mouth line** is a straight dark bar the width of the face's lower part; a real mouth has corners that turn in and up slightly, and an upper lip with a cupid's bow (6s23 mirrored it; check it shows).
- **The face looks narrow under a broad dome** from the front (`see-face`, `solid-face`). The survey has the face's breadth across the cheekbones: `bizygomaticBreadth` 14.26 cm (ANSUR II men, `gordon-2014`, `src/knowledge/figures/body.json`). Measure the skin's breadth at the zygomatic arches (the widest point of the face in front of the ears) and compare. There is no bigonial (jaw) breadth in `figures/body.json`: keep the jaw's width as shape, and do not invent a figure.
- An average adult man (owner, 18 Dec): fuller cheeks than a lean man, a soft nasolabial fold from the nose's wing toward the mouth's corner, a soft jaw line.

## What to build (biggest wins first; about an hour; split what is left)
1. **The lower lip and the chin**: the lower lip a full rounded curve, narrower than the mouth, fullest at the middle, its lower edge a soft curve into a shallow hollow under it; the chin a rounded pad narrower than the jaw, no flat facet, no square ends. Keep the lip colour (`FACE_COLOUR`) on the vermilion: move it with the lip if the lip moves.
2. **The mouth's corners** turn in slightly (a small hollow at each corner), the line between the lips a soft curve, not a bar.
3. **The face's breadth**: measure the bizygomatic breadth of the skin (the test's own definition: the widest x of the skin between the eyes' level and the nose's base, in front of the tragion); if it is narrow against 14.26 cm, widen the cheekbones toward it (within 1 cm of the survey); fuller cheeks for an average man (shape). Keep the head breadth (the dome) as it is.
4. **Keep**: the eyes and their opening (6s26: `EYE`, `EYE_OPEN`, `eye:lids`, the eye tests), the profile angles within their tests (`wen-2015`), the face tests (eyes, nose, mouth, chin and jaw, neck), the 6s23 no-crease test (limit 260 degrees per cm), the ears, the brain inside, the face tiers (`FACE_TIERS`).
5. **Meshing and size**: closed skin mesh, same bytes twice; skin under the 40,000 triangle cap; the body package under 400 KB (366 KB after 6s26).
6. **New tests**: the face's bizygomatic breadth within 1 cm of `bizygomaticBreadth` (read from `figures/body.json`, not a copied number); the lower lip narrower than the mouth; no flat facet on the chin (the surface normal turns smoothly across the chin pad).

## Files it may touch
`src/lib/explorer/kit/body.js` (the face: `FACE_MASS`, `faceMass`, `faceRelief`, `FACE_COLOUR`), `kit/body.test.js`, `src/lib/explorer/levels/body/` only if the colour moves (`runtime.js`), its tests, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). Not `kit/eye.js` except to keep the eye tests passing. If the engine or another place must change, stop and say why.

## Acceptance
- All body, kit, eye and skin tests pass, plus the new tests.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s27/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `face`, `faceclose`, `face3q`, `face3qr`, `profile`, `profileclose`, `faceside3q`, `facebelow`, `mouthclose`, `jaw3q`, and the default view (`shoot-steps.mjs` body step 1). Side-by-side compares for each, both looks; look at every one yourself. One line each of what still looks wrong compared with photos of an average adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; bake body twice (the second "up to date").
- Dropped: other places, build, label checker (no label change; run it if a part or label changes).

## Numbers checked (19 December 2026, on `main` after 6s26, body `body.1e53dc6abc`)
- `kit/body.js`: `FACE_MASS` about line 149, `EYE_OPEN` 180, `FACE_COLOUR` 223, `faceMass` 301, `faceRelief` 314.
- `src/knowledge/figures/body.json`: `headBreadth` 15.43 cm, `bizygomaticBreadth` 14.26 cm, `mentonSellionLength` (all `gordon-2014`, men's means). No bigonial breadth.

## Rules
The brief rules (the explorer-step agent type has them). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked. Commit after every working part and push the branch (`git push -u origin cd-6s27`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID), before you report. Keep the step to about an hour; if the lips and chin alone take the hour, stop there and say what is left.
