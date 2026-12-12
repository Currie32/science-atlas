# Step k5: a general packer for new cells

Part of `kit.md` (the cell kit, v1 phase 1). Needs k4 (merged: `kit/cell/build.js`, `kit/cell/layout.js`, `kit/cell/organelles/`). One subagent turn, about an hour. **No visible change**: no place uses the packer yet (glia will be the first).

## Goal
1. **`kit/cell/pack.js`** exports `packCell(spec, opts)`: places organelles inside any cell shape, from the spec alone.
   - Shape: `spec.shape.sd(x, y, z)` (signed distance, negative inside) and a sampling box `spec.shape.body` (`{x:[min,max], y:[..], z:[..]}`). The nucleus, if present (`spec.nucleus.centre`, `radii`, `gap`), is a keep-out.
   - What to place: for each kind in `spec.pack` (a new optional spec section, see 3), either a `count` or a `volumeFraction` of the cytoplasm (cell volume minus the nucleus, estimated by sampling the box with the spec's own stream), with a size range per kind. Start with the kinds that are simple solids today: `mitochondria` (capsules: length and width ranges), `lysosomes` and `peroxisomes` (spheres: radius range), `vesicles` (small spheres). Other kinds are not this step.
   - Free-space checks: every piece lies inside the surface with its kind's wall clearance (`spec.clearances`), outside the nucleus plus `gap`, and does not overlap any piece already placed (capsule–capsule, capsule–sphere and sphere–sphere distance tests). Use a uniform grid (spatial hash) for the overlap test so 2,000 pieces stay fast.
   - Deterministic and seeded: one stream from `spec.streams` (key `pack`), created with `createRng` from `rng.js`. Same spec and seed give the same output; no module-level state; pure (no three.js objects, plain data out).
   - Output: plain data in the same shapes `layoutCell` returns for the same kinds (`mitos`, `lyso`, `vesicles`, plus `perox`), so `build.js`'s modules can draw it later. Also a `report`: for each kind, asked vs placed (count and volume fraction) and tries used.
   - Places larger pieces first (largest volume first across kinds), so small ones fill the gaps.
2. **The neuron keeps its own placing path.** `kit/cell/layout.js`, the organelle modules and `places/neuronCell.js` are not touched; the neuron snapshot (`places/neuronCell.snapshot.test.js`) stays unchanged.
3. **Spec format:** add the optional `pack` section and `peroxisomes` to `kit/cell/spec.js` (the typedef comment, `ORGANELLE_KINDS` if needed, and the validator: each `pack` kind has exactly one of `count` or `volumeFraction` (0 to 0.6), size ranges with min <= max, `sources` or `noSource`).
4. **A test cell** `kit/cells/testCell.js`: a plain ellipsoid cell about 20 × 14 × 10 µm with a nucleus, `noSource: 'test cell for the packer, not a real cell type'` on each kind. Mitochondria by volume fraction 0.20, lysosomes count 30, peroxisomes count 60, vesicles count 400. It is not registered as a place.
5. **Docs:** `kit.md`'s k5 row and `docs/CELL-INVENTORY.md` ("What a cell spec needs") mention `pack`.

## Files it may touch
- New: `kit/cell/pack.js`, `kit/cell/pack.test.js`, `kit/cells/testCell.js`.
- Edit: `kit/cell/spec.js`, `kit/cell/spec.test.js`, `plans/v1/kit.md` (k5 row only), `docs/CELL-INVENTORY.md`.
- Nothing else (no place, no engine, no level package, so **no bake**).

## Acceptance (only what this can break)
- `kit/cell/pack.test.js` on the test cell:
  - no two pieces overlap and every piece is inside the surface with its clearance (checked with a brute-force O(n²) test, independent of the grid);
  - counts placed equal counts asked; mitochondria volume fraction within 10 % of 0.20 (relative), estimated by the test with its own point sampling;
  - same seed twice gives deep-equal output; a different seed gives a different one;
  - runs in under 2 s in Node.
- Validator tests for the new `pack` section (good spec passes; both `count` and `volumeFraction`, a fraction above 0.6, min above max each give one problem).
- `npm run heavy -- npx vitest related --run kit/cell/spec.js` (catches the neuron snapshot and anything else reading the spec), plus `npx vitest run src/lib/explorer/kit/cell/pack.test.js`.
- `npx eslint` on the changed files: clean.
- Dropped: browser, bake, build, label checker (no place or package changes).

## Numbers checked (11 December 2026)
- Test cell: ellipsoid 20 × 14 × 10 µm has volume 4/3·π·10·7·5 ≈ 1,466 µm³; a nucleus of radii 4 × 3.5 × 3 µm is ≈ 176 µm³; cytoplasm ≈ 1,290 µm³. 20 % mitochondria is ≈ 258 µm³; a capsule of length 1.5 µm and width 0.5 µm is ≈ 0.26 µm³, so about 1,000 mitochondria: the packer must handle about 1,500 pieces in total, which is why the grid is required.
- For scale, the neuron (`kit/cells/ca1Soma.js`) places 32 mitochondria (6 cluster + 26 body, length 1.0–2.0, width 0.4–0.6 µm) and 9 lysosomes (radius 0.18–0.27 µm) in its body with its own path; that stays as it is.
- 20 % at random packing is well below the jamming limit for capsules (about 60 %), so the test's numbers are reachable with a few thousand tries per piece at most.

## Rules
- The brief rules (the explorer-step agent type has them). Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`.
- Never change the neuron's snapshot fixture.
