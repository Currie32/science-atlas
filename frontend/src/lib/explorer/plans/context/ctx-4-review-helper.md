# Step ctx-4: a helper does the whole-body review

Owner, 24 December 2026 (chat): asked "Where else are we wasting context or could use it better?", then of the five fixes: "Do them before the two speed items." The owner's yes includes this change of the rule that the coordinator looks at every review picture itself.

## Why
On 24 December the coordinator's context went from 46,000 to 258,000 tokens in the first 16 minutes, before any builder started: guides, about 20 review pictures and code read for the plans. All of it was then re-read at every later turn.

## What changes (the coordinator writes this itself; no worker)
1. A new agent type `.claude/agents/explorer-review.md` (Opus: it is judgment): it shoots all views, looks at every grid and reference, reads the scan, and hands back **at most 1,500 words**: the ranked faults, each with its view, how far away a person would notice it, the measured numbers a plan needs, the files and line numbers to change, and the three or four pictures worth the coordinator's look. It also writes the dated review into `realism-loop.md`.
2. The coordinator opens those few pictures, decides, and writes the step plans.
3. **Unchanged**: the coordinator looks at the before/after pictures of every step itself before merging, and at the merged body.
4. Written into `realism-loop.md` (step 2), `CLAUDE.md` ("Who does what") and `docs/CLOUD.md`.

## Acceptance
The next review is done this way, and its handoff says the coordinator's context before the first builder started (24 December: 258,000) and whether the helper missed something the coordinator then saw.
