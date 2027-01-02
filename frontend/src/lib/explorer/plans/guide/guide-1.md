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
(the worker fills this in)
