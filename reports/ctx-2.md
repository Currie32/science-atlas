# ctx-2: short current docs, the history in an archive

Sizes in bytes (KB = 1000 bytes), measured on the branch against `main` before the step.

| File | Before | After |
|---|---|---|
| `plans/whole-body/realism-loop.md` | 34,110 | 11,004 |
| `docs/LOOSE-ENDS.md` | 18,279 | 9,610 |
| `docs/CLOUD.md` | 15,705 | 11,300 |
| `docs/RUN.md` (new) | 0 | 5,706 |
| `ROADMAP.md` | 12,370 | 4,849 |
| `docs/README.md` | 3,807 | 6,467 |
| `SPEC.md` (one line added; now read by section) | 88,485 | 88,576 |
| `docs/WORKFLOW.md` (one bullet) | 21,468 | 21,411 |

Read at the start (assumes the proposed `CLAUDE.md` and agent wording below; without it `CLAUDE.md` still names whole files and the coordinator saves only about 30 KB):

| Who | Before | After |
|---|---|---|
| Coordinator (CLAUDE, WORKFLOW, CHECKS, ADDING-A-LEVEL, CLOUD, SPEC sections, DECISIONS, LOOSE-ENDS, handoff, tracker.json, realism-loop) against (CLAUDE, RUN, LOOSE-ENDS, handoff, tracker.json, realism-loop, the README table) | about 237,000 | about 69,000 |
| Builder, body step | about 119,000 (+ 115,000 if `sources.json` was read whole) | about 48,000 |
| Builder, script or docs step | same | about 32,000 |
| Builder, level step | same | about 80,000 (86,000 with KNOWLEDGE.md) |

The level step misses "half": `ADDING-A-LEVEL.md` (22 KB, owned by ctx-1) is the guide and is read whole.
The builder figures use section sizes of `CHECKS.md` today; ctx-1 and ctx-3 change these files.

## Rules and owner quotes: old place, new place

