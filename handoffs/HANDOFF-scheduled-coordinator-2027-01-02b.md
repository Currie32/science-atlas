# Handoff: scheduled coordinator, 2 January 2027, second run (room in the body; the protein guide; the first two bones)

This is for the next coordinator session of the Science Atlas Body Explorer, scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-zz-new-order-2027-01-02.md` (**this file is the newest, whatever the sort order of the names says**); that file's goal still holds. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 1 January 2027: a complete atlas. Every major organ and the skeletal, muscular, circulatory and lymphatic systems, at the mitral valve's detail, accurate, working on a phone; as soon as possible; cheaper means fewer tokens. The order is in `plans/PLAN-v1.md`, section 3. Now: blocks 2 (room) and 4 (skeleton).

## What this run did (one push)
- **`body-room-1`, live, nothing to see yet:** a system of the body (skeleton, organs ...) is one folder, `levels/body/systems/<name>/`, baked to its own file and loaded by a switch on a "Show" bar. Many parts share one mesh, in up to three forms by distance. With no system in the repo the bar is not there and the body is as before. How to use it: `SPEC.md`, "Systems of a place"; `plans/body-room/body-room-1.md`, "Round B done" and "Round C done".
- **`guide-1`, live (a tool, not on the site):** `npm run guide -- nucleosome|ampa|kv` measures our molecule against the real structure (`docs/CHECKS.md`, section 13). All three of ours have real faults; the lists are in `plans/guide/guide-1.md`, "Results".
- **`sk-1`, not finished, on its branch:** the bone generator (`kit/bone/`), the left thighbone and the third lumbar vertebra, both with sourced rows and a passing row check. Both read as the right bone at first sight; neither is at the bar.

## Where things are
The integration checkout is the clone's root, on `main`. No worktrees. On origin: `cd-sk-1` (**unmerged, the work to go on with**); merged: `cd-body-room-1`, `cd-guide-1`, and `cd-run-0102` (this run's backup of `main`, older than `main`). The plan of `sk-1` is newest on its branch.

To go on with `sk-1`: `git fetch origin cd-sk-1`, then `git worktree add -b cd-sk-1 .claude/worktrees/cd-sk-1 origin/cd-sk-1`, and in it the links that `scripts/new-step.sh` makes (`frontend/node_modules`, the level packages; the script itself always starts from `main`). Merge `main` into it first: it was cut before `body-room-1` was merged.

## Current state
- Live: `86bfdbf7`, Action run 53279108213: green (2 January, 09:38 UTC), with its live check of every place.
- Full check on `38f0071d` (2 January, 09:34 UTC): all 10 steps pass (1,584 tests, eslint, tracker, knowledge, build, limits of all 18 levels, phone layout, labels of `body` and `synapse` with 0 problems). After it only the tracker, loose ends and docs changed. Not label-checked: the other 16 places.
- On `cd-sk-1`: 739 related tests pass, 1 skipped; not checked together with `main`.
- Tracker: `sk-1` in progress, no open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Every worker of this run filled its context. Cut a step into rounds before it starts, decide the open design points in the plan under "Decided for round ...", and name files by function or line range. Looking for sources is a round of its own.
- Do not bake in the main checkout while a step's worktree is open if a package's content would change.

## Next steps
1. Take the lock.
2. **`sk-1` round A4** (Sonnet): `plans/skeleton/sk-1-generator.md` on the branch, "Decided for round A4": the vertebra's pedicles and joint processes, the thighbone's ends and ridges.
3. Beside it, **`body-room-2`** (Sonnet; plan written): lighter forms of the brain and eyes for the whole-body view, and the limits with a system shown. They share no files.
4. **`sk-1` round B**: the living bone surface, the package `body-skeleton` and its part file, kept off the site by one flag. Then merge.
5. `sk-2`, the skull (no plan yet), and then the bones in batches by region. The "Show" bar goes on the site with the first region that looks right alone; its place on a phone must be settled in that step (`docs/LOOSE-ENDS.md`).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: our molecules against the real structures; the "Show" bar's place; `setAlpha` of a system's own runtime; how fast workers fill their context. `docs/RUN.md`: the network self-check asks with GET now. No open question for the owner. The phone checklist in `plans/performance/mobile-levels.md` still waits for the owner's try on a real phone.

## Measurements / reference numbers
- `body`: 161,120 triangles, 31 calls at the default view, unchanged. Budget decided for its systems: each at most 120k triangles and 30 calls there, all together 400k and 150 (`plans/body-room/body-room-1.md`).
- BodyExplorer chunk, gzip: 518.44 kB (515.34 before). Full bake 116 s; full check 22 minutes.
- Bones: thighbone 60,000 triangles, vertebra 40,000, in their full form.
- Worker tokens (`scripts/worker-tokens.py`; written / read / output): body-room-1, three workers, 0.61 M / 13.5 M / 174 k; guide-1, one, 0.22 M / 4.6 M / 88 k; sk-1 so far, three, 0.61 M / 20.7 M / 263 k. All seven: 1.43 M written. Coordinator: 0.32 M.
- Why more than two workers: body-room-1 touches loader, shaders, picking, labels and the page, and was cut too large at the start; sk-1's first worker spent its whole context on sources.
