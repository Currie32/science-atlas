# Running a step hosted (claude.ai/code, `claude --cloud`)

A hosted session works on a fresh clone of the public repo and can build one explorer step end to end: install, bake, run the checks (headless Chrome included), commit, push a `cd-<step>` branch with a report. The main session (local) reviews, merges and deploys. Not yet proven by a trial step (needs the environment below).

## Environment settings (the owner sets these once on claude.ai/code; they are not in the repo)
- Network: "Limited", with package managers plus `api.crossref.org` and `www.ebi.ac.uk`.
- Env vars: `CHROME=/usr/bin/google-chrome`, `BASH_MAX_TIMEOUT_MS=1800000`.
- No secrets needed. Node 22 and Chrome are preinstalled in the image.

### Owner checklist (labels from the code.claude.com docs "Configure cloud environments" and the owner's screen, 13 December 2026)
1. Open https://claude.ai/code. GitHub must already be connected (it is for this account).
2. In the row under the message box, click **Cloud ⌄** (the environment selector, next to the repository name `science-atlas ⌄`), then **New environment** at the bottom of the menu.
3. Name it `science-atlas`. **Network access**: **Limited**, keep **Allow package managers** ticked, and in **Allowed domains** put, one per line:
   ```
   api.crossref.org
   www.ebi.ac.uk
   ```
4. **Environment variables**, one per line:
   ```
   CHROME=/usr/bin/google-chrome
   BASH_MAX_TIMEOUT_MS=1800000
   ```
5. Leave **Setup script** empty (the repo's own start hook installs and bakes). Click **Add environment**.
6. Worked if: the environment selector (where it said **Cloud**) now shows `science-atlas`. To change it later: hover its row in the selector menu, click the settings icon, **Save changes**.

### Starting a step hosted
- In the browser: at https://claude.ai/code pick the environment `science-atlas`, the repository `Currie32/science-atlas` (selector below the input box) and branch `main`, paste the prompt the main session gives you, press Enter. The environment selector disappears after the first message, so set it first.
- Or from the terminal in the main checkout: run `/remote-env` once in Claude Code and choose `science-atlas`; then `claude --cloud "<prompt>"` starts a hosted session on the current branch (it must be pushed).
- Worked if: the session's first lines show `cloud-session-start` stages (npm ci, bake) finishing.

## What happens at session start
`scripts/cloud-session-start.sh` (a second `SessionStart` hook in `.claude/settings.json`) does nothing unless `CLAUDE_CODE_REMOTE=true`. Hosted, it prints one line per stage and fails loudly:
1. `npm ci --no-audit --no-fund` in `frontend/` if `node_modules` is missing (the guard hook allows `npm ci` only when `CLAUDE_CODE_REMOTE=true` and only in this clone's `frontend/`; `npm install` stays blocked).
2. `npm run bake:levels` (the level packages in `frontend/public/explorer/levels/` are git-ignored).
3. `mkdir -p .claude/worktrees/checks/chrome-tmp` at the repo root (Chrome's TMPDIR).

Timing: not measured in this step. A cold bake of all packages takes minutes on a laptop (a repeat run, with nothing changed, takes seconds); expect the whole start to take several minutes on the VM.

## The hosted agent's job
The hosted session is the step's worker (the local `explorer-step` subagent's role): start it on **Sonnet** in the model picker, not Opus. Opus stays in the local main session, which writes the plan and the prompt, then reviews, merges and deploys. The hosted session builds the step itself and does not spawn further agents.
- Read `CLAUDE.md`, then `.claude/agents/explorer-step.md` and follow it as your own instructions (it is the local worker's prompt: the rules, the checks, the report format), with "your worktree" meaning this clone and the branch below. Then read the step plan. Work on branch `cd-<step>` from `main`.
- Don't edit `tracker.json` or publish anything: the main session moves the tracker (it would conflict on merge).
- Build the step; run the checks the plan lists (CHECKS.md). Shots are shot with `CHROME` set; there is no baseline from the main checkout, so say so in the report.
- Write `reports/<step>.md` in the report format of [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md) ("Report format"), plus the shot paths. Commit shots under `reports/<step>/` only if they are small PNGs, at most 10 and 3 MB in all.
- Push the branch `cd-<step>`. Never merge, never deploy, never push `main`.

## The prompt (the main session gives the owner this, with the step filled in)
```text
Read CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md and .claude/agents/explorer-step.md, and follow them. Your step plan: frontend/src/lib/explorer/plans/<topic>/<step>.md. Branch cd-<step> from main; report in reports/<step>.md; push the branch. Never merge, push main or deploy.
```
Start it on Sonnet, environment `science-atlas` (or the default Cloud until that exists), branch `main`.

## How the main session takes it back
`git fetch origin cd-<step>`, read `reports/<step>.md`, look at the shots, then `scripts/new-step.sh` a local worktree from that branch for its own checks (bake, related tests, shots against the baseline), and merge as usual. Remove `reports/<step>*` when merging, or keep the report in `reports/` if the owner wants a record.

## Rules that differ from local
- No lock contention: one session per VM, so `npm run heavy` never waits. `frontend/scripts/checks-dir.mjs` resolves to `<clone>/.claude/worktrees/checks` (the clone's own `.git` is the common dir).
- Ports are free (use 5231 for the dev server). Background dev servers die when the VM idles: restart them before each shot run.
- Software rendering only. No `/Users/...` paths in anything committed.
- Never deploy from a hosted session.
