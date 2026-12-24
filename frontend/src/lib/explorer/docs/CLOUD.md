# The hosted coordinator (claude.ai/code)

All development runs in hosted sessions on claude.ai/code, on a fresh clone of the public repo, with nothing needed from the owner's computer (owner, 13 December 2026; [DECISIONS.md](DECISIONS.md)). One **Opus coordinator** session plans, starts Sonnet `explorer-step` workers as subagents inside its own machine (one worktree and port each, 2 to 3 in parallel), reviews their shots, merges into `main` and pushes `main`. A GitHub Action deploys; the tracker is a page on the site; handoffs are committed files. The plan is `plans/PLAN-hosted.md`; the trial that proved the machine is `reports/m5-trial.md`.

## Environment settings (the owner sets these on claude.ai/code; they are not in the repo)
- Network: "Limited", package managers on, plus `api.crossref.org`, `www.ebi.ac.uk`, `eutils.ncbi.nlm.nih.gov`, `pmc-oa-opendata.s3.amazonaws.com` and `science-atlas-32.web.app` (the hosts that answered from the cloud on 20 December 2026; the paper hosts the owner added on 15 December, and the reference photos of step 6s33, use them). Hosts that do not help: `pmc.ncbi.nlm.nih.gov`, `www.ncbi.nlm.nih.gov/pmc` and `cdn.ncbi.nlm.nih.gov` answer 200 but serve a reCAPTCHA page instead of an article or a figure (the PMC article pages captcha the cloud); `europepmc.org` and `doi.org` are refused (403 from the proxy). Full texts and figure file names come from `www.ebi.ac.uk` (`europepmc/webservices/rest/<PMCID>/fullTextXML`, or the REST search) or `eutils.ncbi.nlm.nih.gov` (`efetch.fcgi?db=pmc&id=<number>`); figure images come from the PMC Open Access dataset on AWS (`pmc-oa-opendata.s3.amazonaws.com/<PMCID>.<version>/<file>`), which has no images for author manuscripts (`scripts/fetch-references.mjs` says so per entry).
- Env vars: `CHROME=/usr/bin/google-chrome`, `BASH_MAX_TIMEOUT_MS=1800000`.
- No secrets there (environment variables are readable by anyone using the environment). The Firebase deploy key is the GitHub secret `FIREBASE_SERVICE_ACCOUNT_SCIENCE_ATLAS_32`, already set on 13 December.
- Node 22 and Chrome are preinstalled in the image.

### Owner checklist: the environment (labels from the code.claude.com docs "Configure cloud environments" and the owner's screen, 13 December 2026; the Default environment was already set this way that day, so check it first and skip what is done)
1. Open https://claude.ai/code. GitHub must already be connected (it is for this account).
2. Open any session. In its right-hand panel under **Environment**, click the **gear** next to **Default** (the new-session **Cloud** menu has no environment settings).
3. **Network access**: **Limited**, keep **Allow package managers** ticked, and in **Allowed domains** put, one per line:
   ```
   api.crossref.org
   www.ebi.ac.uk
   eutils.ncbi.nlm.nih.gov
   pmc-oa-opendata.s3.amazonaws.com
   science-atlas-32.web.app
   ```
4. **Environment variables**, one per line:
   ```
   CHROME=/usr/bin/google-chrome
   BASH_MAX_TIMEOUT_MS=1800000
   CLAUDE_CODE_EFFORT_LEVEL=high
   ```
   (`CLAUDE_CODE_EFFORT_LEVEL` added 14 Dec: the scheduled task's dialog has no effort setting. It outranks every other effort setting, the workers' `effort` frontmatter too; both are high, so that is fine. Remove it if workers ever need another level.)
