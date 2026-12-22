# Step 6s39: the skull refitted round the real cortex (body level)

Planned by the scheduled coordinator, 22 December 2026. It follows 6s38 (`6s38-cortex-outline.md`) and is built **on its branch** (`cd-6s39` starts from `cd-6s38`); the coordinator merges both together. One body step at a time (one skin mesh). Realism is decided from data, never asked (owner, 19 Dec).

## What is wrong now (before 6s38)
The skull is fitted round the cortex, which was too full at the top front and the top back, so the head is tall and boxy: a flat top, a steep forehead, the farthest-back point a blunt corner at y 168, about 3 cm above the top of the ear; 20.35 cm long at the brow against the survey's 19.95. With 6s38's cortex the poles are 1.8 cm lower.

## The figure to judge by (measured by the coordinator, 22 Dec 2026, from the MNI152 2009c T1 volume, `fonov-2011`, TemplateFlow, `ciric-2022`; both in `sources.json`)
The scalp's midline outline of an average young adult head, mapped onto **our** cortex's box like 6s38's table (brain units: 1 unit = 1.2196 cm; x front to back, y up). An average, a little blurred; good to about 0.2 units. It includes the MRI's own scalp and bone, so it is a check, not a fit target; ours stays the brain plus the sourced coverings.

| y | front x | back x |
|---|---|---|
| 5.76 | -0.84 | 2.96 |
| 5.17 | -2.62 | 4.28 |
| 4.58 | -4.02 | 5.05 |
| 3.99 | -5.10 | 5.67 |
| 3.39 | -5.80 | 6.14 |
| 2.80 | -6.42 | 6.52 |
| 2.21 | -6.89 | 6.91 |
| 1.62 | -7.28 | 7.22 |
| 1.03 | -7.59 | 7.46 |
| 0.44 | -7.82 | 7.61 |
| -0.15 | -7.97 | 7.77 |
| -0.74 | -8.05 | 7.92 |
| -1.33 | -8.13 | 8.00 |
| -1.92 | -8.13 | 8.08 |
| -2.51 | -8.13 | 8.08 |
| -3.10 | -8.21 | 8.00 |
| -3.69 | -8.13 | 7.92 |
| -4.28 | -8.05 | 7.84 |
| -4.87 | -7.82 | 7.77 |
top 5.977578947368422 at x 1.408021978021977

The top is at y about 5.98 near x 1.4. The back is farthest at y -2.0 to -2.6, **level with or just below the occipital pole**, and turns forward slowly above it; the forehead runs back from about y -1.

## What to build (about an hour)
1. Run `scripts/fit-head.mjs --write` for the new brain. Look again at `FRONT_W` (6s37 weighs the front 5 times, a fit setting made for the old forehead): keep, change or remove it, whichever keeps the brow, the nasofrontal angle and the glabella where the face's sources put them while the forehead follows the new cortex; say which.
2. `OCC_FILL` (`kit/body.js` line 1362, shape): keep, shrink or remove it; the new occiput may not need it. The nape stays a soft hollow under the occiput.
3. `BRAIN_UNITS` measured again (it should be unchanged within 0.05).
4. The face, the ears, the eyes, the neck and `headBreadth` (15.65 above the ears) keep their tests and their form. The temples and the temporal muscle must still meet the new vault without a step or a crease (the vault's widest level is lower now: check `temple`, `face3q`).
5. Closed skin, the same bytes twice; the triangle cap 40,000 and the package under 400 KB; the skin scan, then `--write-baseline`; no region's facet count may rise without a reason.
6. Tests: 6s35's and 6s37's midline tests in `kit/body.test.js`: new limits only where the shape got better, with old and new values in the comment. Add one: the head's farthest-back point no more than 1.5 cm above the occipital pole.

## Files it may touch
`src/lib/explorer/kit/body.js` (`HEAD_SH` by the script, `OCC_FILL`, `BRAIN_UNITS`, comments), `scripts/fit-head.mjs`, `src/lib/explorer/kit/body.test.js`, `src/lib/explorer/levels/body/body.test.js`, `src/lib/explorer/levels/body/skin.js` (only the face tiers' limits if the head moved out of them), `src/lib/explorer/levels/body/skin-scan.baseline.json`, `src/lib/explorer/levels/levels.json`, `scripts/shoot-body.mjs` (views; a new one is grouped in `body-photos.json` `viewRegions`). Not the cortex, unless a real fault of 6s38 shows up in the body: then say so and stop.

## Acceptance
- The midline table: ours before, ours after and the scalp figure at the same heights; the farthest-back point (x, y), the plateau's height range (within 0.3 cm of it), the nape's depth, the length at the brow (survey 19.95), the top's height (stature must hold), the breadth.
- `npm run heavy -- npx vitest related --run` on the changed files, plus `kit/brain.test.js`, `kit/body.test.js`, `levels/body/*.test.js`, `places/brain*.test.js`: all green now. eslint clean. Bake twice (the second "up to date").
- Label checker at body, `--sizes=1100x820`: 0 new problems.
- Shots at 1100x820, UI hidden, absolute out dir `/home/user/science-atlas/.claude/worktrees/checks/shots/6s39/`, before (`main`'s packages) and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `profile`, `profiler`, `headback`, `occiput`, `headsider`, `napeback3q`, `face`, `face3q`, `temple`, `refSide`, the default view; the heat shots of `profile`, `headback`, `face3q`; the before/after grids (`--regions=head-and-face,neck`) and the reference compares of `head and face`. Look at every one yourself; one line each of what still looks wrong.
- The brain inside the head is the brain level's: look at one see-through side shot and say so.
- Dropped: other places, build, the full check (after the merge).

## Numbers checked (22 December 2026, on `main` at `9f13cf5`)
- `kit/body.js`: `HEAD_SH` 75, `BRAIN_UNITS` 110, `OCC_FILL` 1362, `headSd` 1364. `scripts/fit-head.mjs`: `FRONT_W`.
- 6s37's midline: farthest back x 11.14 at y 168.15, the plateau 165.2 to 170.4, the nape 7.75 at y 155.85 (3.39 deep), 20.35 long at the brow, 20.77 at the dome, top 175.67; skin 35,708 triangles, data 344 KB.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Port 5235. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-6s39`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report.

## Result (coordinator, 22 Dec 2026, merged)
Done; sent back once (from the front the crown was pointed and a visible polygon). **Changed from the plan:** over the upper sides and the top front the MRI scalp outline (MNI152 2009c, `fonov-2011`) became a target: the skull there is the farther out of the brain plus the sourced covering and that scalp (the direct measurement of what is seen wins; the covering figures are single points). The tables are in `scripts/fit-head.mjs` (`SCALP_SIDE`, `SCALP_FRONT`); the side is within 0.23 cm of it and the top front within 0.2. Also: `FRONT_W` removed (it no longer matters), a smoothing weight (`SMOOTH` 0.3), the temporal-to-parietal covering blend moved to the brain's widest level (`SIDE_AT`, shape; without it the head was 15.85 cm wide), `OCC_FILL` replaced by two smaller ellipsoids fitted to the scalp's lower back (shape), the glabella relief halved (nasofrontal angle 137.2, source 137.9), a finer regularised vault tier. The farthest-back point 10.83 at y 166.65 (was 11.14 at 168.2), 0.3 cm below the occipital pole; the plateau 165.0 to 168.85; the nape 3.08 deep; 20.30 cm long at the brow (survey 19.95); breadth 15.65; top 175.66. Skin 38,056 triangles (cap 40,000), data 357 KB.