| Rule or quote | Old place | New place |
|---|---|---|
| Run rules 1 to 5 (lock, owner decisions and the 19 Dec quote, three steps, one check/push/deploy and the 20 Dec quote, CLAUDE rules) | `CLOUD.md`, "Run rules" | `RUN.md`, "Run rules", word for word, same numbers; `CLOUD.md` points there |
| First-minute self-check, "Anything that fails: say so to the owner" | `CLOUD.md` | `RUN.md`, "1. Start", word for word; `CLOUD.md` keeps the heading and points there |
| Coordinator-by-hand starter prompt: reads CLOUD.md, self-check from CLOUD.md | `CLOUD.md` | same place, now RUN.md (the scheduled task's prompt is unchanged) |
| "The rules are here" (scheduled task) | `CLOUD.md` | "the rules are in RUN.md" |
| Loose ends updated by run rule 4 | `LOOSE-ENDS.md` intro | same, cites `RUN.md` |
| "give it the same limit, never a skip"; "Pull before every push"; format of an entry | `LOOSE-ENDS.md` | same place. New: "keep each entry within three lines; history and watches go to the archive" |
| Watches with nothing to do, long history of entries | `LOOSE-ENDS.md` | `docs/archive/LOOSE-ENDS.md` (full old file, verbatim, plus the list of watches) |
| Goal; all eight principles (with the 7 Dec complete-detail quote) | `ROADMAP.md` | same place, word for word |
| 30 Nov quote and the four points | `ROADMAP.md`, "Current focus" | `ROADMAP.md`, "The owner's direction", word for word |
| Levels change only by a button; no edges except the body's surface (8 Dec); disease layers paused | `ROADMAP.md` | same section |
| Organs built directly, no organ kit up front; CC0 scan data "is the user's call"; the three rules for every kit | `ROADMAP.md`, "Later" | `ROADMAP.md`, "Building organs and kits" |
| Agreed order of body parts and kits (29 Nov) | `ROADMAP.md` | pointer to `DECISIONS.md` (already there); full list in `docs/archive/ROADMAP.md` |
| "Keep this file short and current: update it when a piece ships, starts or changes priority" | `ROADMAP.md` | **reworded**: "Keep this file short and current (what ships or starts is recorded on the progress page)". Coordinator to confirm |
| Way of working: plan first, one worker per worktree, review by screenshots, merge | `ROADMAP.md` | same, shorter |
| Deploy by `firebase deploy` with standing OK; checks list; tracker in the same commit; `tracker:sync` | `ROADMAP.md` | the deploy line was out of date (`CLAUDE.md` "Deploys": push `main`); tracker rules are in `WORKFLOW.md` "Tracker" and `ROADMAP.md` |
| realism-loop: owner quotes of 14, 15, 18, 19, 20, 24 Dec; steps 1 to 4; "Rules for every realism step" | `realism-loop.md` | same place, word for word |
| realism-loop step 1 names "6s5b, 6s6, 6s7" (all done) | `realism-loop.md` | names removed; old line in the archive |
| Known faults (causes, numbers), review 8 | `realism-loop.md` | short list in place; full text verbatim in `realism-loop-archive.md` |
| "Read first: SPEC.md (...), latest plan, model package, KNOWLEDGE.md, sources.json, the docs" | `WORKFLOW.md`, "Rules for subagent briefs" | **reworded**: the step plan, then the README table for the kind of step; never SPEC.md or sources.json whole. KNOWLEDGE.md only when adding parts, sources or ids |
| "Which to read first" bullets | `docs/README.md` | rows of the new table (new project, level, review, label, merge) |

Nothing-lost check: every sentence of the old `ROADMAP.md`, `README.md`, `CLOUD.md`, `LOOSE-ENDS.md`, `SPEC.md` and the realism-loop archive is found in the new files or `docs/archive/`; the only two that are not word for word are the `WORKFLOW.md` bullet and the last line of `realism-loop.md` (both above). No broken markdown links in the docs except one older one, `plans/science-atlas/m5-hosted.md` to `ADDING-A-LEVEL.md`. `tracker-sync.mjs --check` passes.

## Proposed wording (the coordinator's files)

### CLAUDE.md, replace the section "Read first"
```markdown
## Read first
In `frontend/src/lib/explorer/`, at the start of a run read only these, whole:
- `docs/RUN.md` (a run in order: start, lock, steps, merge, check, push, handoff)
- the newest `handoffs/HANDOFF-*.md` (committed; the newest date in the name wins)
- `docs/LOOSE-ENDS.md` (every known small fault and open end, in one list; handoffs change it, they do not repeat it)
- `tracker.json`

Read the rest only when a task needs it, by section: `docs/README.md`, "What to read, by kind of step" (`docs/WORKFLOW.md`, `docs/CHECKS.md`, `docs/ADDING-A-LEVEL.md`, `docs/CLOUD.md`, `docs/REALISM.md`; `docs/DECISIONS.md` by entry; `SPEC.md` by section, never whole).
```
Also in CLAUDE.md: under "Checks", "`docs/CLOUD.md` run rule 4" becomes "`docs/RUN.md` run rule 4"; under "Cloud facts", "Scheduled runs and the first-minute self-check: `docs/CLOUD.md`." becomes "Scheduled runs and the first-minute self-check: `docs/RUN.md`; the environment: `docs/CLOUD.md`."

### .claude/agents/explorer-step.md, replace the section "Read first"
```markdown
## Read first
The step plan, whole. Then what `frontend/src/lib/explorer/docs/README.md`, "What to read, by kind of step", names for your kind of step, by section (one section: `awk '/^## .*Labels/{f=1;print;next} /^## /{f=0} f' SPEC.md`). Never read `SPEC.md` whole, and never `sources.json` whole (search it with `grep`). The worktree, git and heavy-job rules are below; `WORKFLOW.md` need not be read.
```

### .claude/skills/handoff/SKILL.md (optional)
Line 91: "`docs/CLOUD.md`" becomes "`docs/RUN.md`". Line 95 stays.

### For ctx-1's file, `docs/ADDING-A-LEVEL.md` (not edited)
Sections 13 and 14 ask for "ROADMAP.md is current"; with the live list gone this is "the tracker is current (`npm run tracker:step`), ROADMAP.md only if the direction changed".
