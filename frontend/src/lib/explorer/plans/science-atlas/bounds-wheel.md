# Bounds checker: aim the wheel where nothing covers the canvas

Follow-up from M2a (owner's OK, 10 December 2026). `scripts/check-explorer-bounds.mjs`, test (3), wheels out at the centre of the canvas (`getBoundingClientRect()` centre, lines ~95-99). On `synapse` at the default 900x620 window the labels "Cell membrane ›" and "AMPA receptor ›" sit at that point, so the wheel events land on a label instead of the canvas: the camera stalls at z≈7.8 (bounds reach z=22), the Up edge button never shows, and the check fails ("edge button MISSING"), intermittently (3 of 3 in one run, passes at 700 px height and in a copy with extra logging). Explorer code is not at fault.

## Change (only `frontend/scripts/check-explorer-bounds.mjs`)

Pick the wheel point in the page: start at the canvas centre and search outward (a small spiral or ring grid, steps of about 4 % of the canvas size, staying in the middle 60 % of the canvas) for the first point where `document.elementFromPoint(x, y)` is the canvas itself. Use that point for the `mouseMoved` and every `mouseWheel`. If no such point is found, fall back to the centre and add a note. Re-pick the point before each wheel event only if labels move enough to matter (decide from what you see; picking once per place is fine if it passes reliably). Print the chosen point in the place's note line. Keep everything else the same: no change to thresholds, frames, window size or what passes.

## Acceptance (only what this can break)

With your dev server on 5233 (`npx vite --port 5233 --strictPort --host 127.0.0.1`), through the lock (`TMPDIR=/Users/davidcurie/Projects/science-atlas/.claude/worktrees/checks/chrome-tmp`, `gtimeout 1500 npx -y node@22 scripts/check-explorer-bounds.mjs http://127.0.0.1:5233 <outDir> --only=...`):
1. `synapse` at the default 900x620 passes **3 runs out of 3** (one command with `--only=synapse`, run three times).
2. `brain` passes once (the root: no edge button).
3. `npx eslint scripts/check-explorer-bounds.mjs`: no errors.
Nothing else (no vitest, build, label checker). Shots go to `/Users/davidcurie/Projects/science-atlas/.claude/worktrees/checks/shots/bounds-wheel/`.

## Rules

As in [m3-hosting.md](m3-hosting.md) "Rules": heavy jobs through the lock, one background wait command, no npm install, ports 5233 only (never 5173/5198/5203/5231), nothing in /tmp, stage named paths, `git -c core.hooksPath=/dev/null commit` with the trailer from the brief. Don't merge, push or deploy. Stop your server at the end.

## Report

Commit; the diff in a few lines; the chosen wheel point for synapse and brain; the five run results.
