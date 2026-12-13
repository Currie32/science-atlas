# M5 trial report: label checker `--only` takes a list (hosted)

Step plan: `frontend/src/lib/explorer/plans/science-atlas/m5-trial.md`. Run in a hosted session (claude.ai/code) on branch `cd-m5-trial` from `main` (3ddf2ae).

## 1. Commits
- `7bb14fa` Label checker: --only takes a comma-separated list of place ids; unknown id is an error
- (this report) Report for the M5 hosted trial

## 2. Files changed
- `frontend/scripts/check-explorer-labels.mjs`: `--only=` is split on commas into a list of place ids; after the walk from `brain` and the registry are merged, any id that is not a known place exits 1 with one line (`--only: unknown place id: nosuchplace`) before any place is checked; otherwise the place list becomes exactly the given ids in the given order (each still checked in its own fresh browser, retried once). The old per-place `pid !== only` filter is gone. Usage comment updated.
- `reports/m5-trial.md`: this report.

Nothing else touched; `check-explorer.mjs` still passes one place per run, which behaves as before.

## 3. What was built
No level. Argument handling of the label checker only. A single id behaves as before: the walk and the registry are unchanged, and a registered place the walk does not reach (detached, e.g. DNA) is still accepted because the registry places are added to the list before the check. One small change of behaviour for the single-id form: an id that is not registered used to be checked anyway (an empty view that passed); it is now an error, as the plan asks.

## 4. Tests
- `npx eslint scripts/check-explorer-labels.mjs`: clean.
- Vitest: dropped (the plan drops it; no tests cover this script's argument parsing).

## 5. Sources / 6. Ids / 7. Numbers / 9. Pins that moved
Not applicable (no content, no geometry, no package change).

## 8. Checks
All with `CHROME=/usr/bin/google-chrome`, dev server on 5231, from `frontend/`, `timeout 2400 npx -y node@22 scripts/check-explorer-labels.mjs http://127.0.0.1:5231 --sizes=1440x900 ...`:

| `--only=` | Output | Exit | Time |
|---|---|---|---|
| `membrane,ampa` | `1440x900 membrane: 10 views, 0 problem(s)` / `1440x900 ampa: 12 views, 0 problem(s)` / `Checked 22 views.` / `No overlay problems.` | 0 | 268 s |
| `membrane` | `1440x900 membrane: 10 views, 0 problem(s)` / `Checked 10 views.` / `No overlay problems.` | 0 | 179 s |
| `membrane,nosuchplace` | `--only: unknown place id: nosuchplace` | 1 | 60 s (the walk from brain runs first) |

Membrane gives the same 10 views alone as in the list run. Each run also printed `detail: low (software budget 400k triangles)` twice (the walk browser and the place browser).

Dropped: vitest, build, shots, the full `check:explorer` (the plan drops them; the change is the script's argument handling only). There is no baseline from the main checkout in a hosted session.

## 10. Screenshots
None taken (dropped by the plan). `frontend/label-check/` stayed empty (no failures).

## 11. Verdict
The fix works as the plan asks: a list checks exactly those places in order, a single id is unchanged, an unknown id fails loudly. The unknown-id check needs the registry import to work; if that import ever failed (the dev server not serving `/src/lib/explorer/registry.js`), a real detached place would be reported as unknown, where before it was checked. That is the safer failure. The hosted set-up worked for install, bake, dev server, headless Chrome and commit. The first push was refused (GitHub App access, see below); after the owner fixed access, the push worked.

## Hosted environment
- **Start hook**: ran. The output showed both `SessionStart` hooks: `[explorer session start]` and `[cloud-start]` with the stages `npm ci` (`added 198 packages in 9s`), `bake:levels` (`levels: 7 baked, 0 up to date (55.2 s)`: chromatin 29.8 s, dna 1.7 s, hippocampus 4.2 s, mitochondrion 1.6 s, nucleosome 8.5 s, nucleus 9.1 s, transport 0.2 s), `checks folder`, `done`. The hook's total wall time was not printed; the stages add up to about 65 s plus npm start-up.
- **Dev server**: `npm run dev -- --port 5231 --strictPort` answered after 1.4 s (its `predev` bake was `0 baked, 7 up to date (0.1 s)`; Vite `ready in 244 ms`).
- **Label runs**: 268 s (two places), 179 s (one place), 60 s (unknown id; walk only). Software rendering, no lock contention.
- **Versions**: Chrome `Google Chrome for Testing 158.0.8127.88`; `/usr/bin/google-chrome` is a small wrapper script that runs `/opt/pw-browsers/chromium` and adds `--no-sandbox` when run as root (the session runs as root). Node `v22.23.5` preinstalled; `npx -y node@22` fetched `v22.24.0`.
- **Workarounds**:
  - `gtimeout` is not installed (it is the macOS coreutils name); used `timeout` (GNU coreutils, `/usr/bin/timeout`).
  - `CHROME` was not set in the environment, and `BASH_MAX_TIMEOUT_MS` was not set either: the environment variables from `docs/CLOUD.md` were not applied to this session (most likely the session was not started on the `science-atlas` environment). `CHROME=/usr/bin/google-chrome` was set per command. Long runs went in the background, so the Bash timeout did not matter.
  - The session started on a harness branch (`claude/...`), not `main`, at the same commit as `main`; the step branch was made from `main` as asked.
- **Push**: the first `git push -u origin cd-m5-trial` was refused with HTTP 403 (`Claude doesn't have GitHub access to Currie32/science-atlas`): the Claude GitHub App had no access to the repository for this account. The owner reconnected GitHub and gave the app access, the session was resumed, and the push then worked. On resume the start hook ran again: `node_modules present, skipping npm ci`, bake `0 baked, 7 up to date (0.1 s)`.
- **Network**: enough for this step (npm registry for `npm ci` and `npx -y node@22`). `api.crossref.org` and `www.ebi.ac.uk` were both refused by the proxy (HTTP 403, host not allowed), which fits the session not being on the `science-atlas` environment. A step that verifies sources would be blocked.
- **What `docs/CLOUD.md` should say differently**:
  - Use `timeout` hosted, not `gtimeout` (or add a `command -v gtimeout || alias` note); CLAUDE.md's "wrapped in `gtimeout`" is macOS-only.
  - "Worked if": the stage lines are prefixed `[cloud-start]`, not `cloud-session-start`.
  - Add a check at the start of a hosted step: `echo $CHROME` and one fetch of `api.crossref.org`, to tell at once whether the session is on the `science-atlas` environment; if not, set `CHROME` per command.
  - Note that the clone starts on a `claude/...` branch and the step branch is made from `main`.
  - Before the first hosted step, check that a push works (GitHub connected and the Claude GitHub App installed on the repository); this trial's first push was refused until the owner gave the app access.
  - Timings: npm ci about 10 s, cold bake about 55 s, dev server under 2 s, label checker about 1.5 to 3 min per place at one size.
