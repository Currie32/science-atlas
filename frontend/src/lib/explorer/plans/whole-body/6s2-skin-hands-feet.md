# Step 6s2: a realistic skin, part 2 (hands and feet)

The owner (14 Dec 2026, chat): "Yes make it more realistic" (see `6s1-skin-trunk-head.md`, merged 14 Dec). This step does the hands and feet. One subagent turn, about an hour. **Visible** at `#body`.

## What is wrong now
- A hand is one ellipsoid along the arm (`pieces.hand`, `ellipsoidAlong`): an egg, no palm, no fingers, no thumb.
- A foot is one flat ellipsoid (`pieces.foot`): no heel, no arch, no ball, no toes, no ankle bones.

## What to build (`kit/body.js`, pure, symmetric in z)
1. **Hand**, relaxed at the side (palm facing the thigh, fingers slightly curled, the thumb forward), along the arm's direction `frame.arm.dir` from the wrist:
   - a palm (a flattened box-ish blob, `handBreadth` across the knuckles, about 2.5 to 3 cm thick), the thenar (thumb) and hypothenar bulges;
   - four fingers, each three segments as tapered tubes (`tubeSd`) with knuckle bulges, a little curled; the middle finger's tip at `fingertip` (`handLength` from the wrist); index, ring and little shorter in the usual proportions (mark as shape unless sourced);
   - a thumb of two visible segments from the base of the palm, pointing forward and in.
   - Use ANSUR II hand figures if the survey has them (e.g. palm length, hand circumference) — only with the column name and the men's mean, the way `figures/body.json` does; otherwise "shape" in a comment. Never invent a figure or a source.
2. **Foot**: heel (rounded, behind the ankle), the medial arch (raised off the floor on the inner side), the lateral border on the floor, the ball, five toes (the big toe thicker, the others smaller, slightly curled), the ankle bones (malleoli: inner higher and further forward than the outer, `bimalleolarBreadth`), `footLength` and `footBreadth` kept. The sole flat at y = 0.
3. **Meshing** (`levels/body/skin.js`): 0.5 cm cells cannot show 1.5 to 2 cm fingers well. Mesh the hand and foot regions with finer cells (e.g. 0.2 to 0.25 cm, in their own small boxes) and join them to the rest without cracks or a double skin (e.g. mesh the body with the hands and feet cut away by planes and the hand/foot boxes with the rest cut away, sharing the cut planes so the vertices weld; or another way that you prove crack-free). Simplify to about 0.05 cm error as now. Package ≤ 400 KB (now 187 KB data + 10.8 KB manifest).

## Files it may touch
`src/lib/explorer/kit/body.js`, `kit/body.test.js`, `src/knowledge/figures/body.json` (new ANSUR figures only), `src/lib/explorer/levels/body/*`, `levels/levels.json` (the bake writes it), `src/knowledge/parts-index.json` and `public/data/*` (regenerated only). Not the head or trunk (6s1), not the brain. If anything else must change, stop and say why.

## Acceptance
- `kit/body.test.js` and `levels/body/body.test.js` pass: height 175.62 ± 1; hand length (wrist to middle fingertip along the arm) and breadth within 0.5 cm of `handLength`, `handBreadth`; foot length and breadth within 0.5 cm of `footLength`, `footBreadth`; sole at y = 0 ± 0.2; the hand does not touch the thigh (gap ≥ 0.5 cm); the mesh is watertight (every edge shared by exactly two triangles) and has no crack at the region seams (test it); same bytes twice; package size.
- Shots of `#body` at 1100x820 before (main checkout on port 5245) and after: the default view, a hand close up from the side and from the front, a foot close up from the side and from above; looked at by you; absolute paths.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820` (one call, `gtimeout 2400`, pass the URL).
- Dropped: other places, build.

## Realism (in the report)
Against an anatomy atlas's hand and foot surface anatomy: do they read as a hand and a foot at body scale and close up? Name what still looks wrong.

## Numbers checked (14 December 2026)
- `kit/body.js`: `FIG.handLength 19.33, handBreadth 8.83, footLength 27.12, footBreadth 10.19, bimalleolarBreadth 7.48` (line 22, ANSUR II men's means); `fingertip = along(wrist, F.handLength)` line 106; `pieces.hand` line 157 (ellipsoidAlong); `pieces.foot` line 163; `bodySd` uses them at lines ~220-226.
- `levels/body/skin.js`: `CELL` 0.5 cm, `SLAB` 36 cm (line 12), `skinMesh` line 17, slabs welded at the shared planes, simplified by meshoptimizer.
- 6s1: body package 187 KB data + 10.8 KB manifest; skin opacity 0.34; brain least gap 0.60 cm.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=.claude/worktrees/checks/chrome-tmp); stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy; do not move the tracker. Stop every server and Chrome you start.
