# Step ctx-2: short current docs, the history in an archive

Owner, 24 December 2026 (chat): asked "Where else are we wasting context or could use it better?", then of the five fixes: "Do them before the two speed items." 

## Why
The guides and lists a coordinator reads at the start of a run are about 45,000 tokens, and many entries retell faults that are fixed. `SPEC.md` is 88 KB and named as reading for every builder. `ROADMAP.md` was last updated on 1 December.

## What to do
1. **`plans/whole-body/realism-loop.md`** (34 KB): "Known faults" says only what is wrong now, one or two lines a region; causes and old numbers go to `realism-loop-archive.md`. Target under 12 KB.
2. **`docs/CLOUD.md`**: a new short file `docs/RUN.md` with only what a scheduled run needs in order (start, lock, steps, merge, check, push, handoff), under 6 KB. The rest of `CLOUD.md` stays for setting up. The scheduled task's prompt names `CLOUD.md`, section "The scheduled coordinator", and only the owner can change it: that section stays, and says "read `RUN.md`".
3. **`docs/LOOSE-ENDS.md`**: entries over three lines shortened to what, where and what closes it; watches with nothing to do go to an archive file.
4. **Builders read what their step needs**: a table "for a body step read ..., for a level step ..., for a script ..." replaces the list of whole files, in `docs/README.md`; `SPEC.md` by section and not whole.
5. **`ROADMAP.md`**: brought up to date or cut to the principles with a link to the progress page.
6. Nothing is lost: every sentence removed is in an archive file or is said elsewhere. Rules and the owner's quotes are never dropped or softened: list each rule before and after.

`CLAUDE.md` and `.claude/agents/explorer-step.md` are changed by the coordinator, not by the worker (a worker may not change its own configuration): the worker's report gives the new wording.

## Acceptance
- A table: file, KB, before and after, and the sum a coordinator and a builder read at the start. Target: half.
- `npm run tracker:sync` passes; no broken links between the docs.

## Numbers checked (24 December 2026, on `main`)
Bytes: `CLAUDE.md` 10,293; `docs/CLOUD.md` 15,705; `docs/WORKFLOW.md` 21,468; `docs/CHECKS.md` 37,433; `docs/ADDING-A-LEVEL.md` 21,915; `docs/LOOSE-ENDS.md` 18,279; `docs/DECISIONS.md` 34,981; `SPEC.md` 88,485; `ROADMAP.md` 12,370; `realism-loop.md` 34,110 (its archive 17,205); `tracker.json` 21,109; the newest handoff about 7,000.

## Shared files
`ctx-1` and `ctx-3` run at the same time. `docs/CHECKS.md` belongs to `ctx-3` and `docs/ADDING-A-LEVEL.md` to `ctx-1`: do not edit them; put wording you want there in the report. A script or test may read a doc by its headings: search `scripts/` and `src/` for the name of each doc before moving a heading.

## Rules
The brief rules (the explorer-step agent type has them). Commit after every working part, push the branch; do not merge, push main or move the tracker. Effort: medium.
