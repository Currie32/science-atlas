# Body Explorer docs: index

The Body Explorer is the zoomable 3D "Google Maps for the body" at `/` of the Science Atlas site (this repo). Start here to find the right file. All paths are under `frontend/src/lib/explorer/` unless noted.

## What to read, by kind of step

Read your step plan whole. Then only what your kind of step names, by section, never a whole long file unless it says so. `SPEC.md` is never read whole.

| Your step | Read |
|---|---|
| **A body step** (skin, `kit/body`, the body level) | `SPEC.md` "Principles"; `REALISM.md` "Realistic from the first build" and "Review checklist"; `CHECKS.md` "Related tests", "Step screenshots", "Reference photos and review grids", "The skin scan", "The skin's budget"; `SCALES.md`, the `body` row of "The table"; the code files of your region |
| **A level step** (a new or changed place) | `ADDING-A-LEVEL.md`, whole (it is the guide); `SPEC.md` "Principles", "Level packages" (with "How to migrate a level"), "Labels", the paragraphs of your level and its parent; `SCALES.md` "The rule" and your rows; `REALISM.md` your scale in "What it should look like" and "Compare against", and "Review checklist"; `CHECKS.md` "The checks", "The browser label checker", "Related tests"; the latest plan of your topic and the model level's package |
| **Engine, camera, tours, labels or runtime code** | `SPEC.md` "Principles" and the section you change ("Free camera", "The place format", "Explore mode and tours", "Labels", "Level packages"); `CHECKS.md` "The checks", "Related tests" |
| **A script, tooling, test limits or docs** | `CHECKS.md` "The heavy-job lock and the vitest config", the check you touch in "The checks", "Related tests", "Gotchas" |
| **Reviewing a level** | `REALISM.md`, `CHECKS.md` for the check you run, `SCALES.md` for the frames |
| **Fixing a label** | `SPEC.md` "Labels", then `CHECKS.md` "The browser label checker" |
| **New to the project** | `ROADMAP.md`, `SPEC.md` "Principles", `DECISIONS.md` by entry |
| **Merging or deploying** | `WORKFLOW.md` "Merging into main" and "Deploying" |
| **Any step that adds parts, sources or ids** | also `src/knowledge/KNOWLEDGE.md` and `ADDING-A-LEVEL.md` sections 10 to 12; search `sources.json` with `grep` for the keys you need, never read it whole |
| **Every step, at the end** | the report: `ADDING-A-LEVEL.md` "Report format" |
| **A coordinator run** | `RUN.md`, the newest `handoffs/` file, `LOOSE-ENDS.md`, `tracker.json`; `realism-loop.md` when a body step is in it; `WORKFLOW.md` (merging, tracker) and `DECISIONS.md` by entry when needed |

To print one section: `awk '/^## .*Labels/{f=1;print;next} /^## /{f=0} f' SPEC.md` (any file, any heading). A level's paragraph in `SPEC.md` is one long line: `grep -n '^\*\*Level 3f' SPEC.md`, then read that line only. The brief rules (worktree, commits, heavy lock) are already in the worker's own instructions; `WORKFLOW.md` is for the coordinator and for unusual cases.

## The big picture

| File | Read it when |
|---|---|
| `ROADMAP.md` | You want the goal, the fixed principles and the owner's direction. What is in progress and next is on the progress page (link there). |
| `SPEC.md` | You need to know how the explorer is built: code layout, free camera, the place format, explore mode, labels and pins, level packages, every level's paragraph, the quality bar, the reuse rules. By section (above). |
| `docs/DECISIONS.md` | You wonder why something is the way it is (own geometry, true size, packages, pins, no 30 nm fibre, deploy rule, body-part order). |
| `docs/LOOSE-ENDS.md` | You want the known small faults and open ends. |

## Doing the work

| File | Read it when |
|---|---|
| `docs/RUN.md` | You are a coordinator starting or ending a run (start, lock, steps, merge, check, push, handoff). |
| `docs/CLOUD.md` | You are setting up or debugging the cloud environment or the scheduled task. |
| `docs/ADDING-A-LEVEL.md` | You are adding a level, from plan to merged: package layout, anchoring to the parent with a shared generator, tests, labels and pins, layers, sources, ontology ids, definition of done, report format. |
| `docs/CHECKS.md` | You need the exact command for a check (tests, lint, bake, knowledge, build, pins, browser label checker, screenshots, zoom frames) and the gotchas. |
| `docs/WORKFLOW.md` | You are creating a worktree, picking a port, committing, merging into `main` or deploying. |
| `scripts/check-explorer.mjs` (`npm run check:explorer`, in `frontend/`) | You want every automatic check in one command with a summary table. |

## Looking things up

| File | Read it when |
|---|---|
| `docs/CELL-INVENTORY.md` | You are working on the cell kit: every part "Inside a neuron" draws (counts, sizes, sources, generators, random streams, detail levels) and what a cell spec needs. |
| `docs/SCALES.md` | You need a place's scale, origin, cut plane, view direction or anchor, or the rule to convert parent coordinates to child coordinates. |
| `docs/PLACES.md` | You want the list of places in tree order. Generated by `npm run docs:places`; never edit it by hand. |
| `docs/REALISM.md` | You are building or reviewing how a level looks: what "very realistic" means at each scale, shared colours, stand-ins, what to compare against, the review checklist. |
| `src/knowledge/KNOWLEDGE.md` (under `frontend/`) | You are adding parts, steps, sources, models or standard ids: the format of the knowledge graph and its rules. |

## Plans (`plans/`)

One plan per piece of work. Read the ones that match your task; copy the shape of the most recent for a new level.

| Plan | What it covers |
|---|---|
| `PLAN-explorer-packages.md` | The level package format and the hippocampus pilot. |
| `PLAN-label-pins.md` | Label pins and the fast label check. |
| `PLAN-inside-neuron-shared-cell.md` | "Inside a neuron" becomes the same cell as "A whole neuron" (the consistency rule's first big use). |
| `PLAN-inside-neuron-realism.md` | Crowded cytoplasm, a neuron's rough ER and Golgi, a third look. |
| `PLAN-transport-level.md` | "Transport on a microtubule": the first new level built as a package from the start. |
| `PLAN-mitochondrion-level.md` | Realistic mitochondria and "Inside a mitochondrion": the model for rules, checks and report format. |
| `PLAN-nucleus-to-dna.md` | The chain nucleus, chromatin, nucleosome, DNA; the current standing rules. |

Old versions of shortened docs are in `docs/archive/`; nobody needs to read them to work.
