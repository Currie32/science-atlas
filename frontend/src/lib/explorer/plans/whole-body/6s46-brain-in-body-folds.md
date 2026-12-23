# Step 6s46: the brain in the body gets the brain level's folds (body level, the brain)

Planned by the scheduled coordinator, 23 December 2026, evening (`realism-loop.md`, "The brain"). It can run beside a skin step: they share no source file except `levels/levels.json` and generated files.

## What is wrong now
In the head (`.claude/worktrees/checks/shots/plan23/r-profile.png`, `r-face3q.png`) the cortex has the 22 main sulci only, wide and soft, so it reads as a smooth cushion; on zooming into the brain level the same brain is suddenly covered in winding gyri. The rule is that a child level shows the same object as its parent.

## The cause (measured by the coordinator, 23 Dec 2026)
| Cortex, one hemisphere | triangles | of them on the flat medial face (z 0) | median edge on the outer side |
|---|---|---|---|
| low (body) | 13,900 | **6,894 (50 %)** | 0.272 units |
| high (brain) | 123,270 | 42,852 | 0.084 units |

Half of the low mesh is spent on a flat disc that needs almost no triangles. The low mesh's outer edge (0.27) is too long for the folds between the main sulci (one about every 0.9 units).

## What to build (`kit/brain.js`, the low detail)
1. **Free the flat face.** The low cortex's medial face (z 0) with as few triangles as its rim allows (a few hundred), still watertight with the outer side, still cut at the lobes' borders, its colour as now. Ways: leave out the disc's inner vertices and triangulate inside the rim; or start from a hemisphere; or the simplifier the skin uses (`levels/body/skin.js`) with the rim locked. Choose the simplest that keeps the closed mesh.
2. **Spend them on the outer side**: about 15,000 to 18,000 outer triangles a hemisphere, evenly spread (edge about 0.17 to 0.19), vertices near a sulcus's line drawn onto it as the high detail does (`snap`, scaled to this edge).
3. **The same sulci as the brain level**: the low detail uses the courses the high detail makes (the same random sequence, so the same main and secondary sulci in the same places), leaving out only what its mesh cannot hold (the short branches). Each groove widened just enough for the mesh and as deep as it can be without teeth, so that from the body's views the pattern of gyri is recognisably the brain level's own. `mainSulci()` keeps returning the main ones.
4. **Colour** by depth as now, so that the grooves read dark through the see-through skin.
5. **What must hold**: the cortex's box within 0.05 units of `BRAIN_UNITS`; no vertex outside the smooth surface; lobe borders; the lateral and central strips lying in their grooves; the temporal window and its `brain:temporalAlpha`; the brain level itself (high detail) **unchanged to the byte** (its snapshot does not move); the skull and skin tests of `kit/body.test.js` (the skin must not change: `skin.*` in the package the same bytes).
6. **Package**: 391,938 of 409,600 bytes now; this step may add **6,000 bytes at most** (a chest and an eye step follow). If the folds do not fit, take the triangles where they show least (the underside, behind the cerebellum).
7. **Tests** (`kit/brain.test.js`): under 1,000 low triangles on the medial face; the low mesh is closed; along the high detail's secondary sulci (60 % of points at least) the low surface is at least 0.08 units deeper than the crowns beside it (the old low must fail this); `cortexSag` and the low-detail tests brought up to the new mesh with the reason. Update the count in `levels/body/body.test.js` if it has one.

## Files it may touch
`kit/brain.js`, `kit/brain.test.js`, `levels/body/bake.js` and `runtime.js` (the brain only), `levels/body/body.test.js` (the brain only), `levels/levels.json`, what `npm run knowledge` regenerates. **Not** `kit/body.js`, `kit/eye.js`, the skin or its tests.

## Acceptance
- `npm run heavy -- npx vitest related --run` on the changed files, plus `kit/brain.test.js`, the brain place's tests, `levels/body/body.test.js`: green. eslint clean. Bake twice (same bytes). Package bytes and triangles before and after.
- Shots at 1100x820 into `/home/user/science-atlas/.claude/worktrees/checks/shots/6s46/` with `shoot-body.mjs`, before (5231, `main`) and after (yours): `profile`, `face3q`, `headfront3q`, `headback3q`, `headtop`, `defaultview`; and the brain level's default view beside `profile`. One before/after montage. Judge: is the brain in the head the same brain as the brain level's, seen through skin? One line each of what still looks wrong (teeth, facets, too dark, too faint).
- Dropped: the label checker, other places, build, the full check (after the merge); the skin scan (the skin does not change).

## Numbers checked
The table above (`kit/brain.js` `brainGeometry` low and high on `main` at `7ac1c30`); the lobes take 86,036 bytes of the package now; the low cortex is `DETAIL.low.cortex` 24; `sulcalCourses` returns early for the low detail; the high detail's whole build takes 1.2 s, so making its courses at bake time costs nothing at run time. The body scene has a budget of 400,000 triangles in software.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high. Heavy jobs through the lock; no npm install; nothing in /tmp; `export TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp` (that absolute path, with no `..` in it: with one, Chrome never answers and the shoot script fails with "webSocketDebuggerUrl"), `CHROME=/usr/bin/google-chrome`; stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch. Do not merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report. Keep the report under 600 words plus tables. Port 5233, branch `cd-6s46`.

## Result (coordinator, 23 Dec 2026, merged)
Done, first round. The body's brain has its own low mesh: 707 triangles on the medial face (was 6,894) and 17,191 outside (7,006), median edge 0.186 units; the brain level's main and secondary sulci in their own places, without the short side branches. 87.9 % of points along the secondary sulci are at least 0.08 units deeper than the crowns beside them (0 % before). The lobes' numbers are rounded (positions 1/64 unit, colours 1/64, normals about 1 degree) and the package grew by only 2,838 bytes. The brain level is unchanged to the byte. Still: the child-place glow washes the folds out in the middle of the side view; from the top no fissure shows between the hemispheres; the box of the cortex is written twice (`DETAIL.low.box` and `kit/body.js` `BRAIN_UNITS`).
