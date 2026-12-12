# Step 6-0: the brain at its real width

Part of `../PLAN-whole-body.md`. The owner's decision (11 December 2026): widen the brain level's hemisphere to real proportions before it goes inside a true-size head. One subagent turn, about an hour. **A visible change** to the brain level (and where the hippocampus hangs in it).

## The problem
`places/brain.js` builds the left hemisphere as a deformed ellipsoid with half-axes `A = 6.0`, `B = 3.45`, `Cz = 3.0` units (1 unit = 1.25 cm), from `C0 = [0, 0.1, 0]`, with the flat medial face at z = 0 and the lateral side toward +z. So the hemisphere is 3.75 cm from the midline to its lateral surface. A real adult hemisphere is about 6.5 to 7 cm wide (whole brain about 13 to 14 cm wide), and about 16 to 17 cm long. The brain looks flattened, and at true size in a head it would leave a gap of about 3 cm each side.

## Change
1. **Sources first.** Find a published source for adult brain length, width and height (and, if available, the hemisphere's lateral extent and the hippocampus's distance from the midline), verified against Crossref, added to `src/knowledge/sources.json` with today's `verified` date. Never invent a source. Record the figures you use in the place's comment.
2. **Widen in z only:** set `Cz` so the hemisphere's lateral extent from the midline matches the source (about 5.2 to 5.6 units). Keep `A`, `B`, `C0`, the fold noise and the sulcus polylines unless a source says length or height is also off by more than 10 % (report it if so; don't change them in this step).
   - The fold noise is sampled at world positions, so the folds on the lateral face will change: that is expected. Check the folds still look like gyri and sulci, not stretched streaks (shots, by eye). If they stretch, sample the noise at `z / k` (k = new Cz / 3.0) so the pattern keeps its proportions.
   - Scale every other z inside the hemisphere by the same factor k: the hippocampus tube's control points, the entorhinal patch's position and z scale, the cerebellum and brainstem if they sit against the hemisphere (keep them touching; widen the cerebellum in proportion, it is part of the same brain).
3. **The hippocampus anchor:** `levels/hippocampus/bake.js` `anchorFor('brain', 'hippocampus', [1.3, -1.9, 1.15])`: scale its z by k, so the gold marker and the zoom land on the brain's hippocampus. This changes the hippocampus package (rebake through the lock). Its own content does not change.
4. **Camera and limits:** `VIEWS.brain` and `nav.bounds` (`max z 31`, `min z 0`) in `places/brain.js`: the hemisphere now bulges further toward the camera. Keep the default camera's framing (whole brain in view, the same `fitWidth` unless it clips); update the bounds comment's extent (`~12.5 x 9.0 x 3.1 units`) to the new numbers.
5. **Text:** the brain's `text` and `what` keep saying "stylised" but must not contradict the new proportions. If they give sizes, check them.
6. **Labels:** regenerate `pins/brain.json` with `npm run labels:pins` (the picture changes on purpose), and `pins/hippocampus.json` only if it changes.

## Files it may touch
`places/brain.js`, `levels/hippocampus/bake.js` (the anchor's z only), `src/knowledge/sources.json` (new keys only), `pins/brain.json` (regenerated), `levels/levels.json` (rebake), `places.test.js` or `hippocampus.test.js` only if a number there encodes the old width (say which and why).

## Acceptance
- A small test: the hemisphere's lateral extent (max z of the cortex vertices) × 1.25 cm is within the source's range; the hippocampus tube lies inside the hemisphere (every control point has `sd < 0`, or is inside the ellipsoid before folds); the anchor's z equals the tube's z at the anchor point within 0.1 units.
- `npm run heavy -- npx vitest related --run places/brain.js levels/hippocampus/bake.js`.
- Bake: `npm run heavy -- npm run bake:levels` (only the hippocampus package should change; report sizes).
- **Browser** (port 5235, one Chrome run at a time, through the lock): there is no baseline store in this repo yet, so take a **before** set of `brain` step shots (default view, and the zoom toward the hippocampus marker) at 1100x820 on your branch before changing code, then the after set. Look at both; say what changed. Zoom frames brain → hippocampus (`shoot-anchor-zoom` or `shoot-zoom`) after the change: the zoom must land on the hippocampus.
- Label checker on `brain` and `hippocampus` at 1440x900 and 1100x820: no new problems beyond `frontend/scripts/label-known.json`.
- Bounds check on `brain` (`check-explorer-bounds.mjs --only=brain`).
- Shots to `/Users/davidcurie/Projects/science-atlas/.claude/worktrees/checks/shots/brain-width/`.
- Dropped: full vitest, build, other places (nothing else reads the brain's geometry; `neurons` hangs on the hippocampus's own points, which do not move).

## Numbers checked (11 December 2026)
- `places/brain.js` line 13: `C0 = [0, 0.1, 0], A = 6.0, B = 3.45, Cz = 3.0`; header "1 unit is about 1.25 cm". Built extent in the bounds comment: about 12.5 × 9.0 × 3.1 units (15.6 × 11.3 × 3.9 cm).
- Hippocampus tube control points z 0.6 to 1.2 (lines ~174); entorhinal at z 1.0; anchor `[1.3, -1.9, 1.15]` in `levels/hippocampus/bake.js` line 192. At k ≈ 1.8 the hippocampus sits about 2.6 cm from the midline, close to the real figure (about 2.5 to 3 cm), so the widening also fixes its depth.
- No baseline store exists yet (`.claude/worktrees/checks/shots/baseline/` is missing), hence the before set.

## Rules
The brief rules (the explorer-step agent type has them). Port 5235 only; heavy jobs through the lock; one background wait command; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Stop your server at the end. Don't merge, push or deploy.
