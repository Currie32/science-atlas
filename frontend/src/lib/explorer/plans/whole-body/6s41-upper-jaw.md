# Step 6s41: the upper jaw behind the nose (body level, the face)

Planned by the scheduled coordinator, 22 December 2026 (review 7, fault 3). One skin mesh: the only body-shape step running. Realism is decided from data, never asked (owner, 19 Dec).

## What is wrong now
- The cheek beside the nose's wing is as far forward as the upper lip: the alar crease to the tip is 2.88 cm against 3.52 (`noseAlaTip`, kesterke-2016, 3D norms of 222 young men). The face reads as a flat mask in `profile`, against `marcolin-2026` f11a.
- From the front (`face`, `faceclose`; `marcolin-2026` f11b) a wavy shadow line runs under the tip with two soft bumps at the nostril floors; the nostrils are hardly openings.
- In the solid look the cheeks and the area round the eyes are blotchy: dark patches with soft edges over the cheek and from the brow's end to the temple (`face`, `face3q`, `profile`). Shallow undulations where the face's masses and relief lines meet, or the opaque material's lighting: not known which.

## What to build (about an hour and a half)
1. **The upper jaw's front beside the nose 0.6 to 0.7 cm further back** (at y 158.5 to 160.5, z 1.5 to 3.5), blending into the cheekbone and the cheek, so that the alar crease to the tip comes to 3.52 within its SD. The midline does not move (the lips, the base of the nose, the chin, all profile angles); the mouth's corners may go back up to 0.3 cm with the jaw's curve. The nasolabial fold follows as a soft fold.
2. **Under the tip**: the columella and the nostril sills one soft form with no wavy line from the front; the nostrils two clear oval openings from below and a dark hint from the front. If the 0.25 cm grid cannot hold them, say what it holds and stop there.
3. **The blotches**: measure first. Along two lines over the left cheek (y 158 and y 162, z 2 to 7) print the field's normal every 0.1 cm and say if the dark patches follow undulations of the field (then smooth the masses or relief lines that make them, keeping the cheekbone and the temple) or the material (then write what you found and change nothing).
4. Sizes stay: every survey and angle test of the face, the ears, the eyes' opening, `bizygomaticBreadth`. Triangles under 40,000 (38,056 now), the body package under 400 KB.
5. **Tests**: the alar crease test (`kit/body.test.js` 1038) gets its real limit (within 1 SD of 3.52); it must fail on the old code.

## Files it may touch
`kit/body.js` (the face only), `kit/body.test.js`, `levels/body/skin.js` (the face tiers only), `levels/body/skin.test.js` (limits, with the reason), `levels/body/skin-scan.baseline.json`, `levels/levels.json`. **Not** `kit/brain.js`, `levels/body/runtime.js`, `levels/body/bake.js` or `levels/body/body.test.js` (6s40 works there at the same time).

## Acceptance
- A table: alar crease to tip, tip from base, bridge, wings, the three profile angles, mouth width, bizygomatic: before, after, source.
- `npm run heavy -- npx vitest related --run` on the changed files plus `kit/body.test.js`, `levels/body/skin.test.js`: green. eslint clean. Bake body twice. The skin scan, then `--write-baseline`; no region's count up without a reason.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s41/`, before (5231, `main`) and after, see-through (`r`) and solid (`s`, `SOLID=1 HIDEBRAIN=1`): `profile`, `profileclose`, `face`, `faceclose`, `face3q`, `face3qr`, `faceside3q`, `nostril`, `mouthclose`, `jaw3q`; the before/after grid of head and face and the reference compares `marcolin-2026-f11a`, `f11b`. Look at each: one line of what still looks wrong.
- Dropped: other places, build, the label checker (no label changes), the full check (after the merge).

## Numbers checked (22 December 2026, `main` at `ab65806`)
`kit/body.js`: the face's masses 153 to 167 (the front of the upper jaw 158, the cheekbone 159, the cheek 167), the relief lines 226 (the alar crease) and 228 (the nasolabial fold).

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5235, branch `cd-6s41`.

## Result (coordinator, 22 Dec 2026, merged)
Done; sent back once (the new nostril rims were torn close up). The alar crease to the tip 2.89 -> 3.43 cm (kesterke-2016: 3.52, SD 0.20); the midline and the profile angles unchanged; the mouth 5.60 -> 5.30 cm (wen-2015: 4.82). The blotches had two causes, neither the material: relief lines and a ledge under the cheekbone (softened), and the outer face tiers simplified on position only (they keep the field's normals now). Skin 39,050 triangles (cap 40,000); the body package 401,031 bytes with 6s40 and 6s42 (limit 409,600). Still: two soft columns from the wings to the lip; two ridges down the bridge; small sharp corners between wing and columella; the nostrils shallow hollows, not openings; a soft band under the cheekbone in profile. The 0.25 cm grid does not hold a thin nostril rim.
