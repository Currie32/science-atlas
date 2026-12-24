# Handoff: coordinator, 24 December 2026, late (the owner's answer: open on the body, every level ready-made)

This is for the next coordinator session of the Science Atlas Body Explorer (`#body`), scheduled or with the owner. Read this whole file before starting. It replaces the "Next steps" of `handoffs/HANDOFF-scheduled-coordinator-2026-12-24c.md`; the measurements and the cause of the slow start are there and in `plans/performance/first-load.md`. All open loose ends are in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md`. Paths below without a folder are under `frontend/src/lib/explorer/`.

## Goal
Owner, 24 December (chat): "Open in the body, but why does the brain and other levels have to be built in the browser? Why can't they be ready to go immediately? I'd like everything to feel as instant as possible." So: the site opens on the body, and every level comes ready-made and is loaded before the visitor zooms. Then phones, then the body realism loop, then the chest organs.

## What was done after the last handoff
- The decision is in `docs/DECISIONS.md` (the last entry); the question `start-at-body` is answered and removed.
- `perf-2` now also opens the site on the body.
- A new plan, `plans/performance/instant-levels.md`: nine levels are still built in the browser only because they are older than the package format; loading ahead exists, but skips levels without a package.
- No code was changed.

## Where things are
- The integration checkout is the clone's root, on `main`. There are no other worktrees and no unmerged branch.

## Current state
- Live: `d30fccc` (Action run 51676930521 green). The commits after it are docs and the tracker, pushed with `[skip ci]`: the progress page shows the new order after the next deploy.
- Tracker queue (top): `perf-2`, `perf-3`, `instant-levels`, `first-load`, `mobile-levels`. No open questions.

## Running right now
Nothing. The lock file is `free`.

## Rules
- Follow `CLAUDE.md` and `docs/RUN.md` (run rules 1 to 5). The full check comes before the push, whatever the Stop hook says.
- Compare load times only between runs made together.

## Next steps
1. Take the lock.
2. **`perf-2`** (`plans/performance/perf-2-brain-anchor.md`): one builder. Look at the start on a phone and a laptop size yourself: it is the first thing every visitor sees.
3. **`perf-3`** (`plans/performance/perf-3-neuron-lazy.md`), after `perf-2` is merged: both edit `places/`, `first-load.md` and the same test.
4. **The brain as a package** (`plans/performance/instant-levels.md`, step 2): write its small plan first (`perf-4-brain-package.md`), with the packed size as the first thing to find out. It touches `places/brain.js`, so after `perf-2`; it can run beside `perf-3` if the shared test is kept out of one of them.
5. If a builder is free: the legs (`kit/body/leg.js`), as in the handoff before this one.

## Loose ends and open questions
Nothing changed in `docs/LOOSE-ENDS.md`. No questions for the owner.

## Measurements / reference numbers
Build in Node, one run: brain 1,503 ms (4.0 MB gzip unpacked), neuron 550 ms (2.8 MB), inside a neuron 693 ms and about 1.4 s at module load (8.5 MB). The other six were not measured.
