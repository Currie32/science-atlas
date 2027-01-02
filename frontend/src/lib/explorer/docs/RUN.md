# A scheduled run

What a coordinator run needs, in order: start, lock, steps, merge, check, push, handoff. Setting up the environment and what a reclaimed machine loses: [CLOUD.md](CLOUD.md). The other rules: [CLAUDE.md](../../../../../CLAUDE.md). Other docs by section, when a task needs them: [README.md](README.md).

## 1. Start: first-minute self-check (the coordinator runs it before anything else)
```bash
git checkout main && git pull                                   # the clone starts on a claude/... branch
echo "$CHROME"                                                   # /usr/bin/google-chrome; if empty: export CHROME=/usr/bin/google-chrome
curl -s -o /dev/null -w '%{http_code}\n' "https://api.crossref.org/works?rows=0"   # 200 (the network allow-list works; a HEAD request gets 405)
git push --dry-run origin HEAD:refs/heads/check-push             # shows "[new branch]"; nothing is pushed. Do not push it for real.
command -v gtimeout                                              # the link from the start hook
claude --version                                                 # 2.1.354 or later (Sonnet 5.6 for the workers); older: say so, workers would not get 5.6
```
Anything that fails: say so to the owner before starting work.

## 2. Read, then plan
The newest file in `handoffs/` (by the date in its name, not the file time), `LOOSE-ENDS.md`, `tracker.json`. For a body step also `plans/whole-body/realism-loop.md`. A whole-body review goes to an `explorer-review` subagent (that plan, step 2), not to the coordinator.

## 3. Steps
One step plan per agent, launched on the model its plan names (`Model:`; Haiku where the work is simple enough); `scripts/new-step.sh <step> <port>`; agent type `explorer-step` (brief: plan path, worktree, port). At most two workers at once; a further round on a step goes to a fresh worker (`CLAUDE.md`, "Who does what"). Commit every working part and push each `cd-<step>` branch. A dev server on 5231 for workers runs in the background with `timeout` 7200000 ms (the default stops it after 30 minutes).

## Run rules (merge, check, push, handoff; numbered 1 to 5, cited elsewhere by number)
1. **One coordinator at a time.** The marker is the file `handoffs/coordinator-lock` on `main` (the cloud git proxy refuses branch deletions, so a lock branch cannot be released; `handoffs/**` never triggers a deploy). It holds one line: `running since <UTC time> <session link>` or `free since <UTC time>`.
   - Start of a run: `git checkout main && git pull`. If the file says `running` and that time is **under 3 hours old** (owner, 1 Jan 2027: as in the scheduled prompt; 12 before), exit at once with one line. Otherwise write `running since $(date -u +%FT%TZ) <this session's link>`, commit it alone ("coordinator lock: taken") and `git push origin main`; if the push is refused because `main` moved, pull, read the file again and decide again.
   - Last act of a run, also when it ends early: write `free since <UTC time>`, commit ("coordinator lock: released") and push.
2. **Owner decisions are never guessed, and realism is never a question** (owner, 19 Dec 2026: "the body should be created at all levels to be realistic"): a choice about looking real, or between sources that disagree, is settled from real data by the coordinator (the direct measurement of what is seen wins), written into the plan and built; only a decision that is not about realism (scope, priorities, accounts) is a question. For those, add the question to `tracker.json` `questions` (id, asked, question, context, options; see [WORKFLOW.md](WORKFLOW.md), Tracker), commit it (it goes out with the run's one push, rule 4), and work on something else or stop. Settled answers arrive in a session's chat or in `questions` answers that a coordinator writes in (then record them in the plan or [DECISIONS.md](DECISIONS.md) and remove the question).
3. **At most three small steps per run** (one plan each, [WORKFLOW.md](WORKFLOW.md), "Small steps"), taken from the top of the queue in `tracker.json` that needs no owner decision. No long agents started late: a run has about five hours and must end clean.
4. **Each run ends clean, with one push that deploys** (owner, 20 Dec 2026: one full check, one push, one deploy per run):
   - Each finished step is reviewed and merged into `main` **locally**, its tracker move in the merge commit (`npm run tracker:step -- <id> merged`), with only the checks the merge itself can break (`npm run -s heavy -- npm run -s test:quiet -- related <files>` on the files both sides changed, the step's own tests). No push yet; the step's `cd-<step>` branch is already pushed, so a reclaimed machine loses nothing but the merge.
   - After the run's last merge: **one** `npm run check:explorer` (with `--browser --only=` every place the run touched). If it fails, find the merge that broke it (run the failing tests at each merge commit), fix or revert that merge, and run the full check again.
   - Then move each merged item to `live` in one commit (`npm run tracker:step -- <id> live "what it gives now"`: it leaves `now` for `tracker-done.json`, so commit both files; the Action's live check is the alarm: a red run is fixed forward in the same run) and push `main` **once**. Never push a tracker move or a question on its own: every push of `tracker.json` deploys.
   - In the handoff, under "Measurements": what `python3 scripts/worker-tokens.py` prints (the tokens of each worker), and the written tokens for each part that got finished. If a part took more than two workers, one line on why.
   - Then: the Action's run checked and green, `tracker.json` updated, `docs/LOOSE-ENDS.md` updated (new loose ends added, closed ones removed, in the same commit as the handoff), a handoff committed and pushed (`handoffs/HANDOFF-<topic>-<date>.md`), no subagent, dev server or Chrome still running, the lock file set to `free`. An unfinished step is committed on its `cd-<step>` branch (pushed) and named in the handoff.
5. The normal rules of [CLAUDE.md](../../../../../CLAUDE.md) apply: test only what a change can break, the full `check:explorer` once per run after the last merge, the realism pass, never push unchecked work to `main`.

Merge conflicts: [WORKFLOW.md](WORKFLOW.md), "Merging into main". Deploy check: [CLAUDE.md](../../../../../CLAUDE.md), "Deploys". Handoff: the `handoff` skill.
