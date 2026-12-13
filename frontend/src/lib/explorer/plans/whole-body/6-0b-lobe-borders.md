# Step 6-0b: smooth lobe borders

Part of `../PLAN-whole-body.md` (a follow-up to 6-0). Needs 6b (merged 13 Dec: the generator is in `kit/brain.js`). One subagent turn, under an hour. **Visible change**, small: the borders between the coloured lobes become smooth curves instead of saw teeth.

## Why
`brainGeometry` sorts whole triangles into the four lobes by their centroid (`lobeAt(cx, cy)`), so every border is a staircase of triangle edges. 6-0 raised the cortex subdivision from 52 to 68 to make the teeth smaller; they still show close up, and at the body level's `low` detail (subdivision 24) they will be about three times coarser. Cutting the triangles along the true border fixes it at every detail.

## What to build
In `kit/brain.js` only, replace the centroid bucketing with a clip along the borders:
1. The four lobes are the regions of `lobeAt`, tried in its order: temporal (`y < polyY(LATERAL, x)` and `-3.9 < x < 4.1`), then occipital (`x > polyX(OCCIP, y)`), then frontal (`x < polyX(CENTRAL, y)`), else parietal. Write each test as a signed function of (x, y) (negative inside), e.g. `fT = max(y - polyY(LATERAL, x), x - 4.1, -3.9 - x)`, `fO = polyX(OCCIP, y) - x`, `fF = x - polyX(CENTRAL, y)`. Pure, exported, so the test can use them.
2. Clip in that order: split the whole cortex by `fT` (temporal / rest), split the rest by `fO`, split what is left by `fF`. A triangle whose corners all have the same sign goes whole to that side; one that straddles is cut into a triangle and a quad (two triangles). The cut point on each crossed edge is where the function is zero, found by bisection along the straight edge (about 20 steps; the functions are piecewise linear, not linear). It lies on the flat triangle, so the surface does not change shape and there are no cracks: cache cut points by edge (the pair of vertex ids, new ids for cut points) so neighbours share them.
3. A cut point's normal is the edge's two normals interpolated and normalised; its colour shade is interpolated the same way. Lobe colour, materials and the order of parts stay as now.
4. Keep subdivision 68 for `high` and 24 for `low` (changing them changes the folds' look; not this step).

## Files it may touch
Edit: `kit/brain.js`, `kit/brain.test.js`, `places/__snapshots__/brain.json` (regenerated **once**, in its own commit, after the code: "6-0b: brain snapshot after the border clip"), `pins/brain.json` only if `npm run labels:pins brain` moves a pin (report which). Nothing else.

## Acceptance
- `kit/brain.test.js`, for `high` and `low`:
  - every vertex of a lobe mesh is on its side of every border function (tolerance 1e-4 units);
  - the border is smooth: for each pair of neighbouring lobes, the cut vertices lie on the border (|f| < 1e-3 units), and the length of the border line in the mesh is within 3 % of the analytic border's length over the same span (a staircase is about 30 % longer; give the before and after numbers);
  - the total cortex area is unchanged (within 0.01 %), and the triangle count rises by less than 3 %;
  - `brainGeometry` twice gives equal data (keep the existing test).
- The snapshot changes only in the four lobe meshes (counts and hashes); the other six meshes' entries are identical (`git diff` shows it).
- Shots: `shoot-*` of `brain` (the default view, and one close-up on the central and lateral sulci at a lobe border), before and after, looked at by you and listed in the report. Under software rendering; `gtimeout`.
- Label checker: `brain` only, both sizes, one call under `gtimeout 2400`.
- `npm run heavy -- npx vitest related --run kit/brain.js places/brain.js`; eslint clean on changed files.
- Dropped: bake (the brain is not a package; the hippocampus package does not import `kit/brain.js`; check with `grep` and say so), build, other places' labels.

## Realism
The lobe colours are a teaching overlay, not tissue. Real lobe borders follow sulci, so the border should sit in the groove where a sulcus marks it (the central and lateral sulci already do: `LATERAL` and `CENTRAL` are both the border lines and the groove lines). Say in the report whether the parieto-occipital border (`OCCIP`, no groove) reads as a painted line, and suggest (not build) a fix.

## Numbers checked (13 December 2026)
- `kit/brain.js`: `lobeAt` at line 51, the bucketing in `brainGeometry` at lines 164 to 182 (centroid, whole triangles), `DETAIL` high = subdivision 68 (about 98 k triangles), low = 24 (about 11.5 k).
- The snapshot fixture has 10 meshes; lobes are non-indexed (position, normal, colour per corner).

## Rules
The brief rules (the explorer-step agent type has them). Port 5241. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
