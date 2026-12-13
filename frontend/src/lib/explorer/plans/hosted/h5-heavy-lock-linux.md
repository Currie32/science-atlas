# Step h5: the heavy-job lock works on Linux (cloud machines)

Part of `../PLAN-hosted.md`. Found 13 Dec 2026 by the first hosted coordinator: `scripts/heavy.test.js` "a second holder waits until the first lets go" fails every time in a cloud session (3 of 3 runs, and inside `check:explorer`). One subagent turn, well under an hour. No visible change.

## Why
`frontend/scripts/heavy.mjs` line 14 hard-codes `LOCKF = '/usr/bin/lockf'` (the macOS tool). Cloud machines are Linux: there is no `lockf`, but `/usr/bin/flock` (util-linux) exists. With no `lockf`, `runHeavy` silently runs every job at once, so two or three parallel workers can bake, build or run headless Chrome at the same time on a 4-CPU machine, and the test fails.

## What to build
In `frontend/scripts/heavy.mjs` only (and its test):
1. Pick the lock tool at start: `/usr/bin/lockf` if it exists (macOS, unchanged), else `flock` (`/usr/bin/flock`, or found on PATH), else none (today's fallback: run at once).
2. The two calls with `flock`: the "is it free" probe is `flock -n <lock> true` (exit 0 = free); the real call is `flock <lock> <cmd> <args...>`. Check `flock`'s man page for the exact flags and exit codes (and whether the lock file must exist first: `lockf -k` keeps it; `flock` creates it) and say what you checked.
3. Signals and exit codes behave as today (the test file covers them).
4. If neither tool exists, print one warning line once (`heavy: no lockf or flock; running without the lock`) instead of failing silently.

## Files it may touch
`frontend/scripts/heavy.mjs`, `frontend/scripts/heavy.test.js`. Nothing else (the docs already say jobs run one at a time).

## Acceptance
- `npx vitest run scripts/heavy.test.js`: all 5 pass, three runs in a row, on this (Linux) machine.
- The macOS path is unchanged in the code (`lockf` first); say that it could not be run here.
- eslint clean on the two files.
- Dropped: everything else (nothing imports `heavy.mjs` but the `heavy` script and `check-explorer.mjs`; check with `grep` and say so).

## Numbers checked (13 December 2026)
- `heavy.mjs` line 14 `const LOCKF = '/usr/bin/lockf'`; lines 27 to 31 the probe (`-k -t 0`) and the real call (`-k <lock> cmd`).
- `which lockf` finds nothing on the cloud machine; `which flock` gives `/usr/bin/flock`.

## Rules
The brief rules (the explorer-step agent type has them). Port 5247 (unused: no server needed). Stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
