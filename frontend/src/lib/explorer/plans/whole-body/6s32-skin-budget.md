# Step 6s32: the skin's budget

Planned by the scheduled coordinator, 20 December 2026, after 6s31 (the whole-skin scan) merged. The skin is at 38,940 triangles against the test's cap of 40,000, so every body step now fights for triangles. 6s24 showed that simplifying with the field's normals (`LIMB_TIERS` `normals`) takes the flat parts as large triangles and keeps small ones only where the skin turns. This step measures where the triangles and bytes go, tries that simplifier on the **whole** skin, and ends with the limits the next body steps work to. It changes the skin only if the scan says the shading is as true or truer. One body step at a time (one skin mesh). Re-check every line number below on `main` first.

## What to build
**Part 1 (about 20 minutes): where it goes.** From `scripts/scan-skin.mjs` (its per-region triangle counts, `scan.md`) and the body package: triangles and bytes per region (positions, normals, index), and the share of each tier (`FACE_TIERS`, `LIMB_TIERS`, the rest at `ERROR`). A table in the report.

**Part 2 (about 40 minutes): the field's normals everywhere.** In a scratch run (not committed until part 3 decides), simplify the rest of the body (outside the tiers) with `normals` as well, at two or three weights (0.3, 0.5, 0.7) and errors (0.043, 0.06, 0.08). For each: triangles, package KB, and the scan's facet counts per region (the shading truth: the share of triangles whose shaded normal is over 14 degrees off the field), against `main`. Also the per-bake slivers (`edge` folds over 150 degrees, `flipped` over 1.5 mm2, 6s31's "Noise"): do they go down when the simplifier keeps normals? Bake twice with the grid moved 0.005 cm, as 6s31 did, to say.

**Part 3 (about 20 minutes): choose and set the limits.** Pick the setting with the fewest triangles whose scan is no worse than `main` in any region (facet counts, no new high spot), or keep `main`'s if none is. If it changes the skin: bake, update `levels/body/skin-scan.baseline.json` (`npm run heavy -- node scripts/scan-skin.mjs --name=main --write-baseline`), and say how many triangles are freed. Then write the budget into `docs/SCALES.md` or `docs/CHECKS.md` (where the triangle cap is described now; read first): the cap, what each tier may spend, what a new body detail costs per cm2 at each tier. Lower the cap in `levels/body/body.test.js` (line 75) only if the freed room is large, and say the new number and why.

**Frame time**: there is no phone in the cloud. Measure the body's default view in headless Chrome (`__explorer.info()` triangles and a frame-time sample over 5 s) on `main` and the chosen setting, and say plainly that it is a desktop software-rendering figure, not a phone.

## Files it may touch
`levels/body/skin.js` (the simplifier's settings and tiers only; the field and `kit/body.js` stay), `levels/body/skin-scan.baseline.json`, `levels/body/body.test.js` (the triangle cap, with a reason), `levels/body/skin.test.js` (only if a measured limit moves; say each), `levels/levels.json` (the bake writes it), `docs/SCALES.md` or `docs/CHECKS.md` (the budget). Not the field, the face masses or any other level.

## Acceptance
- Part 1 table; part 2 table (setting, triangles, KB, facet counts by region, slivers over two bakes); part 3's choice and why.
- If the skin changes: the scan's test passes with the new baseline; no region's facet count rises; shots before and after (`shoot-body.mjs`, absolute out dir `/home/user/science-atlas/.claude/worktrees/checks/shots/6s32/`, see-through and solid): `front`, `back`, `side3q`, `face`, `handback`, `foottop`, `heelclose`, and the heat shots (`HEAT=`) of the same views; looked at yourself; one line each.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; bake body twice (second "up to date"); package under 400 KB; skin under the cap.
- Dropped: other places, build, the full check (the coordinator runs it after the merge).

## Numbers checked (20 December 2026, on `main` at `036ce7b`, body `body.8484d3591b`)
- Skin 38,940 triangles (scan) / 38,884 (6s30 part 2's bake count; the scan's mesh and the package differ by the welded duplicates: check which the cap counts), cap 40,000 (`levels/body/body.test.js` line 75); package 355 KB of 400.
- Per region (scan, `main`): head 8,037; toes 2,731 + 2,685; fingers 1,913 + 1,779; shoulders 1,395 + 1,237; neck 1,379; each calf, hand about 1,100; the trunk regions 320 to 720 each.
- `levels/body/skin.js`: `CELL` 0.25 line 11, `ERROR` 0.043 line 19, `FACE_TIERS` line 27, `LIMB_TIERS` line 38 (error 0.043, normals 0.7 and 0.8), `skinMesh` line 103, the normals simplifier from line 138.
- Scan limits (6s31): facet 14 / 25 degrees, edge 80 / 95, flipped 1.5 / 3 mm2.

## Rules
The brief rules (the explorer-step agent type has them). Effort: high (it may change the skin). Port 5245. Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots before the first bake. Commit after every working part and push the branch (`git push -u origin cd-6s32`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report.
