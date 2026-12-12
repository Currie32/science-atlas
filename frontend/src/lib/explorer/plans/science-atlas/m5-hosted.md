# M5 step 2: hosted sessions can build a step

Part of `../PLAN-science-atlas-repo.md` (M5). Step 1 (`CLAUDE.md`) is merged. One subagent turn, under an hour. No app code changes.

## Goal
A hosted Claude Code session (claude.ai/code, or `claude --cloud`, on a fresh clone of the public repo) can build one explorer step end to end: install, bake, run the step's checks including headless Chrome, commit, and push a `cd-<step>` branch with a report. The main session (local) still reviews, merges and deploys.

Reuse the daves-world notes (its `cloud-setup` branch, commit `015bb9f`: `scripts/CLOUD.md`, `scripts/cloud-session-start.sh`, a SessionStart hook). Their content, so you need not open daves-world:
- `cloud-session-start.sh`: exits 0 unless `CLAUDE_CODE_REMOTE=true`; then `cd "$CLAUDE_PROJECT_DIR/frontend"` and `npm ci --no-audit --no-fund` if `node_modules` is missing.
- `CLOUD.md`: environment settings live on claude.ai/code (not in the repo): network "Limited" with package managers plus `api.crossref.org` and `www.ebi.ac.uk`; env vars `CHROME=/usr/bin/google-chrome`, `BASH_MAX_TIMEOUT_MS=1800000`; no secrets needed; Node 22 and Chrome preinstalled. Rules: never deploy from a hosted session; software rendering only; background dev servers die when the VM idles, so restart them.

## Changes
1. **`scripts/cloud-session-start.sh`** (new, executable): does nothing locally. In a hosted session: `npm ci --no-audit --no-fund` in `frontend/` if `node_modules` is missing, then `npm run bake:levels` (the level packages are git-ignored), then `mkdir -p .claude/worktrees/checks/chrome-tmp` at the repo root. Print one line per stage; fail loudly.
2. **`.claude/settings.json`**: add the cloud script to `SessionStart` next to the existing `session-start.mjs` (keep both; keep the PreToolUse guard).
3. **`scripts/hooks/guard-bash.mjs`**: it blocks `npm ci` today. Allow `npm ci` **only** when `CLAUDE_CODE_REMOTE=true` and the command runs in the repo's own `frontend/` (the hosted clone has no shared `node_modules` to protect). Everything else stays blocked. In a hosted session also allow writes under `/tmp` only if they are the harness's own; otherwise keep the rule as it is. Unit-test the new branch if the hook has tests; otherwise test by piping sample JSON into it (show the commands in the report).
4. **`$CHROME`**: `frontend/scripts/check-explorer.mjs`, `explorer-prof.mjs` and `explorer-mem.mjs` still hard-code the macOS Chrome path; read `process.env.CHROME` first, as the other Chrome scripts already do. Check `shoot-*.mjs`, `baseline*.mjs` and any other script that spawns Chrome the same way (`grep -l "Google Chrome" frontend/scripts/*.mjs`).
5. **Locks and paths in a hosted clone**: `frontend/scripts/checks-dir.mjs` finds `<main checkout>/.claude/worktrees/checks` from the git dir. In a hosted clone there are no worktrees; confirm by reading the code (and a quick `node -e` from the repo root) that it resolves to `<clone>/.claude/worktrees/checks` and that `npm run heavy` works there. Fix only if it does not.
6. **`docs/CLOUD.md`** (in `frontend/src/lib/explorer/docs/`): how to run a step hosted.
   - The environment settings above (the owner sets them once on claude.ai/code).
   - What the session-start script does and how long it takes (measure `bake:levels` from a clean `public/explorer/levels/` in your worktree if quick; otherwise give the last known bake time and say so).
   - The hosted agent's job: read `CLAUDE.md` and its step plan, work on branch `cd-<step>` from `main`, write `reports/<step>.md` (the report in [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md) "Report format", plus shot paths, which it commits under `reports/<step>/` only if they are small PNGs, at most 10 and 3 MB in all), push the branch. It never merges, deploys or pushes `main`.
   - How the main session takes it back: `git fetch origin cd-<step>`, read the report, look at the shots, then a local worktree from that branch for its own checks, merge as usual.
   - Rules that differ from local: no lock contention (one session per VM), ports free, no `/Users/...` paths.
   - Link it from `CLAUDE.md` (one line under "Read first" or "Layout and ports") and from `docs/WORKFLOW.md` (one line).
7. **`reports/`**: a `reports/README.md` saying what goes there (one line per rule above). Not git-ignored.
8. **`plans/PLAN-science-atlas-repo.md`**: update the M5 state note: step 2 done; what is left is a trial hosted step (needs the owner to set the environment on claude.ai/code).

## Files it may touch
New: `scripts/cloud-session-start.sh`, `frontend/src/lib/explorer/docs/CLOUD.md`, `reports/README.md`. Edit: `.claude/settings.json`, `scripts/hooks/guard-bash.mjs` (and its test, if any), `frontend/scripts/check-explorer.mjs`, `explorer-prof.mjs`, `explorer-mem.mjs` and any other Chrome-spawning script missing `$CHROME` (one-line change each), `CLAUDE.md` (one line), `frontend/src/lib/explorer/docs/WORKFLOW.md` (one line), `frontend/src/lib/explorer/plans/PLAN-science-atlas-repo.md` (state note).

## Acceptance (only what this can break)
- `bash scripts/cloud-session-start.sh` with `CLAUDE_CODE_REMOTE` unset exits 0 and does nothing.
- The guard hook: `npm ci` still blocked locally; allowed with `CLAUDE_CODE_REMOTE=true` in `frontend/`; `npm install` still blocked in both; `git add -A` still blocked (show the sample inputs and outputs).
- `.claude/settings.json` is valid JSON and keeps both existing hooks.
- `node --check` on every edited `.mjs`; `npx eslint` on the edited scripts.
- `checks-dir.mjs` resolution explained (code reading plus one `node -e`).
- Dropped: Chrome runs, vitest, build, bake (the scripts' behaviour is unchanged locally: `$CHROME` falls back to the same path). The real proof is the trial hosted step, which needs the owner's environment settings.

## Numbers checked (11 December 2026)
- Chrome scripts without `process.env.CHROME`: `check-explorer.mjs`, `explorer-prof.mjs`, `explorer-mem.mjs` (grep). The others already read it.
- `guard-bash.mjs` line 44 blocks `npm install|i|add|ci`.
- `.claude/settings.json` today: PreToolUse guard + SessionStart `session-start.mjs`.

## Rules
The brief rules (the explorer-step agent type has them). No npm install or ci locally; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy. No home paths in anything committed (the repo is public).
