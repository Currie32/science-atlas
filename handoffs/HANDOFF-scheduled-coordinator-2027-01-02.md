# Handoff: scheduled coordinator, 2 January 2027 (the heart beats; the elbow and the nape)

**Its goal and next steps are out of date: the owner changed the order on 1 January. Read `handoffs/HANDOFF-zz-new-order-2027-01-02.md` first; the facts below (state, measurements, loose ends) still hold.**

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2027-01-01.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner's order (28 December): "Add to the top of the plan the mitral valve", then "make the hippocampus more relastic.. priority 2", then the levels on a phone. The body realism loop and the chest organs come after.

## What this run did (one push)
- **`mv-3a`, live** (`#mitralValve`, by its link only): the opened heart beats, six times slower than life. What is built, and where: `plans/heart/mv-3-beat.md`, "mv-3a as built".
- **`6s60`, live:** the button behind the elbow is gone; its point runs into the tendon and the forearm's bone.
- **`6s61`, live:** the back of the neck is one long hollow from under the head to the lowest neck bone (arrow 5.46 cm, 4.6 before; men 5.4 to 7.0).

## Where things are
The integration checkout is the clone's root, on `main`. No worktrees. On origin, all merged: `cd-mv-3a`, `cd-6s60`, `cd-6s61`, and `cd-run-0101b` (this run's backup of `main`, older than `main`).

## Current state
- Live: `ee0df943`, Action run 53220838814: green (2 January, 00:12 UTC), with its live check of every place.
- Full check on `28d371b7` (2 January, 00:06 UTC): all 11 steps pass (1,515 tests, eslint, tracker, knowledge, build, limits of all 18 levels, phone layout, labels of `body`, `mitralValve` and `neuronCell` with 0 problems). After it only the loose ends and the tracker changed. Not label-checked: the other 15 places.
- Tracker: nothing in progress, no open questions.

## Running right now
None.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5).
- Do not bake in the main checkout while a step's worktree is open, or first put real copies of the packages that will change in place of that worktree's links.
- The dev server on 5231 ends after two hours. Start one in the same command as the full check, which stops it after.
- A worker fills its context in about an hour: give each an order of work, and write what you decided under the plan's "Next round" heading before the next one starts.
- A step that touches a measured size: write into the plan which of the other measured sizes may give way, and by how much. `6s61` needed a second worker because the neck's girth and the chin's angle pulled against each other.

## Next steps
1. Take the lock.
2. **`mv-3b`**, the beat's tour, labels and cards. `plans/heart/mv-3-beat.md` has only a paragraph: write its step plan first (what each of the four steps shows, which part each label hangs on and whether that part moves, the cards), then a queue entry.
3. Beside it, **a whole-body review (number 11)** by an `explorer-review` subagent: the four worst faults of review 10 are built. Left from it: hip and thigh (5), the groin (6), the buttock's fold (7), the foot (8), the ear (9). Steps from its result.
4. Then the simple outer heart in the body that leads to the valve (owner's item "The mitral valve"; no plan yet), and the small things of the hippocampus.
5. The phone budget (`mob-4`) waits for the owner's try on a real phone (the checklist in `plans/performance/mobile-levels.md`). The beating heart is its new line 7.

## Loose ends and open questions
`docs/LOOSE-ENDS.md`. Added: the mitral valve opens right at its phone limit; the cost of the beat on a real phone; flat facets deep in the chamber; the neck's numbers on their limits; the shoulder outline test that swings with the triangles. Changed: the skin's budget. In `plans/whole-body/realism-loop.md`, "Known faults": arms and neck. For the owner, not a question that blocks: the phone checklist.

## Measurements / reference numbers
- `body`: skin 41,000 of 43,000 triangles at 6s61 (about 340 left under the phone limit).
- `mitralValve`: 315k triangles, 15 draw calls; opens in 3.97 s on the phone setting (limit 4.00; `main` before the beat 3.94 to 4.05 on the same machine); 0.2 ms of script a frame while it beats.
- BodyExplorer chunk, gzip: 514.56 kB. A bake of all 18 levels: 117 s; the full check: 21 minutes.
- Six workers, each about 210,000 to 225,000 tokens of context at its end.
