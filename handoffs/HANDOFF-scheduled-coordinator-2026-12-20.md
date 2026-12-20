# Handoff: scheduled coordinator, 20 December 2026 (h6, 6s30 part 1, 6s33; plan 6s34)

For the next coordinator session, scheduled or with the owner, of the Science Atlas Body Explorer (`#body`). Read this whole file before starting. Open loose ends are all in `frontend/src/lib/explorer/docs/LOOSE-ENDS.md` (new this run: the one list).

## Goal
Keep making `#body` look like a real **average** adult man (owner, 18 Dec: ANSUR II means, "The face could look more human"), at every level grounded in real data, the skin see-through, before the chest organs. Standing plan: `frontend/src/lib/explorer/plans/whole-body/realism-loop.md`. Realism is decided from the data by the coordinator, never asked (owner, 19 Dec).

## What this run did (lock taken 20 Dec 08:02 UTC, released about 08:45; three steps, run rule 3)
1. **h6, tidy the loose ends** (plan `plans/hosted/h6-tidy.md`), merge `bc89455`, live. The start hook makes `checks/logs` and unshallows a shallow clone; `shoot-body.mjs` resolves a relative out dir against the main checkout, retakes blank shots (exit 2 if one stays blank, `BLANK_KB` env), and `HIDEBRAIN=1` now also hides the engine's marker sprites (the brain's orange glow; checked by the coordinator on the solid `face` shot: gone). One bizygomatic test (the 1.0 cm one). New `docs/LOOSE-ENDS.md`; the handoff skill keeps it the single list. Flipped triangles on the skin counted: 17 of 39,126 (5 clearly), the largest on the forehead above the brows.
2. **6s30, the head's breadth, part 1 only** (plan `plans/whole-body/6s30-head-breadth.md`, "Findings" and "Coordinator's decision" at its end), merge `01eca9c`. The dome is 16.82 cm wide against the survey's 15.43; the brain and side coverings at their source means are 1.28 cm over (about 2.3 times their combined spread), so the brain must narrow. Decided from the data (coordinator): narrow the brain in its width only (`Cz` in `kit/brain.js`, both levels), least squares over the two sources with a spread: brain 12.8 cm (xiang about -2 SD), parietal bone at the side 0.56 cm (thulung about -1.3 SD), skin about 15.55. A uniform scale was rejected (brain too short and too small). Planned as **6s34** (`plans/whole-body/6s34-brain-width.md`), queued before 6s30 part 2.
3. **6s33, review against real figures from papers** (plan `plans/whole-body/6s33-reference-review.md`), merge `04e8d26`, live. `src/knowledge/references/body-photos.json` (20 figures, 8 Crossref-checked open-access papers), `scripts/fetch-references.mjs`, `scripts/compare-references.mjs` (`compare`, `views`, `grid regions`, `grid ba`), usage in `docs/CHECKS.md` section 8b. The realism review (realism-loop step 2) and the `explorer-step` worker's self-check before reporting now use them. Route from the cloud: PMC article pages answer with a captcha, so figure names come from `www.ebi.ac.uk` full-text XML (or `eutils.ncbi.nlm.nih.gov`) and the images from `pmc-oa-opendata.s3.amazonaws.com`; author manuscripts have no images there.
4. **Public repo**: the owner's laptop home paths removed from ten older plans (`0de7316`); git history still holds them (loose end).

## Where things are
- Repo root `/home/user/science-atlas`, branch `main` (integration and deploy). No worktrees. Branches `cd-h6`, `cd-6s30` (part 1 findings), `cd-6s33` kept on origin.
- Shots (git-ignored; gone when the machine is reclaimed) under `.claude/worktrees/checks/shots/`: `h6/` (before/after solid face), `6s33/main/` (124 views of `main`, `r-` see-through, `s-` solid; `ref/` 20 compares; `grid/` region grids), `6s33/ba/`. References under `.claude/worktrees/checks/refs/` (never committed).
- Full check log: `.claude/worktrees/checks/logs/check-20dec.log`.

## Current state
- Full `check:explorer` on `410a5c6` passed: bake 8 baked; vitest 59 files, 1017 tests; eslint 0; tracker; knowledge; build (BodyExplorer chunk gzip 575.23 kB). Dropped: `--browser` label checker (no place's runtime code, geometry or labels changed this run; scripts, tests, docs, sources only).
- Pushed `main` once at `3a9009a` (h6-tidy and p6-s33 live). Deploy: see the last line of this section.
- Body package unchanged (`body.c14e497c1a`, skin 39,126 triangles of 40,000).
- Tracker queue (top): `p6-s34`, `p6-s30` (part 2), `p6-s31`, `p6-s29`, `p6-real`. No open questions.
- Deploy of `3a9009a`: Action run 50602703456 green (build, deploy, live check of every place).

## Running right now
Nothing: no subagent, dev server or Chrome. The lock file is set to `free` in the last push.

## Rules
As in `CLAUDE.md` and `docs/CLOUD.md` ("The scheduled coordinator", run rules 1 to 5): one full check, one push, one deploy per run; at most three steps a run; one body step at a time (one skin mesh); review compares yourself, now with the reference compares and grids (`compare-references.mjs`); never ask the owner about realism.

## Next steps
1. Take the lock; check the last deploy run is green (`gh api 'repos/Currie32/science-atlas/actions/runs?per_page=3'`).
2. Run **6s34** (`plans/whole-body/6s34-brain-width.md`, port 5243, high effort): the brain narrowed to 12.8 cm at both levels, the side bone 0.56 cm. Review the brain, hippocampus and body shots yourself and the zoom from body to brain.
3. Then **6s30 part 2** (same plan as before, port 5241): fit the skin's head to 15.43 cm round the narrower brain, temples and face kept within their tests. Before/after grids with `compare-references.mjs grid ba`, and the face compares (`marcolin-2026`, `kesterke-2016`).
4. While a body step builds, **6s31** (the whole-skin scan, `plans/whole-body/6s31-skin-scan.md`; tooling, medium effort) can run beside it.
5. Candidate body steps from 6s33's first reference review (worker's judgement, partly checked by the coordinator on the `trovato-2022` front and back and `marcolin-2026` face compares): the face's dark mottled patches and pinched lips in the solid look (find first whether it is the solid look's lighting or the skin: loose end), the navel a small faceted pit (real ones are slits with lips, `graham-2022`, `fofung-2025`), the back weak (shoulder blades, spine groove, waist-to-hip step against `trovato-2022` fig 2C), the side view thin at the chest with a flat buttock. Turn these into realism-loop "Known faults" at the next whole-body review, judged against the references. The fingers (6s29) stay queued.

## Loose ends and open questions
Changed in `docs/LOOSE-ENDS.md` this run: added (by h6) the whole list; closed by the coordinator: the laptop home paths in ten plans (`0de7316`); added: paper-figure hosts from the cloud (captcha, refused hosts, no author-manuscript images), the solid look's colour and face mottling, the laptop paths still in git history. No questions for the owner.

## Measurements / reference numbers
- Head: dome 16.82 cm wide, 20.56 cm long (survey 15.43 and 19.95); built brain 17.20 cm long, 13.71 wide (11.24 units at 1.2196 cm a unit); hull 1374 + 178 cm3.
- Bizygomatic 14.72 cm (survey 14.26; test limit 1.0).
- Flipped skin triangles 17 (5 with cosine under -0.5), on `body.c14e497c1a`.
