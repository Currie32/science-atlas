# Step guide-1: real protein structures as a guide

Part of [PLAN-v1.md](../PLAN-v1.md), block 3 and section 4. Owner, 1 January 2027: "Can we use some of these, like the protein database, as a guide?" Yes: we measure a public structure and compare our own shape with it. Nothing of it is shipped.

Model: sonnet, because it is geometry, and choosing what to measure.

## Goal
`npm run guide -- <molecule>` prints, in under about 30 lines, how far one of our molecules is from the real one, and writes one picture of both side by side. A worker who builds a protein brings the numbers right before opening a picture.

## Numbers checked (2 January 2027)
- From the cloud, `https://www.ebi.ac.uk/pdbe/entry-files/download/<id>.cif` answers 200 (1kx5 2.0 MB, 3kg2 4.3 MB, 5dn6 3.6 MB, 3j8y 1.0 MB); `https://www.ebi.ac.uk/pdbe/api/pdb/entry/summary/<id>` gives the title and authors. `files.rcsb.org` is refused.
- Ours, in nm: `kit/ampaParts.js` `ampaPartNm(name, 'hi')` (the AMPA receptor: origin in the middle of the membrane, +y out of the cell; subunit A is drawn, the others are turned copies, see the file's head); `kit/proteins.js` `moleculeNm(name, 'hi')` for 15 molecules in the same frame; `kit/nucleosome.js` (atoms and beads; 1 unit = 1 nm).

## What to build
1. `scripts/guide/cif.mjs`: reads an mmCIF file (our own small reader: atoms with chain, residue, name, position; helices `_struct_conf`; strands `_struct_sheet_range`; the biological assembly's operators, applied). No new npm package. The files go to the git-ignored checks folder (`scripts/checks-dir.mjs`, `guide/`), fetched once. Check the entry's title against the pair's row, so a mistyped id fails.
2. `scripts/guide/measure.mjs`, pure, on points with radii (the structure's atoms; our mesh's surface samples): size along three axes; width and depth by height in steps of 0.5 nm; each domain's centre, size and distance from the axis; each helix's ends, length and tilt; the pore's narrowest radius by height, where there is one.
3. `scripts/guide/pairs.mjs`: one row a pair: our molecule (a function that gives its points, by part), the entry id, the chains, how to stand it (which axis is the pore or the membrane's normal, which domain is up), the domains as residue ranges with the paper that says so, and the entry's paper. Lining up: by symmetry axis and the middle of the membrane helices, then the turn about the axis that fits best; say the turn. Never scale.
4. `scripts/guide.mjs`: the table (ours, real, difference, and a mark where it is over 10 % or 0.5 nm), the overlap of the two outlines from the front and the side (shared area over joined area), and one PNG: real and ours from the front, side and top, same scale, a 5 nm bar, domains in the same colours, drawn by a small z-buffer of our own (`node:zlib` writes the PNG; no Chrome, so no heavy lock).
5. Three pairs to start: the nucleosome with 1KX5 (ours is built from published numbers: if the tool says it is far off, suspect the tool first), the AMPA receptor with 3KG2, and the voltage-gated potassium channel `kv` with an entry you choose (full length with its T1 ring, for example 2R9R; check its title).
6. `docs/CHECKS.md`, a short section "Real structures as a guide": the command, how to read the table, how to add a pair, and the rules below.

## Rules of this tool
- Nothing of a structure is committed, shipped, traced, meshed or fitted to: no coordinates, no outline points, no picture in the repo. Written down are numbers with their source (a size, an angle, a distance).
- A test fails if anything under `src/` imports from `scripts/guide`, and if a `.cif` file is tracked by git.
- Cite the structure's paper: its id goes into `sources.json` only when a level uses a number from it (not in this step).
- **Do not change any of our molecules in this step.** Write what the three tables say under "Results" here; that is the fault list for the step that rebuilds them.

## Files it may touch
`scripts/guide.mjs`, `scripts/guide/**`, `frontend/package.json` (the one `guide` script line), `docs/CHECKS.md`, this plan. Nothing in `engine*`, `levels/`, `kit/` or `components/` (a sibling step works there), not `tracker.json` or `docs/LOOSE-ENDS.md`.

## Acceptance
- Tests without a network: the reader on a small mmCIF text written by hand in the test (made-up atoms, an assembly operator, a helix); the measures on shapes with known answers (a cylinder of points, a ring, a tilted rod); the lining up finds a known turn.
- The nucleosome's table agrees with the entry within a few percent in diameter and height, or the reason is found.
- The picture was looked at; real and ours stand the same way up.
- A run takes under a minute after the download. eslint on the files. Dropped: bake, build, labels, shots (no site code changes).

## Order of work
1 and 2 with tests; the nucleosome pair to the end, with its picture; then the other two; then the docs and the results. Push `cd-guide-1` after every working part.

## Results
Built 2 January 2027: `npm run guide -- nucleosome|ampa|kv|all` (`docs/CHECKS.md`, section 13); each pair under 2 s after the download; 14 tests. Nothing of ours was changed. Below is the fault list for the step that rebuilds these molecules (ours/real, nm). Pictures: `<checks>/guide/out/<name>.png`.

### Nucleosome, 1KX5 (Davey et al. 2002)
Without tails: width 10.6/10.6, depth 10.7/10.9, height **6.2/7.1**; outline overlap front 75 %, side 85 %, top 89 %. **The reason for the height** (acceptance): DNA radius agrees (4.18/4.20) but the crystal's 147 pairs wind **1.82 turns at 2.57 nm pitch**, ours 1.65 at 2.39 (measured from the middles of the C1' pairs; the tool gives ours back as 4.18, 2.40 and 1.65). `kit/nucleosome.js` squeezes its pairs to 0.298 nm apart to fit 1.65 turns.
Faults, worst first:
1. The tails are straight rays: 20.4 x 9.6 x 31.1 against 15.1 x 8.2 x 12.3 (centres 4.0 against 0.6 from the axis). The crystal's are one frozen shape of a floppy chain, so compare the look, not the exact numbers.
2. DNA winds 1.65 turns, not 1.82 (pitch 2.40/2.57, height 6.2/7.1).
3. The middle of the octamer is hollow seen along the axis (see the top view).
4. Histone helices lie nearly flat: tilts of a1 are 83 to 88 degrees against 22 to 44; a3 of H2A 1.0/1.7 long and of H2B 1.1/2.0. a2 lengths agree (4.1 to 4.5).
5. H3 folded part lies too close to the axis (0.9/1.9) and is too wide (5.9/4.8).

### AMPA receptor at rest, 3KG2 (Sobolevsky, Rosconi and Gouaux 2009)
Size 9.9/11.9 wide, 17.2/18.0 high, **9.6/13.7** deep; overlap front 60 %, side 56 %, top 59 %. Turn -54.5 degrees.
1. A straight column where the real one is a Y: ATD 9.9 x 4.7 x 9.6 against 11.9 x **7.5** x **13.7**, centre 10.8/11.7, and its four lobes are not two long dimers.
2. TMD too fat and tall: 8.4 x 6.9 x 7.5 against 6.1 x 4.9 x 6.1, copies 2.4/1.5 from the axis; at heights -2 to 2 ours is 8.4 x 7.4 against 5 to 6.
3. The strands between the layers are nearly missing: S2-M3 1.5/3.0 high, and the ATD-LBD, S1-M1 and S2-M4 strands are not drawn (they fill heights 2 to 5 and 8.5).
4. LBD: 9.2 x 5.6 x 8.7 against 7.9 x 6.7 x 10.9 (D1 and D2 are separate balls with a gap).
5. M1 and M4 are long upright rods: 5.6 long at 0 to 1 degrees against 3.3 and 4.3 at 19 to 21. M3 5.5/5.1 long, tilt 11/29.
6. Pore: ours is open wider (0.5 to 0.7 at heights -0.5 to 0.5 against 0.1 to 0.2; the gate at the top 0.2/0.0).
7. C-terminal stubs: centre -3.2/-1.9 (the entry's construct is cut short there, so weak).

### Voltage-gated K+ channel, 2R9R (Long et al. 2007), title checked
Size 8.9/9.9 wide, 12.2/11.4 high, 9.3/9.9 deep; overlap front 73 %, side 74 %, top 76 %.
1. No helices at all: real S1 to S6 are 3.2 to 4.3 long at 21 to 50 degrees.
2. The S4-S5 linker and T1-S1 strands are missing: at height -2.5 ours is 5.2 across against 9.2.
3. T1 ring too wide: 7.8/5.7 (copies 2.4/1.7 from the axis).
4. Pore module too tall, its cap: 7.7/5.9; at height 3.5 ours 3.9 across against 6.3 (narrow tower, not a broad turret).
5. Voltage sensors a little far out (4.1/3.6) and should be turned as in the top view (a pinwheel round the pore, ours a plain cross).
6. Pore: the inside gate is narrower than the open real one and the filter wider (0.5/0.1 at height 0.5 and 0.6/0.1 at 1.5).

## Next round
The step's work is done; nothing of it is half built. Left over, none of it blocking:
- The rebuild of the three molecules is a later step; its fault lists are above.
- `kv`'s domains for ours are cut by place (`kvOurs` in `scripts/guide/pairs.mjs`: T1 below y -2.9, sensors outside 3 nm), because the kit exports one merged blob; a rebuilt `kv` that exports its parts should replace that.
- `ampaOurs` repeats two things of `levels/ampa/runtime.js`: the resting angle (held by a test) and the slack S2-M3 curve (not held). The TARP is left out.
- The other 14 molecules of `kit/proteins.js` have no pair yet.
