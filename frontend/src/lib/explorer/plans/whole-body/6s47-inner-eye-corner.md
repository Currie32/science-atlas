# Step 6s47: the inner corner of the eye, with its caruncle (body level, the face)

Planned by the scheduled coordinator, 23 December 2026, evening (`realism-loop.md`, "Eyes and face colour"). One skin mesh: the only step that changes `kit/body.js` while it runs.

## What is wrong now
`.claude/worktrees/checks/shots/plan23/r-eyeclose.png` and `s-eyeclose.png`: at the inner corner the skin's cut edge is torn (spikes, a loose flap over the white of the eye), a grey patch of globe shows beside it, the lids do not meet, and there is no caruncle. The opening is short: the eye looks round and small.

## The data (read by the coordinator, 23 Dec 2026)
- `kesterke-2016` (already in `sources.json`), Additional file 1, Table S6, men of 22 to 25, 3D photographs: **intercanthal width 33.01 mm (SD 3.01, n 221), outercanthal width 88.92 (3.88, n 216), palpebral fissure length 28.56 (1.80, n 216)**. So the inner corner is at **z 1.65** and the outer at **z 4.45**. Ours: inner about 2.0, outer 4.4; length 2.4.
- `alfarhan-2025` (new): Alfarhan A, Bajaeifer Y, Almeshari N, Alnahdi MA, Maktabi A, AlSulaiman N, "Clinicopathological correlation of caruncular lesions: a 22-year report from the Middle East", BMC Ophthalmology 25(1):213, 2025, doi 10.1186/s12886-025-04036-5 (Crossref checked; full text read, PMC12001536, Discussion): the lacrimal caruncle, in the lacus lacrimalis at the medial angle of the eye, is a small, reddish, smooth structure **about 5 mm high and 3 mm wide**.
- The globe is 1.21 cm in half width about z 3.2, so it ends at z 1.99. The 3 to 4 mm between it and the real inner corner are exactly the caruncle and the tear lake. That is why ours tears: the cut stops at the globe's edge, where there is nothing behind it.

## What to build
1. **The opening reaches the real inner corner** (`kit/body.js` `EYE_OPEN`, `eyeOpening`): from z 1.65 to 4.45 (each within 0.1), length 2.86 (within 0.15) measured in 3D between the corners. The inner end is not the almond's own tip: past the globe the two margins run nearly parallel, 2 to 3 mm apart, and close in a small round end, a little lower than the outer corner. The outer corner's depth (1.42 cm behind the sellion, 6s45), the lids over the globe, the pupil and iris do not move.
2. **What lies behind it**: a shallow closed pocket in the skin (no hole into the head, no torn edge), with the **caruncle** in it as part of the eye objects (`kit/eye.js`, new geometry in the `eye:lids` mesh or a mesh beside it): a soft, slightly lumpy pink-red mound about 5 mm high behind the lids and 3 mm wide (what shows between the lids is less high), and the semilunar fold, a thin paler crescent between it and the white. Moist, not glossy plastic. Shape beyond the two figures is marked "shape".
3. **The lid rim** (`lidGeometry`) follows the new outline all the way round the inner end, thinner there, the lash line fading out before the corner (there are no lashes along the tear lake), and covers the skin's cut edge everywhere: no spike, gap, white notch, floating line or grey patch.
4. If the 0.25 cm skin grid tears at the small end, do not fight it with triangles: cut the skin a little wider there and let the rim and the pocket's own mesh make the visible edge.
5. The mirrored right eye the same. Sizes and angles of the face's other tests stay. Skin triangles under 40,000; the package may grow **3,000 bytes at most**.
6. **Tests**: the corners' places and the fissure's length against the figures (added to `src/knowledge/figures/body.json`: `intercanthalWidth` 3.30, `outercanthalWidth` 8.89, `palpebralFissureLength` 2.86, source `kesterke-2016`); the old code must fail them; the caruncle's height and width; no ray from the front through the opening passes between the globe, the caruncle and the lids into the head.

## Files it may touch
`kit/body.js` (the eye only), `kit/body.test.js` (the eye only), `kit/eye.js` and its test, `levels/body/bake.js` and `runtime.js` (the eyes only), `levels/body/skin.js` (the face tiers only), `levels/body/skin.test.js` (limits, with the reason), `levels/body/body.test.js` (the eyes only), `levels/body/skin-scan.baseline.json` and `.allow.json`, `levels/levels.json`, `src/knowledge/figures/body.json`, `src/knowledge/sources.json`, what `npm run knowledge` regenerates. **Not** `kit/brain.js` (6s46 works there).

## Acceptance
- `npm run heavy -- npx vitest related --run` on the changed files plus `kit/eye.test.js`, `kit/body.test.js` (with `--testTimeout=60000` if another worker runs), `levels/body/skin.test.js`, `levels/body/body.test.js`: green. eslint clean. Bake body twice. The skin scan, then `--write-baseline`; no region's count up without a reason.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s47/`, before (5231, `main`) and after, see-through (`r`) and solid (`s`, `SOLID=1 HIDEBRAIN=1`): `eyeclose`, `eyeclose3q`, `faceclose`, `face`, `face3q`, `faceside3q`, `profile`; one before/after montage and the compare `marcolin-2026-f11b`. One line each of what still looks wrong.
- Dropped: other places, build, the label checker (no label changes), the full check (after the merge).

## Numbers checked
`EYE` (`kit/body.js` 188): centre (-7.65, 163.95, 3.2), half axes 1.15, 1.185, 1.21; `EYE_OPEN` (207): z 3.2, a 1.2, tilt 0.07; the relief's hollow at the inner corner at (163.75, 1.75), depth 0.35. Skin 39,078 triangles; package 391,938 of 409,600 bytes, of which `eye:lids` 9,292.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp; `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (that absolute path, with no `..` in it: with one, Chrome never answers and the shoot script fails with "webSocketDebuggerUrl"), `CHROME=/usr/bin/google-chrome`; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5235, branch `cd-6s47`.

## Result (coordinator, 23 Dec 2026, merged)
Done, first round. The opening runs from z 1.65 to 4.37 (2.79 cm long, was 2.26; the source 2.86), with a tear lake, a caruncle 4.6 by 3.1 mm and a semilunar fold; the torn edge, the loose flap and the grey patch are gone. Skin 39,128 triangles, package +664 bytes. The outer corner now 1.57 cm behind the sellion. Still: the inner end reads a little like a drawn keyhole (a long narrow neck inside an even, tube-like rim); a soft skin fold runs from it up to the brow (`eyeclose3q`); see-through, the caruncle shows as a small red lump beside the globe. The skin over the globe is 0.050 cm thick at its thinnest, on the test's limit.
