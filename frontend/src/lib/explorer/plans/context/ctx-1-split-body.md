# Step ctx-1: the body's code in files by region

Owner, 24 December 2026 (chat): asked "Where else are we wasting context or could use it better?", then of the five fixes: "Do them before the two speed items." This is the first and largest.

## Why
`kit/body.js` is 155 KB and `kit/body.test.js` 165 KB, about 80,000 tokens together. On 24 December each of the three builders read large parts of both in pieces, whatever its region, and re-read them at every later turn.

## What to build
1. `kit/body.js` becomes a folder `kit/body/` with one file per region, along the section marks the file already has: `head.js` (the head's shape, coverings, the brain's box), `face.js`, `hand.js`, `arm.js`, `foot.js`, `leg.js`, `torso.js`, `colours.js`, `figures.js` (`FIG`), `math.js` (the shared distance and blend functions) and `index.js` (`bodyFrame`, `bodySd`, the assembly). `kit/body.js` stays as a short file that exports the same names, so that no other file changes. No file over about 40 KB; no import cycle.
2. `kit/body.test.js` the same way: one test file per region beside its code, the shared helpers in one small file. Every test is kept, word for word; the count is the same before and after. The 60 s limit goes to each file.
3. Each file starts with five lines at most: what is in it, its frame and units, which tests guard it.
4. **Comments that only tell history** ("was 0.45", "6s20: ...", the cause of a fault long fixed) go to `docs/BODY-HISTORY.md`, by region, when they do not explain why the present number is what it is. The reason for a number stays beside it. Move, do not rewrite.
5. `docs/ADDING-A-LEVEL.md` or `docs/WORKFLOW.md`: three lines on which file to open for which region.

## Acceptance
- **The body does not change**: the bake gives the same `data.bin` byte for byte (compare with `main`'s package), and the same exports.
- The same number of tests, all green; eslint clean; the bundle check in the build (no kit code in the page) still passes.
- A table: file, KB, before and after; what a hand step has to read now.

## Files it may touch
`kit/body.js`, `kit/body/`, `kit/body.test.js` and its parts, `levels/levels.json`, the docs named above, and any script or test that names the file's path (`levels/bake.js`'s input list, for one: check it still sees every part).

## Numbers checked (24 December 2026, on `main`)
- `kit/body.js` 154,800 bytes, `kit/body.test.js` 165,327 bytes, 112 `it(` lines (count the tests vitest reports, before and after).
- `main`'s package is `body.2d38f9cc58`: `data.bin` sha256 starts `a22fd217c1c3`, `manifest.json` starts `bd307c9a472e`.
- `scripts/fit-head.mjs --write` rewrites `HEAD_SH` inside `kit/body.js` by its path: point it at the file that holds `HEAD_SH` afterwards, and try it on a scratch copy.
- `scripts/scan-skin.mjs` imports `kit/body.js` from the checkout given by `--root` (old commits too): the short `kit/body.js` that exports the same names keeps this working.
- The build's bundle check looks for kit code in the page by file name: make sure that it also sees `kit/body/*`.
- The mentions of `kit/body.js` in `sources.json` and old plans stay as they are (`sources.json` is an input of every level).

## Shared files
`ctx-2` and `ctx-3` run at the same time. Item 5 goes in `docs/ADDING-A-LEVEL.md` only. Do not edit `docs/WORKFLOW.md`, `docs/README.md`, `docs/CHECKS.md` or `package.json`. No body shots are needed: the package is the same byte for byte.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker.
