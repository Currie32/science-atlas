# Plan: all development in hosted sessions

Status: **agreed with the owner, 13 December 2026** (option B: everything hosted). Tracker item `hosted`. Follows M5 (`PLAN-science-atlas-repo.md`), whose trial step (`cd-m5-trial`, merged 13 Dec, `reports/m5-trial.md`) proved a hosted session can install, bake, run the dev server and headless Chrome, commit and push.

## Goal
The whole working pattern runs on claude.ai/code, with nothing needed from the owner's Mac:
- the owner starts one **Opus coordinator** session (environment `science-atlas`, branch `main`);
- it plans, briefs and starts **Sonnet `explorer-step` workers** as subagents inside its own cloud machine, one worktree each, 2 to 3 in parallel (the heavy-job lock queues the heavy jobs, as now);
- it reviews (looks at the shots), merges into `main` and pushes `main`;
- a **GitHub Action deploys** the site on every push to `main` and runs the live check;
- the **tracker** is a page on the site, rebuilt from `tracker.json` on every deploy; the owner gives order, notes and answers in the session chat and the coordinator writes them into the repo;
- **handoffs** are committed files in `handoffs/`, so a new session (on any machine) can pick up.

## What the docs and the trial told us (13 December 2026)
- Cloud sessions can push any branch, `main` included (the GitHub proxy does not limit branches; only GitHub branch protection would). The clone starts on a `claude/...` branch at `main`'s commit.
- Subagents from the repo's `.claude/agents/` load (the `model: sonnet` field applies); repo `.claude/skills/` load; user-level `~/.claude` skills, agents, hooks and memory do not.
- The machine: about 4 vCPU, 16 GB RAM, 30 GB disk. It pauses after a few minutes idle; a reclaimed machine is rebuilt and the conversation restored, but background jobs and subagents are not. So: never leave work only in a running process; commit every working part.
- **Artifacts are not available** in cloud sessions: no publishing or reading the claude.ai tracker page (hence the tracker on the site).
- Environment variables are readable by anyone using the environment: no credentials there. The Firebase deploy key goes in a GitHub secret.
- The setup script runs after the clone, as root, before Claude starts; cached for about two days if it finishes in about five minutes; environment variables are not set while it runs.
- Trial: npm ci about 10 s, cold bake about 55 s, dev server under 2 s, label checker 1.5 to 3 min per place at one size. `gtimeout` is missing (Linux has `timeout`); `/usr/bin/google-chrome` is a wrapper that adds `--no-sandbox` as root.

## Steps (one subagent each; built locally, because they set up the hosted pattern)

| Step | What | Files | Acceptance |
|---|---|---|---|
| h1 | **The rules travel with the repo.** The handoff skill and its reminder hook in the repo; `handoffs/` folder; session-start reads it; `gtimeout` shim in the cloud start script. | `.claude/skills/handoff/`, `scripts/hooks/`, `.claude/settings.json`, `scripts/cloud-session-start.sh`, `handoffs/` | `plans/hosted/h1-rules-in-repo.md` |
| h2 | **Deploy by GitHub Action.** Build, deploy to `science-atlas-32` (live channel), live check, on push to `main`. | `.github/workflows/deploy.yml` | `plans/hosted/h2-deploy-action.md` |
| h3 | **The tracker as a page on the site** (`/tracker/`), built from `tracker.json` with every build; no claude.ai store. | `tracker/index.html`, `scripts/tracker-*.mjs`, build config | `plans/hosted/h3-tracker-on-site.md` |
| h4 | **The docs say how we work now**: CLAUDE.md, WORKFLOW.md, CLOUD.md, CHECKS.md, explorer-step.md, DECISIONS.md, the owner's standing preferences moved in from local memory. | docs only | `plans/hosted/h4-hosted-docs.md` |

h1, h2 and h3 touch different files and run in parallel. h4 follows them (it describes what they built).

## The owner's part (checklists given at the right moment, each checked against the docs)
1. Create the `science-atlas` environment on claude.ai/code (network Limited + package managers + `api.crossref.org`, `www.ebi.ac.uk`, `science-atlas-32.web.app`; env `CHROME`, `BASH_MAX_TIMEOUT_MS`), once its menu is found (the trial's screen had no "New environment" in the Cloud menu).
2. Give GitHub the Firebase deploy key (a secret) for h2.
3. Start the first coordinator session with the starter prompt h4 writes.

## After this plan
Step work (6-0b, 6c, ...) runs in hosted coordinator sessions. The local main checkout is no longer needed; it stays usable (nothing here breaks local work).
