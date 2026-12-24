# Step ctx-3: quieter tools and smaller pictures

Owner, 24 December 2026 (chat): asked "Where else are we wasting context or could use it better?", then of the five fixes: "Do them before the two speed items." 

## Why
A passing test run can print over 4,000 tokens of test names (they are long sentences). The coordinator's 39 pictures on 24 December cost about 85,000 tokens, about 2,200 each; the builders' cost about 1,000 each.

## What to build
1. `npm run test:quiet -- <files>`: vitest that prints only the failures (name, message, place), the totals and the lines a test logs on purpose, and writes the whole output to the checks folder. `check:explorer` already prints a table; keep it.
2. The same for the bake, eslint and the shoot scripts: one line when all is well.
3. `compare-references.mjs grid`: a `--small` form for a first look (find the longest side at which a picture stops costing more, and a fault can still be seen: test it on the grids of 24 December's chest and hand), and `--changed` for only the views where before and after differ by more than a small limit, naming the ones left out.
4. `docs/CHECKS.md`: the short commands are the first ones shown.

## Acceptance
- Measured before and after: characters printed by a passing run of the body's tests; the size of a chest grid.
- A failing test still shows everything needed to fix it (break one on purpose, show the output, put it back).
- `--changed` shows every view that changed in 6s49's shots, if they still exist, or in a made-up pair.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker. Effort: medium.
