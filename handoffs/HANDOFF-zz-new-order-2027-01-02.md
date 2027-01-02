# Handoff: the owner's new order, 2 January 2027 (diseases off the site; the complete atlas)

**A later run on the same day wrote `handoffs/HANDOFF-scheduled-coordinator-2027-01-02b.md`: read that one; it is the newest. The goal below still holds, the next steps do not.**

This is for the next coordinator session of the Science Atlas Body Explorer, scheduled or with the owner. Read this whole file before starting. It replaces the goal and the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2027-01-02.md`, written the same night under the old order; that file's state, measurements and rules still hold. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 1 January 2027 (`docs/DECISIONS.md`, entry 2027-01-01): a complete atlas. Every major organ and the skeletal, muscular, circulatory and lymphatic systems, at the mitral valve's detail, accurate, working on a phone; no date, but as soon as possible; cheaper means fewer tokens. The order is in `plans/PLAN-v1.md`, section 3, and the owner approved it. It replaces "mitral valve first, then hippocampus, then phones".

## What changed
- **Diseases are off the site.** One switch, `SHOW_DISEASES = false` in `diseases.js`. The data and code stay. New healthy texts name no disease.
- **New order** in `plans/PLAN-v1.md` and the `tracker.json` queue. Block 1 (the heart's beat) is done. The mitral valve's tour (`mv-3b`) and closer view (`mv-5`) wait for the heart slice; the body realism loop goes on beside the main blocks, not in front of them.
- **Rules for fewer tokens:** `plans/PLAN-v1.md`, section 5; `docs/WORKFLOW.md`, "Small steps"; `.claude/agents/explorer-step.md`. Every step plan names its model (start from Haiku, say what rules it out). The handoff prints `python3 scripts/worker-tokens.py`, which has not been run on a real worker yet: check its first numbers.

## Next steps
1. Take the lock.
2. **`body-room`** (block 2; Sonnet): each system of the body in its own package, loaded and drawn when it is looked at, and a detail budget for a phone. No step plan yet: write it first. It starts from the limits in `plans/performance/mobile-levels.md` and "Skin budget" in `docs/LOOSE-ENDS.md` (161k of 162k triangles drawn).
3. **`guide-1`** (block 3; Sonnet): the tool that measures a public structure and compares ours with it. `plans/PLAN-v1.md`, section 4, has the rules (nothing of it is shipped) and the address that works from the cloud. It can run beside step 2: they share no files. No step plan yet.
4. **The skeleton** (block 4): first the generator on a long bone, a vertebra and a skull bone (Sonnet), with the row check and one finished row; then the bones in batches from a table (Haiku where the sources are named).

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. No open question for the owner. The phone checklist in `plans/performance/mobile-levels.md` still waits for the owner's try on a real phone.

## Current state
- Live: `80e6d1da`, Action run 53223649377: green (2 January, 00:38 UTC), with its live check of every place. Looked at on the live site after it: `#synapse`, `#hippocampus`, `#nucleus`, `#body`, `#mitralValve`: no disease words in the opening view, no page errors.
- Full check on `a8183ec8` (the merge; 2 January, 00:34 UTC): all 11 steps pass (1,537 tests; limits of all 18 levels; phone layout; labels of `body`, `mitralValve`, `hippocampus`). The labels of `synapse`, `transport`, `nucleus` and `mitochondrion` passed on the branch before the merge.
- Tracker: nothing in progress, no open questions. No worktrees. Nothing running.
- No workers ran for this, so there are no worker tokens to give. BodyExplorer chunk, gzip: 515.34 kB.