5. Leave **Setup script** empty (the repo's own start hook installs and bakes). Click **Save changes**.
6. Worked if: reopening the gear shows those settings, and a new session's first lines show `[cloud-start]` stages finishing.

## Starting a coordinator by hand
- In the browser: at https://claude.ai/code pick the environment, the repository `Currie32/science-atlas` and branch `main`, choose **Opus**, paste the prompt below, press Enter. The environment selector disappears after the first message, so set it first.
- Or from a terminal: `claude --cloud "<prompt>"` (run `/remote-env` once to pick the environment; the current branch must be pushed).
- The owner talks to the coordinator in the session chat: order, notes, answers, new ideas. The coordinator writes them into the repo (tracker order in `tracker.json`, decisions in the plans or [DECISIONS.md](DECISIONS.md)) in the same commit as the work.

### Starter prompt (a coordinator started by hand; fill in the goal)
```text
You are the Science Atlas coordinator in a cloud session. Check out main (git checkout main && git pull). Read CLAUDE.md, frontend/src/lib/explorer/docs/RUN.md, the newest file in handoffs/ and frontend/src/lib/explorer/tracker.json. Run the first-minute self-check from RUN.md. Then: <goal>. You only orchestrate: Sonnet explorer-step workers write the code, one worktree each. Review their shots yourself, merge, push main, check the Action run, update the tracker, write a handoff in handoffs/ and tell me in one line what went live. Never guess a decision that is mine: ask me here.
```

## What happens at session start
`scripts/cloud-session-start.sh` (a `SessionStart` hook in `.claude/settings.json`) does nothing unless `CLAUDE_CODE_REMOTE=true`. Hosted, it prints one `[cloud-start]` line per stage and fails loudly:
1. `[cloud-start] gtimeout -> timeout`: links Linux `timeout` as `gtimeout`, the name the docs use (macOS). If `CHROME` is unset it says `[cloud-start] CHROME not set: use CHROME=/usr/bin/google-chrome` (a hook cannot set the session's environment: export it yourself).
1b. `[cloud-start] shallow clone: git fetch --unshallow origin` then `unshallowed` (a fresh cloud clone is shallow and merging needs the history), or `full clone, no unshallow needed`. If the fetch fails it prints a WARNING: run it by hand before merging.
2. `[cloud-start] npm ci` (or `node_modules present, skipping npm ci`) in `frontend/`; the guard hook allows `npm ci` only when `CLAUDE_CODE_REMOTE=true` and only in this clone's `frontend/`; `npm install` stays blocked.
3. `[cloud-start] bake:levels`: the level packages in `frontend/public/explorer/levels/` are git-ignored.
4. `[cloud-start] checks folder (chrome-tmp, logs)`: `mkdir -p .claude/worktrees/checks/chrome-tmp .claude/worktrees/checks/logs` (Chrome's TMPDIR, and the folder the check logs go in), then `[cloud-start] done`.

`scripts/hooks/session-start.mjs` prints the worktrees, ports, load, Chrome, the lock and the newest handoff. `scripts/hooks/handoff-reminder.py` (hosted only) says when the context passes 250 k tokens: write a handoff at the next stopping point.

Timings measured in the trial (13 December 2026): `npm ci` about 10 s, cold bake about 55 s, dev server under 2 s, label checker 1.5 to 3 minutes per place per size. The machine has about 4 vCPU, 16 GB RAM and 30 GB disk.

## First-minute self-check
The coordinator runs it before anything else: [RUN.md](RUN.md), "Start".

## What is lost when the machine is reclaimed
The machine pauses after a few minutes idle. A reclaimed one is rebuilt and the conversation restored, but **background jobs, dev servers, headless Chrome and subagents are gone**, and so is everything git-ignored that is not rebuilt by the start hook: the checks folder (shots, the baseline store, the heavy lock, research records), and any worktree that was never committed. So: commit every working part (a WIP commit is fine), push each step's `cd-<step>` branch (`main` is pushed once per run, after the full check: rule 4), write the handoff before a long wait, and restart dev servers before each shot run. Nothing important lives only in a running process or in the checks folder.

## Rules that differ from local
- One session per machine, so `npm run heavy` rarely waits (its own workers queue on the lock as before). `frontend/scripts/checks-dir.mjs` resolves to `<clone>/.claude/worktrees/checks`.
- Ports are free: 5231 for the integration checkout's dev server, odd ports 5233 to 5249 for workers.
- The harness stops a background job after 30 minutes by default. When a worker needs the main checkout's dev server (5231), start it in the background with a longer `timeout` (7200000 ms, the most allowed).
- Software rendering only. No home paths in anything committed.
- No baseline shot store at the start: see [CHECKS.md](CHECKS.md), section 8.
- Artifacts cannot be published or read (the tracker is a page on the site instead).
- The coordinator pushes `main`; workers never merge, push `main` or deploy.

## The scheduled coordinator
A cloud scheduled task starts a coordinator session **every 12 hours** (the task's own name and prompt, 22 December 2026; earlier intervals: 5 and 8 hours; the coordinator set it up with the owner's OK on the prompt). Its prompt is short; the rules are in [RUN.md](RUN.md).

**Model and effort** (owner, 14 December 2026): the coordinator runs on **Opus at high effort**, the `explorer-step` workers on **Sonnet 5.6 at high effort** (owner, 22 Dec 2026: Sonnet 5.6, `claude-sonnet-5-6`, not 5.5). The repo sets both (`.claude/settings.json` `"model": "opus"`, `"effortLevel": "high"`, and `env` `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-5-6` so every use of the `sonnet` alias, including the Agent tool's `model: "sonnet"`, is 5.6; `.claude/agents/explorer-step.md` `model: claude-sonnet-5-6`, `effort: high`). Sonnet 5.6 needs **Claude Code v2.1.354 or later** (code.claude.com/docs/en/model-config); the self-check above checks it. The scheduled task also has its own model selector (claude.ai/code/routines, the task's Edit dialog): set it to Opus. It has no effort setting (owner, 14 Dec), so the effort comes from the repo's `effortLevel` and, as a backup, the environment variable `CLAUDE_CODE_EFFORT_LEVEL=high` on the Default environment (checklist above, step 4).

### The prompt
```text
You are the scheduled Science Atlas coordinator. Check out main (git checkout main && git pull). Read CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md (section "The scheduled coordinator") and the newest file in handoffs/, then follow the run rules there exactly. If another run is under 12 hours old, say so and stop.
```

### Run rules
The run rules are in [RUN.md](RUN.md): read it and follow it exactly (rules 1 to 5, same numbers).

## A single hosted step (still works)
The older route: one hosted session builds one step and a coordinator takes it back. Use it when a step should run on its own machine.
- Start it on **Sonnet 5.6** (the session's model picker) with the prompt below. It reads `CLAUDE.md`, follows `.claude/agents/explorer-step.md` as its own instructions (its clone is "your worktree"), works on branch `cd-<step>` from `main`, does not edit `tracker.json`, writes `reports/<step>.md` in the report format of [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md), commits at most 10 small PNGs (3 MB) under `reports/<step>/`, and pushes the branch. It never merges, pushes `main` or deploys.
  ```text
  Read CLAUDE.md, frontend/src/lib/explorer/docs/CLOUD.md and .claude/agents/explorer-step.md, and follow them. Your step plan: frontend/src/lib/explorer/plans/<topic>/<step>.md. Branch cd-<step> from main; report in reports/<step>.md; push the branch. Never merge, push main or deploy.
  ```
- The coordinator takes it back: `git fetch origin cd-<step>`, read `reports/<step>.md`, look at the shots, `scripts/new-step.sh` a worktree from that branch for its own checks, merge as usual, remove `reports/<step>*` (or keep it as a record).
