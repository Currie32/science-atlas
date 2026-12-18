# Step 6s26: a face that looks human

The owner, 18 December 2026 (`docs/DECISIONS.md`): "The face could look more human. Remember that this should look quite realistic since it's the first level that people might see." **Visible at the default view and up close.** After 6s25 (one skin mesh). Re-check every line number below on `main` first.

## What is wrong now (coordinator, from review 4 and the 6s23 shots)
Shots: `.claude/worktrees/checks/shots/r5/` (`r-face.png`, `r-face3q.png`, `r-profile.png`, `r-faceclose.png`, `s-face.png`) and `.claude/worktrees/checks/shots/6s23/after2-s-*.png`, `after2-t-*.png`.
- **The eyes are dark crescent sockets**: the globe is part of the skin field (`FACE_GLOBE`, `FACE_CORNEA` in `faceMass`), so there is no eye to see, only skin shading in a hollow. Through the see-through skin the face reads as a mask with two shadows. A human face is read first by its eyes: an eye with a white, an iris and a pupil between two lids.
- **The mouth and lips are pads**: the lower lip and the chin pad read as separate lozenges; the lips have the skin's one tone, no red of the lips, no clear vermilion border.
- **No brows**: a smooth brow ridge with nothing on it; real brows (hair) are a dark band that frames the eyes.
- **The head's dome is broad over the face** (16.7 cm wide against ANSUR's 15.43; the sourced coverings): a bulb over a narrow face from the front. A known, sourced trade-off: do not change the skull here; check whether the face's own width (cheeks, jaw: ANSUR's bizygomatic and bigonial breadths if in `figures/body.json`) is narrow against the survey, which makes the dome look bigger.
- An average adult man (owner: "an average male"): fuller cheeks than a lean man, soft nasolabial folds, a soft jaw line; the eyes clearly eyes; lips with a darker red-brown tone and a soft border; brows as a darker band.

## What to build (pick the biggest wins first; keep it to about an hour, split what is left)
1. **The eyes, as eyes**: a separate eye object per side (own geometry: a globe with a white sclera, a coloured iris disc and a dark pupil, a slightly clear cornea bulge), at the globe's place and true size (the eyeball's size is "shape" today: 24 mm; use a Crossref-checked source for the adult eyeball's axial length and the iris diameter if one is found, else keep "shape"), seen through the lids' opening. The skin around the opening: the lids' margins sit on the globe (no gap showing the inside), the opening an almond with soft corners. The skin stays see-through, so the globe must also look right through the closed parts of the lids (it is behind them like the brain behind the skull).
2. **Colour on the skin where it matters**: if the skin material can take vertex colours (or a second small material on the same mesh), a darker red-brown on the lips (the vermilion), a darker band for the brows, and a little more colour on the cheeks; same transparency. If it cannot without changing the engine, say what it would take and skip it.
3. **Proportions**: measure the face's breadth at the cheekbones and at the jaw angles against ANSUR II (`src/knowledge/figures/body.json`: use only figures that are there; never invent one); widen within 1 cm of the survey if the face is narrow; fuller cheeks for an average man (shape).
4. **The lips and chin**: the lower lip a full curve narrower than the mouth, a soft hollow under it, the chin pad rounded and narrower than the jaw; no lozenge edges.
5. **Keep**: the profile angles within their tests (wen-2015), the face tests (eyes, nose, mouth, chin and jaw, neck), the 6s23 no-crease test, the ears, the brain inside, the face tiers.
6. **Meshing and size**: closed skin mesh, same bytes twice; skin under the 40,000 triangle cap; body data plus the new eye geometry under 400 KB.
7. **New tests**: the eye objects exist, are inside the socket (the globe's front no further forward than the lids' margins by more than a small limit, no skin vertex inside the globe in the opening), and the iris faces forward; any colour added is in the bake output and deterministic.

## Files it may touch
`src/lib/explorer/kit/body.js` (the face: `FACE_*`, `faceMass`, `faceRelief`), `kit/body.test.js`, `src/lib/explorer/levels/body/` (`bake.js`, `runtime.js` for the eye objects and colours; `skin.js` only for colours), their tests, `levels/levels.json` (the bake writes it), `src/knowledge/sources.json` only for a Crossref-checked eye source (never invent one), `scripts/shoot-body.mjs` (views). If the engine or another place must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new tests.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s26/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `face`, `faceclose`, `face3q`, `face3qr`, `profile`, `profileclose`, `faceside3q`, `facebelow`, `front`, `side3q`, and the default view (`shoot-steps.mjs` body step 1). Side-by-side compares for each, both looks; look at every one yourself. One line each of what still looks wrong compared with photos of an average adult man.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after 6s24, body `body.7436c04153`)
- `kit/body.js`: the face block from about line 135 (`FACE_MASS`, `FACE_GLOBE`, `FACE_CORNEA`, `FACE_RELIEF`, `faceMass`, `faceRelief`); the face tests from `kit/body.test.js` 935 (eyes) to 983 (chin and jaw).
- `levels/body/`: `bake.js`, `runtime.js`, `skin.js` (`FACE_TIERS`, `LIMB_TIERS`), `anchor.js` (the cord: an example of a separate object in the body package).

## Rules
The brief rules (the explorer-step agent type has them). Port 5247. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked. Commit after every working part and push the branch (`git push -u origin cd-6s26`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID), before you report. Keep the step to about an hour; if the eyes alone take the hour, stop there and say what is left.
