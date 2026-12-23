# Step 6s45: the outer eye corners set back round the globe (body level, the face)

Planned by the scheduled coordinator, 23 December 2026 (review 7, fault 3: "the eyes too near the front of the face in profile"). One skin mesh: it starts from `main` after 6s43 (the chest) is merged. Realism is decided from data, never asked (owner, 19 Dec).

## What is wrong now
In `profile` (against `marcolin-2026` f11a) the face is a flat mask at the height of the eyes: the outer eye corner and the lateral rim of the socket stand nearly level with the front of the face, so the eye is a sliver at its very front, and from the front the face does not turn away at the temples. Two ridges run down the bridge of the nose, and two soft columns from the wings to the lip (`face`, `faceclose`).

## The data (read by the coordinator, 23 Dec 2026)
`jayaratne-2014`: Jayaratne YSN, Deutsch CK, Zwahlen RA, "Stereophotogrammetry-Based Facial Depth Measurements: A Novel Method for Quantifying Facial Projection", Surgical Innovation 21(1):59-64, doi 10.1177/1553350613475883 (Crossref checked: title, authors, journal, volume, issue, pages, online 18 Feb 2013; full text read from PMC3815515 through eutils). 41 young Hong Kong Chinese men, 3D photographs, straight distances (mean, SD, mm; right and left): **tragion to nasion 122.4 (4.0) and 120.9 (4.3); tragion to outer eye corner (exocanthion) 83.6 (3.7) and 84.1 (4.6)**; tragion to tragion 154.5 (5.4).
From these, with the outer corner 4.4 to 4.6 cm from the midline, the outer corner lies about **1.6 cm behind the nasion** front to back. No such figure was found for another group of men; the nose root of European men stands out more, so 1.6 is the low end for them.
Ours: the skin at the sellion x -9.48, at the outer corner (y 163.9, z 4.4) -8.47: only **1.0 cm** behind. The cornea's front (about -8.9) is 0.6 cm behind the nose root, and the globe's own side at z 4.4 is at about x -7.65, so the lids can follow the globe back without moving the eye.

The front of the skin now (x; the front is -x), by height and z:

| y | z 2.6 | 3.2 | 3.8 | 4.4 | 4.8 | 5.2 | 5.6 | 6.0 |
|---|---|---|---|---|---|---|---|---|
| 165.0 | -9.28 | -9.05 | -8.75 | -8.39 | -8.07 | -7.70 | -7.28 | -6.72 |
| 164.0 | -8.57 | -8.57 | -8.57 | -8.49 | -8.29 | -8.01 | -7.62 | -7.07 |
| 163.0 | -8.80 | -8.68 | -8.55 | -8.33 | -8.19 | -8.00 | -7.70 | -7.18 |
| 162.0 | -8.55 | -8.36 | -8.24 | -8.13 | -8.02 | -7.84 | -7.54 | -7.03 |

## What to build (`kit/body.js`, the face only)
1. **The outer corner 1.6 cm behind the sellion (within 0.15)**: x about -7.9 at (163.9, 4.4), the lids wrapping back round the globe; the lateral rim of the socket behind the corner, so that the skin goes on turning back to the temple (about -7.3 at z 5.2, y 164), with the brow's tail and the cheekbone's upper edge following softly. The globe (`EYE.c`), the pupils, the inner corner, the midline, the nose, `bizygomaticBreadth` and the head breadth do not move. A set-back like `faceSetback` (6s41) with soft windows is one way.
2. **The opening** keeps its shape from the front; its outer end now sits on the globe's side. If the globe lets it, make it longer toward the real fissure (2.4 cm now), without tearing the corner. The lash line, the lid margin (`kit/eye.js` `lidGeometry`) and the skin's cut stay joined: no white notch, no gap, no floating line.
3. **The bridge**: one smooth rounded ridge, not two (`FACE_NOSE` and `FACE_NOSEWALL` meet as two lines). The nose's measured distances hold.
4. **The columns from the wings to the lip**: soften them into the philtrum's own two faint ridges.
5. Sizes and tests stay: every survey and angle test of the face. Skin triangles under 40,000 and the package under 409,600 bytes (see where 6s43 and 6s44 left them).
6. **Tests** (`kit/body.test.js`): the outer corner's distance behind the sellion, 1.6 within 0.4 (about 1 SD of the source's distance); it must fail with the limit you set on the old code (1.0), so set the limit at 0.3 or less if the build allows. Add `jayaratne-2014` to `sources.json` and the figures (`tragionNasion` 12.17, `tragionExocanthion` 8.38, the means of the two sides) to `figures/body.json`.

## Files it may touch
`kit/body.js` (the face only), `kit/body.test.js`, `kit/eye.js` (the lids' margin only) and its test, `levels/body/skin.js` (the face tiers only), `levels/body/skin.test.js` (limits, with the reason), `levels/body/skin-scan.baseline.json`, `levels/levels.json`, `src/knowledge/figures/body.json`, `src/knowledge/sources.json`, what `npm run knowledge` regenerates.

## Acceptance
- The table above after, and one of: corner behind sellion, tragion distances, alar crease to tip, tip from base, bridge, wings, three profile angles, mouth, bizygomatic: before, after, source.
- `npm run heavy -- npx vitest related --run` on the changed files plus `kit/body.test.js`, `levels/body/skin.test.js`, `levels/body/body.test.js`: green. eslint clean. Bake body twice. The skin scan, then `--write-baseline`; no region's count up without a reason.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s45/`, before (5231, `main`) and after, see-through (`r`) and solid (`s`, `SOLID=1 HIDEBRAIN=1`): `profile`, `profileclose`, `face`, `faceclose`, `face3q`, `face3qr`, `faceside3q`, `eyeclose`, `eyeclose3q`, `temple`; the before/after grid of head and face and the compares `marcolin-2026-f11a`, `f11b`. One line each of what still looks wrong.
- Dropped: other places, build, the label checker (no label changes), the full check (after the merge).

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5237, branch `cd-6s45`.

## Result (coordinator, 23 Dec 2026, merged)
Done, first round. The outer corner 0.98 -> 1.42 cm behind the sellion (about 1.6; farther back the white of the eye shows through beside the lids, because the corner sits on the globe's side); it closes cleanly (it was torn, with a white notch); the lids follow the globe; one rounded ridge down the nose. The nose, lips, angles and bizygomatic did not move. Skin with 6s43: 39,078 triangles. Still: the inner corner jagged, with a small spike and a grey patch of globe; a soft vertical light band along the socket's outer rim; the nostril rim ragged and two blocky columns to the lip; the opening 2.4 cm (real about 3); the eye still a little nearer the front than `marcolin-2026` f11a's.
