# Checks

Every check for the Body Explorer, with the exact command and what passing looks like. Run them from `frontend/` in your own worktree (see [WORKFLOW.md](WORKFLOW.md)).

## Short commands (use these first)

They print only what needs reading, so a session's context is not spent on test names and passing lines (ctx-3, 24 December 2026: a passing run of the body's tests printed 46,733 characters with `vitest run` and prints 8,764 with `test:quiet`, nearly all of it the numbers the tests log on purpose). Use the long commands only to debug what these leave out. `npm run -s` drops npm's own header lines.

```bash
npm run -s heavy -- npm run -s test:quiet -- <files or folders>     # tests: failures, the lines the tests log, totals (a small run needs no heavy)
npm run -s heavy -- npm run -s test:quiet -- related <changed files>   # the same for vitest related; -t "name" picks some tests
npm run -s lint:quiet -- [files]                                    # eslint (default: src/lib src/knowledge scripts)
npm run -s bake:levels                                              # one line (-- --verbose: a line per level)
npx -y node@22 scripts/compare-references.mjs grid ba <beforeDir> <afterDir> --regions=chest --small --changed   # first look at a before/after (8b)
```

| Command | All well | Something wrong |
|---|---|---|
| `test:quiet` | the logged lines, then `test files 3 passed (3); tests 145 passed (145); 226.0 s` and the path of the whole output (`<checks>/logs/test-quiet-<worktree>.log`, every test name) | `FAIL  file > suite > test`, the message, the place with its code, the diff (cut after 80 lines, the rest is in the whole output); exit code of vitest |
| `lint:quiet` | `eslint: 0 problems in N files` | one line per problem, `file:line:column  error  rule  message` |
| `bake:levels` | `levels: N baked, M up to date (x s): <folders baked>` | the lines for each level, then the error |
| `shoot-*.mjs` | one line: the number of shots or frames, the folder, the detail budget | the blank or still-moving views named (`shoot-body.mjs` with `VERBOSE=1`: a line per view) |

**One command runs the automatic ones:**

```bash
npm run check:explorer                                              # bake, vitest, eslint, tracker, knowledge, build, limits (11b)
npm run check:explorer -- --browser http://127.0.0.1:5207 --only=dna,nucleus   # and the phone layout (7) and browser label checker for those places
```

`scripts/check-explorer.mjs` prints a summary table (step, pass or FAIL, seconds, key numbers) and exits non-zero if any step fails. It never deploys or commits, and changes no tracked file except reverting the timestamp-only diff described below. If a vitest file fails, it reruns the failed files once, alone, and says so in the table.

The screenshots (steps and zoom frames) are not part of that command: you look at them yourself.

Read [Gotchas](#gotchas) before you run anything headless.

## The heavy-job lock and the vitest config

Bake, build, a full vitest run and every headless Chrome run are heavy. Three at once (8 December 2026) pushed the load to 100 to 200, broke Chrome and timed tests out, so they now run one at a time through `.claude/worktrees/checks/heavy.lock` (macOS `/usr/bin/lockf`; `scripts/heavy.mjs`).

- `npm run heavy -- <command> [args]` runs the command under the lock. If the lock is taken it prints one `heavy: waiting ...` line and waits.
- `check:explorer` and the eight Chrome scripts take the lock themselves (`await holdHeavyLock()` at the top re-runs the script under the lock). The wrapped job gets `HEAVY_LOCK_HELD=1`, so anything it starts (`build` runs `prebuild`, which bakes) runs at once instead of waiting for itself.
- With no `checks` folder (another machine, CI) everything runs with no lock. `npm run dev` and `npm test` never take it.
- Check it: while a check runs, `lockf -t 0 .claude/worktrees/checks/heavy.lock true` must fail.
- Wait for a job with one background command that exits when it ends, never repeated `sleep`s.
- `frontend/vitest.config.js` merges `vite.config.js` and sets `pool: 'threads'`, `maxWorkers: 4` (defaults were forks, one worker per core less one). `scripts/tree-mem.mjs <command>` reports wall time and the peak summed memory of the whole process tree (`/usr/bin/time -l` shows only the largest single process).

Measurements of `npx vitest run src/lib/explorer scripts` on a quiet machine:

| Config | Wall time | Peak memory (whole process tree) | Result |
|---|---|---|---|
| Before: no config (forks, one worker per core less one) | 89 s | 2,924 MB (10 processes) | 39 files, 608 tests passed; 1 unhandled `Timeout calling "onTaskUpdate"` error, exit 1 |
| After: `pool: 'threads'`, `maxWorkers: 2` (kept until 31 Dec 2026) | 107 s | 1,349 MB (3 processes) | 608 passed, exit 0 |
| After, plus `isolate: false` (3 runs) | 74 to 79 s | 1,833 to 2,077 MB | 608 passed all three times |

Measured 8 December 2026 (step w1), at a load of about 4 to 6, peak memory sampled once a second by `scripts/tree-mem.mjs`. The kept config halves the peak memory and ends the `onTaskUpdate` timeouts, for 20% more time. `isolate: false` is faster but uses about 40% more memory than the kept config, and it shares module state between test files, so it is not used. Memory was the goal then: several agents shared the owner's computer.

On the hosted machine (4 cores, 15 GB) `maxWorkers: 4` is used since 31 December 2026: the 669 tests related to `kit/heart/mitral.js` took 110 s against 176 s with two, and the full suite (96 files, 1,476 tests) passed in 271 s at a peak of 4,939 MB. On a computer with less memory to spare, pass `--maxWorkers=2`.

## The checks

| # | Check | Command | Passing looks like |
|---|---|---|---|
| 1 | Bake the level packages | `npm run -s bake:levels` | `levels: N baked, M up to date (x s)` (and the folders baked). **Run it twice**: the second run says `levels: 0 baked, <all> up to date`. At this commit that is `0 baked, 6 up to date` (6 packages: dna, hippocampus, mitochondrion, nucleosome, nucleus, transport). |
| 2 | Unit tests | `npm run -s heavy -- npm run -s test:quiet` (bake first: it does not). The long form: `npm test` (bakes through `pretest`) or `npx vitest run` | `test files N passed (N); tests N passed (N)`, no `FAIL` line. At commit 0062ef7: 41 files, 541 tests. |
| 3 | Lint | `npm run -s lint:quiet` (the long form: `npx eslint src/lib src/knowledge scripts`) | `eslint: 0 problems in N files`, exit 0. (`.jsx` files are linted with the React compiler rules.) |
| 3b | Roadmap tracker | `node scripts/tracker-sync.mjs --check` (part of `check:explorer`; skip with `--skip=tracker`) | `tracker: checks passed`. Fails when a merge touched `src/lib/explorer/` after the last change to `tracker.json`, a now/queue item links a missing plan, or a plan has no `docs` entry (see WORKFLOW.md, Tracker). |
| 4 | Knowledge graph | `npm run knowledge` | Exit 0. Then `git status` shows no generated file changed except the timestamp in `src/knowledge/models/hodgkin-huxley.results.json`, which you revert (see Gotchas). `parts-index.json` and `public/data/*` change only when you changed a part or step file. |
| 5 | Production build | `npm run build` | Exit 0 (`prebuild` runs `export-graph` and `bake:levels`). Report the `BodyExplorer-*.js` gzip size (about 529 kB at 0062ef7). No generator may be in a browser chunk: `grep -l <a name only the generator uses> dist/assets/*.js` finds nothing (SPEC.md, "How to migrate a level", step 8). |
| 6 | Label pins | `npm run labels:pins <placeId...>` (no `--force`) | Last line `every label has a pin`. No line says `FAILED`. Existing pins print as `kept`; report any pin that moved (`git diff src/lib/explorer/pins/`). |
| 7 | Browser label checker | see below | One line per size and place: `1440x900 <place>: N views, 0 problem(s)`, the same for `1100x820`, then `No overlay problems.`, exit 0. |
| 8 | Step screenshots | see below | You looked at every PNG, in every layer and look, and fixed what reads badly. |
| 9 | Zoom frames | see below | The parent's close-up and the child's arrival show the same object; no pop at the switch. |
| 10 | Detail audit | `npx vite-node scripts/explorer-detail-audit.mjs [--only=id,id] [--view=1440x900] [--json]` | Read-only. It runs the detail pass first (`engine/detail.js` `view`, as `engine.js` drawScene does, until the choice settles) and reports **drawn** (after the pass: one form per instance, live instances only; the figure to quote and to compare with the budgets and with `__explorer.info()`) **submitted** (after the pass, but counting instances hidden by scale 0 too: what three.js's `renderer.info`, so `__explorer.info()`, reports; compare it with the browser) and **built** (before the pass, the old figure that counts every form). Options `--detail=low|full`, `--pr=1`. Two tables: per place the triangles drawn at the default pose by level of detail, instances, draw calls, and the nearest simplified thing (distance and apparent pixels); and the free camera's reach against the built extent. About 10 s, no browser. Compare with the budgets in `plans/PLAN-complete-detail.md` section 6 (3 M triangles laptop, 400 k software) and with the reach rule (ADDING-A-LEVEL.md, "Complete-detail rules"). |

The complete-detail pieces have their own unit tests, part of check 2: `kit/lod.test.js` (pixel rule, hysteresis, dither), `engine/detail.test.js` (per-instance levels, budget, owner; two `todo`s for the bounds contract that Task 3 turns on), `tiles.test.js` (tiles round the camera, bounds over completed tiles) and `levels/instances.test.js` (worker messages, tile store, eviction, bounds following readiness). In the browser `window.__explorer.detail()` shows the registered groups, triangles, `overBudget` and tile counts.

Do 1 to 6 before each commit that touches code or data; 7 to 9 before you report a level or place as done. Run 7 for **every place you touched**, and for the parent that gained a link.

The fast label check is part of `npm test` (`labels.test.js`, about 15 s for all places, no browser). It fails with one line per problem, for example `synapse/mg-out label 0 "Mg²⁺ plug pushed out": hidden behind nmda at t=7.10 (1100x820)`. Labels not yet pinned are listed in `UNPINNED` in that file.

## 7. The browser label checker

Start your own dev server first (own port, background; see [WORKFLOW.md](WORKFLOW.md)):

```bash
npx vite --port 5207 --strictPort --host 127.0.0.1
```

Then, one place at a time:

```bash
export TMPDIR=.claude/worktrees/checks/chrome-tmp      # path from the repo root; use the absolute path of that folder
gtimeout 2400 npx -y node@22 scripts/check-explorer-labels.mjs http://127.0.0.1:5207 --only=<place> --sizes=1440x900,1100x820
```

- The checker runs the free camera (the default), so it also covers the page's navigation buttons (`.bx-navbtns`) as page controls and the free-mode label rules (a place's own labels wait for 300 ms of stillness).

- Places open in explore mode; the script starts the place's tour (`startTour(0, { play: false })`) and then walks the steps. Its results are the same as the old guided mode's.
- It walks every step (and layer) of the place in headless Chrome and checks what depends on fonts and the page: text boxes that overlap each other or the page's controls, boxes outside the view, labels whose target is not drawn, boxes that move while a step plays.
- **Known problems.** `scripts/label-known.json` lists understood, unfixed problems (`place`, `size`, `layer`, `step`, `kind`, label `text`, optional `by` and `t`, a one-line `reason` and the `date`). The checker prints them under "known", separately; the exit code and the "N problem(s)" count cover only new ones. A known entry that no longer occurs (its place and size were checked) is printed as "fixed: remove it"; remove it in your commit (an entry with `"intermittent": true` is never reported as fixed). Confirm a new entry on integ before adding it. Kinds: `target-hidden`, `hidden`, `outside`, `overlap`, `covered`, `drift`, `error`.
- Sizes: during a step, check your own places at one size, `--sizes=1100x820`. At merge, both sizes run.
- It exits 1 if it finds a new problem and saves screenshots of the failures in `frontend/label-check/` (git-ignored).
- `--measure-sizes` checks nothing: it measures the engine's real view size and writes `labelSizes.json`, which the pin tool and the fast check use. Only run it if the page layout changed.
- **A phone's size** (step mob-7; also the `phone` step of `check:explorer --browser`, for the places of `--only`): the label checker runs wide windows only. After a change to the page's layout, the bounds, the default pose or the overlay, run `gtimeout 1500 npx -y node@22 scripts/check-phone.mjs http://127.0.0.1:5207` (every level at 412x915 and 360x740, touch, about 7 minutes; `--only=`, `--sizes=`, `--shots=<dir>`, `--boxes=<file>` to compare two builds' box places). It fails on two page boxes or labels lying on each other, a child button or "Up to ..." that is missing, covered or off the view, and a camera that does not rest at the default pose.

## 7b. Related tests

While building, run only the step's own test files (`npm run -s test:quiet -- <files>`). **Shared code** (owner, 31 Dec 2026) is `engine/`, a file directly in the explorer folder or in `levels/`, or a `kit/` file that two or more levels use (`lod.js`, `materials.js`; `grep -rl "<file>" levels places` shows who does): a step that changes it also runs the wider set below once midway, as soon as the shared change works and before building on it, because that is where a change breaks other levels. Once, on the finished code before the report, run `npm run -s heavy -- npm run -s test:quiet -- related <the files you changed>` (`npx vitest related --run` is the long form, with every test name). Why: the level registry pulls most level tests into the wider set, so one mitral valve file picks 37 files, 669 tests (31 Dec 2026: 176 s, against 82 s for the valve's own); `npm run check:explorer` once per run, after the run's last merge, is the full run (owner, 20 Dec 2026). Measured on 9 December 2026 (w8), in a worktree with the full explorer suite:

| Changed file | Tests picked |
|---|---|
| `kit/lod.js` (a kit file everything uses) | 27 files, 456 tests: `lod`, `instancedLod`, every level test, all place tests, the neuronCell snapshot, bake, loader, tour, labels |
| `levels/nucleus/runtime.js` (a level runtime) | 18 files, 398 tests: the registry-level tests (`places`, `placesTree`, `bake`, `loader`, `nucleus`, every other level test) |
| `places/synapse.js` (a place file) | 21 files, 418 tests, including `synapse.lod` and `ampa.lod` |
| `levels/nucleosome/tileGen.js` | 2 files, 45 tests: `nucleosome`, `instances` |
| `kit/hippoSection.js` | 18 files, 398 tests |

It follows static imports and `import.meta.glob`, so the level registry (`levels/index.js`, `bake.js`) pulls in the registry-level tests: it did not miss one of them in these cases, and no fallback is needed for a level, kit or place file. It can miss what is reached only at run time (a `fetch` of a baked package, a path built from a string, a script run as a child process). For such a change, add the test by hand: `npm run -s test:quiet -- <that test file>`. A change to `scripts/*.mjs` is covered by `scripts/*.test.js`: run that file by name. One case is easy to miss: a step that adds a view to `shoot-body.mjs` also groups it in `src/knowledge/references/body-photos.json` `viewRegions` and runs `npm run -s test:quiet -- scripts/references-lib.test.js` (that test reads the script as text, so `vitest related` does not pick it).

## 8. Step screenshots

```bash
LAYERS=healthy,alzheimers,side gtimeout 1500 npx -y node@22 scripts/shoot-steps.mjs shoot http://127.0.0.1:5207 <place> <outDir> [1440x900]
```

- Output: `<place>-<W>x<H>[-<layer>]-step<N>[-<look>].png`, one per step, per layer, per look. Leave `LAYERS` out for a place without layers.
- Put `outDir` under `.claude/worktrees/checks/shots/<name>/`.
- Look at every PNG yourself (the Read tool opens images). Hide the caption in your head: does the picture explain the step? Use the checklist in [REALISM.md](REALISM.md).
- Steps are shot as a tour (the script calls `startTour`). `EXPLORE=3,9` shoots the place in explore mode instead (no dock, motion running), with the ambient clock paused at each of those seconds: `<place>-<W>x<H>-explore<N>.png`.
- `CLOSE="x,y,z,dist;..."` also shoots close-ups at points in the place's own units.
- `NAV=orbit` in the environment loads the page with `?nav=orbit` (the old OrbitControls and fixed-anchor triggers instead of the free camera, which is the default). Use it to show that the old behaviour is unchanged: shoot a baseline from a server running the older code, shoot the same places with `NAV=orbit` against the new code, and diff.
- **On the cloud there is no baseline store: use route (a), the before/after step shots and `shoot-steps.mjs diff` (see "Hosted" below).** Where a store exists, **a step takes its "after" set plus ONE control shot, and compares with the pinned baseline** (`scripts/baseline.mjs`). It does not shoot a "before" set: the baseline holds the step shots of the deployed version, outside the repo, in `.claude/worktrees/checks/shots/baseline/<place>/<size>/` with a `baseline.json` (commit, package hash, date, size, shoot-script version). The default size is 1100x820; use 1440x900 only when the step plan asks.

  ```bash
  npx -y node@22 scripts/shoot-steps.mjs shoot http://127.0.0.1:<port> <place> <outDir>/after 1100x820      # the "after" set (add STILL=1, as the baseline does)
  npx -y node@22 scripts/baseline.mjs control http://127.0.0.1:5231 <place>     # ONE control shot: the place's first step on the main checkout's server against the baseline
  npx -y node@22 scripts/baseline.mjs compare <outDir>/after <place> [--limit=1.5]   # step, percent of pixels that differ, pass or fail
  npx -y node@22 scripts/baseline.mjs status                                     # which places are stale and why
  ```

  - `control` catches drift between the baseline and today's renderer (a Chrome update, the machine's load). If it differs by more than 0.3 points, the baseline is stale: refresh it with `node scripts/baseline.mjs update http://127.0.0.1:5231 --only=<place>` (from the main checkout) and say so in the report.
  - `compare` refuses a baseline that is stale for the place (its package hash changed, or a file the place imports changed, as of the commit where the branch left `main`), and says why. "Imports" comes from a static import graph of `src/` (`scripts/import-graph.mjs`): a place's own file (or a packaged level's folder, without `bake.js`), everything they import, plus the shared engine set (`engine.js` and what it imports, `places/index.js`, `levels/loader.js`, `kit/materials.js` ...), which stales every place. A change to `kit/instancedLod.js` stales only the places that reach it (synapse, actionPotential, ampa, membrane, mitochondrion). The page, the panels (`components/explorer/`) and `index.css` stale nothing; `package.json`, `vite.config.js`, `index.html` and `scripts/shoot-steps.mjs` stale everything. A file the graph no longer knows (deleted or renamed) stales everything. A step that changes its own place on purpose is judged against the baseline of the code it started from.
  - Shots for the baseline and the control are taken with `?still` (`STILL=1`, which `baseline.mjs` sets itself), which stands the ambient clock still. Measured on 10 December 2026 (same code, two shoots): dna step 1 differs 0.06%, nucleosome steps 0.09 to 0.17%, hippocampus steps 0.05 to 0.28% (the circuit step's beads run on the real clock, so hippocampus sits closest to the 0.3 limit). Before the flag, the nucleosome control differed by up to 21%. If a place still moves, judge it against its own control plus 0.3 points, not a fixed limit, and say which place.
  - Shots show the **3D view only**: the page's labels, panels, dock and buttons are hidden (`visibility`, so the layout does not move) and the picture is clipped to the stage, so a UI change cannot move pixels (the label checker covers the UI). `OVERLAYS=1` keeps them. Each shot is taken when the engine reports no flight, fade or transition and two low-quality frames 200 ms apart are identical (cap `SETTLE_MAX` seconds, default 8; `baseline.mjs update` reports the shots that hit the cap, which are places with an endless animation). With `STILL=1` each step's camera and fades jump to the step (`__explorer.goToStep(i, { instant: true })`), with no flight.
  - `baseline.mjs update` and `control` take the heavy-job lock once and shoot every place in one Chrome and one tab (`shootPlace` in `shoot-steps.mjs`), loading each place fresh by URL. Software rendering only.
  - **Hosted: there is no baseline store on the cloud, and route (a) below is the route there** (h6, 20 Dec 2026: every hosted run since 17 Dec used it; the `control` and `compare` commands above are for a machine that has a store, and refuse to run without one). The store lives in the git-ignored checks folder, which a new cloud machine does not have (a reclaimed one loses it), and nothing is committed. A step that needs "before" shots gets them in its own session: (a) for one or two places, shoot the "before" set from the integration checkout's server (5231, `main`, before the step's merge) with the same `shoot-steps.mjs shoot` command and `STILL=1`, then the "after" set from the step's server, and compare the two folders with `shoot-steps.mjs diff <before> <after>`; or (b) when several steps in one session need it, the coordinator runs `baseline.mjs update http://127.0.0.1:5231` once from the integration checkout (about 14 minutes for every place; `--only=<place>` for fewer), and the steps then use `control` and `compare` as above. The store is lost when the machine is reclaimed: rebuild it, do not assume it. Say in the report which route was used.
  - Locally, after each deploy the coordinator runs `update` ([WORKFLOW.md](WORKFLOW.md), Deploying). Only stale places are reshot.
- Compare two arbitrary sets (a refactor that must not change the picture, two branches):

  ```bash
  npx -y node@22 scripts/shoot-steps.mjs diff <dirA> <dirB> [diffOutDir]
  ```

  It prints, per picture, the share of pixels that differ (a pixel counts when a colour channel differs by more than 24 of 255). A shared-generator change should differ by well under 1 percent (the nucleus extraction stayed under 0.15 percent).

## 8b. Reference photos and review grids (step 6s33)

The whole-body reviews compare our shots with figures from open-access papers: healthy adults in standard views, and 3D renders of the average face. The repo keeps only the list, `src/knowledge/references/body-photos.json` (each entry: its source in `sources.json`, PMC id, figure, panel, region, view, who, licence, what to look for and what to ignore, the matching `shoot-body.mjs` view). The pictures are fetched at review time into the git-ignored `.claude/worktrees/checks/refs/` and are **for looking only**: never committed, hosted, traced, measured for geometry or used as a mesh. Size and fullness come from the numbers in `figures/body.json`, not from one person in one photo.

```bash
npx -y node@22 scripts/fetch-references.mjs [id,id]     # fetches every entry into checks/refs/<id>.<ext>; a second run says "cached"; a failure says why
npx -y node@22 scripts/compare-references.mjs views      # prints the two shoot-body.mjs commands (see-through prefix r, solid prefix s) for the views the list needs
npx -y node@22 scripts/compare-references.mjs compare <shotDir> [--prefix=r] [--solid=s] [--out=<dir>] [--ids=a,b]
npx -y node@22 scripts/compare-references.mjs grid regions <shotDir> [--prefix=r] [--regions=belly,head-and-face] [--out=<dir>]
npx -y node@22 scripts/compare-references.mjs grid ba <beforeDir> <afterDir> --regions=belly,head-and-face --small --changed   # first look
npx -y node@22 scripts/compare-references.mjs grid ba <beforeDir> <afterDir> --regions=belly,head-and-face [--prefix=r] [--solid=s] [--views=a,b] [--out=<dir>]   # full size
```

- **Route** (the cloud's PMC article pages answer with a captcha): the figure's file name comes from the article's full-text XML (`www.ebi.ac.uk` Europe PMC, else `eutils.ncbi.nlm.nih.gov`), the image from the PMC Open Access dataset on AWS (`pmc-oa-opendata.s3.amazonaws.com`). Author manuscripts have no images there, so they cannot be used from the cloud (the first seed, PMC4293313, is one). Hosts: `docs/CLOUD.md`.
- `compare` writes one picture per entry, `<shotDir>/ref/<region>-<id>.png`: our shot (see-through, then solid) and the reference cut to the same region and scaled to the same height, the citation under the reference (`<source> fig <n> (<panel>), <licence>`), then who it shows and what to look for. It needs the entry's `shootView` shot in `<shotDir>` (`<prefix>-<view>.png`); a missing one is skipped and said. The entry's `ourFrame` (centre x, top y, height, as fractions of our shot) or `ourCrop` picks the part of our shot that matches the photo's frame; `crop` picks the panel of the figure; `flip` mirrors a right hand to our left one.
- `grid regions` makes one image per region (`<shotDir>/grid/<region>.png`; 4 columns of 440 px cells, the view named under each; more than 12 views go to `<region>-2.png`), using the `viewRegions` of the list (the shoot views grouped by the review's regions). `grid ba` makes, per region, each view as before | after, the see-through row above the solid row (cells 380 px wide, 2 views a row; `--small` 240), from two shot folders with the same view names: `<afterDir>/grid/ba-<region>.png`. Both take the heavy-job lock and use the headless Chrome the shoot scripts use (a canvas), no package. A region in `--regions=` is a name of the list (`"head and face"`, quoted) or its slug (`head-and-face`), any case; a name that matches none stops the run and lists the valid ones.
- **First look: `--small --changed`** (ctx-3, 24 December 2026). Open the full grid, or the shot itself, only where something looks off.
  - `--small` (both grids) makes the cells 240 px wide instead of 380 (`ba`) or 440 (`regions`): a full page of six views before and after is 1030 x 1234 px instead of 1590 x 1858. An image costs ceil(width/28) x ceil(height/28) visual tokens and is only scaled down above the model's limit (4,784 tokens or a 2,576 px side for Claude 4.7 and later; 1,568 and 1,568 for older ones; Anthropic's [vision docs](https://platform.claude.com/docs/en/build-with-claude/vision), "Resolution and token cost"): so about 1,665 tokens instead of 3,819. Below the limit the cost follows the area, with no side at which it stops rising. On 24 December's chest and hand pair the chest's front fold and nipples and the hand's knuckles and thumbnail still showed at 240 px; at 180 px the knuckles and the fold began to be lost.
  - `--changed` (`ba`) keeps a view when more than 0.02 % of its pixels (`--limit=`) differ by more than 12 of 255 in either look, and names the others with their share. The same code shot twice with the same view list gives 0.000 % (the see-through face differs by up to 11 of 255, so 12). Shoot both sets with the same `VIEWS=`: a view's detail tier can depend on the views shot before it (`handtips` differed by 0.5 % between two lists).
- Shots for a before/after: shoot the "before" views from `main`'s server and the "after" views from the step's server, the same `VIEWS=` and prefixes, into two folders.
- To add a reference: find the figure in an open-access paper (`FIG:` search in Europe PMC, `OPEN_ACCESS:y`), look at it, check the DOI on Crossref and add the paper to `sources.json`, then the entry. Keep it only if it shows a healthy adult (no disease, deformity, surgery result or child) in a known view.

## 8c. The skin scan (step 6s31)

One scan of the **whole** skin, run on every body step, so a seam, ledge, crease, facet or speck anywhere shows at once and does not wait for a review. It does not change the skin and takes about 35 s (the skin is built, 20 s, then scored, 13 s).

```bash
npm run heavy -- node scripts/scan-skin.mjs --name=<step>            # scores the skin of this checkout; writes <checks>/scan/<step>/scan.json, scan.md, heat.json
npm run heavy -- node scripts/scan-skin.mjs --write-baseline          # the one command that writes levels/body/skin-scan.baseline.json again (after a step that changes the skin)
npm run heavy -- node scripts/scan-skin.mjs --root=<other checkout>/frontend --name=<label>   # scans another checkout's skin (a throwaway worktree of an old commit)
HEAT=<checks>/scan/<step>/scan.json SOLID=1 HIDEBRAIN=1 VIEWS=front,back,side,side3q,back3q,face,handback,foottop npx -y node@22 scripts/shoot-body.mjs http://127.0.0.1:<port> <outDir> heat   # the heat shots
```

- **Five measures**, each per vertex or per triangle, each with a region (head, neck, shoulder, chest, belly, back, upperArm, elbow, forearm, hand, fingers, hips, thigh, knee, calf, ankle, foot, toes; left `_L` is +z, right `_R`; defined from the body's frame in `makeRegions`): `facet` (degrees: the corners' normals blended across a triangle against the field's own normal, at the middle and the three edge middles, the 6s24 measure), `crease` (degrees per cm: the field's normal sampled every 0.1 cm along each mesh edge, the worst turn), `edge` (degrees: the angle between the two triangles on an edge; edges of triangles under 2 mm2 are left out), `flipped` (mm2: a triangle whose own normal points against the field's, its area times how far), `layer` (cm: 0.6 minus the depth, going inward along the normal, at which the field is outside again: two surfaces close together). Each has a low and a high limit (`LIMITS` in the script).
- **Output** (`scan.md`): per region the count over each limit (vertices; triangles for facet and flipped), the worst value, the region's triangles (for step 6s32, the skin's budget), then the worst five spots of each region. A *spot* is the places over a low limit inside one 2 cm cell; it has the position, the worst value, how many places, and the nearest view of `shoot-body.mjs` (the left side, +z; the body is the same on the right). `scan.json` has every spot.
- **The allow-list** (`levels/body/skin-scan.allow.json`): the real sharp places (the lip line, nostrils, eye openings, ears, nails and clefts of the fingers and toes, the gluteal cleft, the gap between the thighs, the navel), a box or ellipsoid in body cm (on |z|), a name and why. Short on purpose: a seam, ledge or facet is never a feature. The heat shots paint these blue.
- **The test** (`levels/body/skin.test.js`, "6s31", about 13 s on the mesh the file already builds) compares the scan with `levels/body/skin-scan.baseline.json` (the scan of `main`: per region the count over each low limit, and the known high spots). It fails on (1) a new high spot outside the allow-list, not within 2.5 cm of a known one, for `crease`, `facet` (four triangles or more) and `layer`, and (2) a region whose count over a low limit grows by more than its margin (`RULES` in the script). The message names the region, the spot's position and the nearest view. `edge` and `flipped` are counted by region only: with the grid moved by 0.005 cm (two bakes of nearly the same skin) the simplifier's slivers (an edge of over 95 degrees, an inverted triangle of up to 100 mm2) appear at other places each time, so one cannot fail the test. They are in the report: they are real (a dark speck at close range), for 6s32 to remove.
- **A body step** runs the scan on its finished code, looks at `scan.md` and the heat shots of its regions, fixes every new hot spot (or says why it is a real feature and allows it), and writes the baseline again in its own commit where a region got better; one that makes a region worse says why in its plan. The report carries the scan's before and after counts for the step's regions. After a merge that changes the skin (6s34's narrower head, for one) the coordinator writes the baseline again with the second command above.
- **HEAT** in `shoot-body.mjs` paints the skin by the scan (implies `SOLID=1`): grey where nothing is wrong, yellow from the low limit to red at the high limit, blue inside the allow-list. The baked package must have the scan's vertices (the count and a spread of positions are checked; the run stops with a message if not): shoot from a server whose `body` package was baked from the commit that was scanned.
- Measured on `main` and on the skin before and after five fixes (the table and the limits' reasons are in `plans/whole-body/6s31-skin-scan.md`).

## 8d. The skin's budget (step 6s32)

One mesh, one budget. Every body step that adds skin detail spends from it, so a step reads this first and says in its report what it spent.

- **The limits.** The skin has at most **43,000 triangles** (6s57; 41,036 since 6s59) (`levels/body/body.test.js`, the skin test) and the whole body package at most **400 KB** (its own bake check). On 21 Dec 2026 the skin is **32,684 triangles** and the package **317 KB** (was 38,940 and 355 KB), so the room was **7,300 triangles**. After 6s29 (the fingers, their own tier) the skin is **35,336 triangles** and the package **331 KB**, so the room was about 4,660 triangles. **On 28 Dec 2026 (review 9): 38,796 triangles and 350 KB, so about 1,200 triangles are left**; the cap binds first (the skin is about 5.8 KB per 1,000 triangles, the room in KB is about 14,000 triangles). The cap stays at 40,000 on purpose: the freed room is for the next steps (fingers 6s29 and the steps after it), and a lower cap would only make them ask for it back. Lower it when a step gives triangles back for good.
- **What a cm2 of skin costs** (triangles per cm2, the final mesh, 21 Dec 2026; `skin.js` tiers and `ERROR`):

  | where | triangles per cm2 | area |
  |---|---|---|
  | the rest of the body (`ERROR` 0.12 with the field's normals at weight `REST_NORMALS` 0.7) | 0.4 on a flat thigh, 0.6 to 0.9 on the trunk and calf, 0.9 to 1.7 where the skin turns (knee, elbow, neck, foot) | 18,600 cm2 |
  | the fingers (in the rest until 6s29; since 6s29 their own `LIMB_TIERS` box, error 0.05, normals 0.7: about 2,650 triangles more for both hands, so roughly 11 per cm2) | 6.5 before 6s29 | 313 cm2 |
  | the back of the hand tier (`LIMB_TIERS`, error 0.043, normals 0.7) | 8.3 | 311 cm2 |
  | the toes tier (front of the foot, error 0.043, normals 0.8) | 11.7 | 449 cm2 |
  | face: cheeks, jaw, forehead (`FACE_TIERS` 3, error 0.03) | 4.5 | 336 cm2 |
  | face: features (tier 2, error 0.02) | 12.1 | 151 cm2 |
  | face: lips and chin (tier 1, error 0.02, normals 0.6) | 24.8 | 117 cm2 |

  A new detail of A cm2 at a tier costs about A times its row (a 2 cm2 nail bed at the toes' tier: 23 triangles; a 10 cm2 patch moved from the rest to the hand-back tier: 70 more).
- **What the simplifier does** (`levels/body/skin.js`). Every part is simplified with the field's vertex normals as well as positions (the weight is in cm per unit vector: a turn of the normal costs its weight times the turn in radians), so a flat part takes large triangles whose corner normals differ by at most error / weight (the rest: 0.12 / 0.7 = 0.17 rad, 10 degrees) and a part where the skin turns keeps small ones. Measured on 21 Dec 2026 against the old position-only simplifying at 0.043 (plan `plans/whole-body/6s32-skin-budget.md`): 6,256 triangles fewer, a third fewer facets over 14 degrees in every region, and 5 instead of 73 edge slivers. The limits of the setting: at error 0.15 the hips and a calf get two facets more than on `main`, at 0.2 (weight 1) a high spot; with the weight at 0.5 the calves and the left shoulder get more facets. Before a step raises `ERROR` or lowers `REST_NORMALS`, scan it (8c) in two bakes with the grid moved by 0.005 cm (`SHIFT[0]`), as that plan did.
- **Frame time.** Headless Chrome on software rendering (no phone in the cloud): `__explorer.info()` for the default view of the body gave `busyMs` 92.6 and 131,020 triangles drawn on `main`, 84.6 and 118,508 on 6s32 (the skin is drawn twice, a depth pre-pass and the colour pass, so 6,256 triangles fewer is 12,512 fewer drawn). A frame callback sample over 5 s sat at 66.7 ms on both (the software renderer's pace), so it cannot tell them apart. A desktop software figure, not a phone's.

## 9. Zoom frames

Mid-flight frames are hard to get (see Gotchas), so the usual test is: the parent's close-up on the anchor next to the child's arrival.

```bash
# continuous frames through the zoom, on a stepped page clock (a frame every 150 ms of page time; toPlace ".." zooms out by Up; run with TMPDIR=.claude/worktrees/checks/chrome-tmp), then a few seconds after arrival
gtimeout 1500 npx -y node@22 scripts/shoot-zoom.mjs <baseUrl> <fromPlace> <stepIndex> <toPlace> <outDir> [WxH] [afterMs] [everyMs] [look]

# the same in real time, first close up on the anchor in the parent (the parent is hard-coded to neuronCell)
STEP=3 TO=mitochondrion ANCHOR=mitochondrion/anchor.js:MITO_ANCHOR DIR=24.3,10.2,228.5 WIDE=1.2 \
  gtimeout 1500 npx -y node@22 scripts/shoot-anchor-zoom.mjs <baseUrl> <outDir> [WxH] [parentDist] [look]
```

- `STEP` is the zero-based step of the parent that holds the link, `TO` the child, `ANCHOR` is `<module under levels/>:<export>`, `DIR` the child's default camera position, `WIDE` the factor for the last picture. The defaults are the transport level's.
- Look at the frames: same size, place, shape and colours before and after the switch? Is the cut shown happening, not appearing?

## 10. Live load check

Opens every place of the registry (ids read from the code by `scripts/places-ids.mjs`) on a fresh page in headless Chrome and waits up to 60 s for `window.__explorer` to report that place and stop transitioning. It records page errors, console errors and requests that fail or answer 400 or more, prints one line per place (`PASS brain 7.3 s`) and exits 1 if any place fails. Run it against a dev server (the 16 places took about 2.5 minutes on 10 December 2026) and, after a deploy, against the live site. It takes the heavy-job lock itself.

```bash
gtimeout 1500 npx -y node@22 scripts/check-places-load.mjs <baseUrl> [--only=a,b]
```

## 11. Load time (step perf-1)

`npx -y node@22 scripts/perf-load.mjs <baseUrl> [--profile=phone|laptop] [--place=body|none] [--cpu] [--no-draw]`: time to the first picture, to the still picture of the body (section 12) and to a level that can be turned, bytes and long blocks, the middle of 3 fresh Chromes; takes the lock itself.
`<baseUrl>` is the live site or a local build: `npx vite build --sourcemap` (needed for the names `--cpu` prints), then `npx vite preview --port <port> --strictPort --host 127.0.0.1`. The full data is in `<checks>/perf-load/`.
The machine's speed changes (the same block took 9.5 to 16 s in one day): compare runs made together. The table and targets are in [plans/performance/first-load.md](../plans/performance/first-load.md).

`npx -y node@22 scripts/perf-levels.mjs <baseUrl> [--only=id,id] [--tag=x]` (step mob-1): every level at the phone setting, with and without drawing (open time, blocks, bytes, triangles, draw calls, GPU and JS memory, frame time); `--drag` is a finger drag and an untouched spell per level, `--walk` all levels in one page (does memory come back); `--table` prints what is saved. Keep each command to a few levels (about 10 minutes); data in `<checks>/perf-levels/`. Software rendering: frame times only rank the levels.

## 11b. A limit per level on a phone (step mob-10)

So that a later step cannot make a level slow again. Part of `check:explorer`, after `build`: the step `limits` (all 17 levels, about 4 to 5 minutes; `--skip=limits` leaves it out). With `--browser` there is also the step `phone` (`check-phone.mjs`, section 7, on the places of `--only`: about 15 s a place, 7 minutes for all; `--skip=phone`). By itself, on a finished build:

```bash
npm run build && npx -y node@22 scripts/check-level-limits.mjs [--only=a,b]   # a level is about 14 s
```

It serves `dist` with its own `vite preview` on a free port (stopped at the end, also on a failure and on Ctrl-C), opens each level in a fresh headless Chrome at the phone setting of `perf-levels.mjs` with the draw calls emptied, prints one line per level with each number and its limit, and exits 1 with the level, the number and by how much. Limits: `scripts/level-limits.json`.

- **Counted:** triangles and draw calls of a frame of the default view (`renderer.info` counts them with nothing drawn: equal to a drawn run on all 17). The same from run to run (only `nucleosome` moves, 0.05 %, by which tile came first), so no retry; margin 3 % and 5 % (at least one call).
- **Timed:** `open` (until the level can be turned; target 4 s) and `block` (longest long task after the first frame; target 0.5 s). Each is divided by how slow the machine is: a fixed piece of work on the page's thread and two helper threads, timed in the same Chrome before and after each level, over `calibrationMs`. A level over a timed limit is measured twice more and the middle counts; one that could not be measured is tried once more.
- **How far the numbers spread** (28 December 2026, 3 full runs on a quiet 4-core cloud machine): the fixed work x1.0 to x1.2 (now and then x1.4, which lowers that level's times); `open` 0 to 8 % for 13 of the 17 levels, `dna` 15 %, `nucleosome` 12 %, `transport` 30 %, `dendrite` 65 % (two values, 2.0 or 3.2 s: a neighbour built just after the first frame moves "can be turned"); `block` 5 to 60 % (most under 0.4 s). With 4 busy loops beside it the fixed work took twice as long and the scaled open times came out from 36 % lower to 14 % higher: a busy machine does not fail by chance, and it can hide a slowdown (the counted numbers stay exact). So a timed limit is the target, or where a level is over it or near it, 20 to 40 % above the worst of 3 runs.
- **Raising a limit.** Only with a reason, in the same commit as the change that needs it. Counted: `npx -y node@22 scripts/check-level-limits.mjs --write --only=<level>` (sets them from what it measures, with the margin), then read the diff. Timed: by hand; a limit over its target needs a `why` (a test fails without it). Lower a limit when a step makes a level lighter or faster. A new level: `--write --only=<level>` adds it with the targets as its timed limits; until then it fails.
- On a machine much faster or slower than the limits' one, the scaled times are only rough; `calibrationMs` (220) is that machine's time for the fixed work, printed at the end of each run.

## 12. The first picture of the body (step perf-5)

`index.html` shows a still picture of the body before any script has run (`src/assets/first-body.webp`, with its box in body cm in `first-body.json`; `scripts/first-picture-plugin.mjs` puts it in the page, the live view fades in over it). **After a step that changes how `#body` looks**, make it again, from `frontend/`: `npx -y node@22 scripts/make-first-picture.mjs` (bakes, starts its own dev server, about a minute; takes the lock itself), then commit both files. `levels/body/firstPicture.test.js` fails until you do: it compares what the picture was made from (the body package's hash, the default view, `levels/body/runtime.js`, the background) with the code.

## 13. Real structures as a guide (step guide-1)

`npm run guide -- nucleosome|ampa|kv|all` (from `frontend/`; no lock, no Chrome, a few seconds after the download) prints how far our molecule is from a real public structure and writes one picture of both: `<checks>/guide/out/<name>.png` (the structure above, ours below; front, side, top; one scale; a 5 nm bar; domains in the same colours). A step that builds or rebuilds a protein brings the numbers right before opening a picture. The entry is fetched once from PDBe into `<checks>/guide/` and its title is checked against the pair's row.

**Rules.** Nothing of a structure is committed, shipped, traced, meshed or fitted to: no coordinates, no outline points, no picture in the repo. What may be written down are numbers with their source (a size, an angle, a distance). Nothing under `src/` imports from `scripts/guide`, and no `.cif` file is tracked (`scripts/guide/guide.test.js` fails otherwise). The structure's paper gets an id in `sources.json` only when a level uses a number from it.

**Reading the table.** All lengths in nm, `ours/real`; `*` = more than 10 % or 0.5 nm apart (angles: 10 degrees).

- *stood*: how the structure was stood up (its symmetry axis is y; zero height is the middle of the membrane helices, or the middle of the DNA's circle) and the turn of ours about the axis that fits best. Nothing is ever scaled. A turn of a four-fold molecule is only known to within 90 degrees.
- *size*, *outline overlap*: extents on three axes; shared area over joined area of the two silhouettes. For the nucleosome both are taken without the histone tails (they move); the tails have their own lines.
- *domain*: size of all copies together, height of the centre, mean distance of each copy's centre from the axis.
- *helices*: length and tilt from the axis, mean over the copies; `-` where ours has none (a blob).
- *pore*: the widest cylinder about the axis that touches nothing, at heights closed all round. The structure's atoms carry their van der Waals radii (side chains and all, so a shut gate reads 0); ours is the mesh's surface.
- *width x depth by height*: measured every 0.5 nm, thinned in print.
- The structure is one crystal form in one state (3KG2: antagonist bound, gate shut, lower lobes open; it is compared with our resting receptor). Look at the picture before believing a far-off number: suspect the tool first (for our own nucleosome the tool gives back the 4.18 nm radius, 2.39 nm pitch to 0.01 and 1.65 turns it was built with).

**Adding a pair.** One row in `scripts/guide/pairs.mjs` (its head says what each field is): the entry id and a title pattern, its paper, the assembly and chains (`label_asym_id`), domains as residue ranges in the entry's own numbering each with the paper or record that says so, named helices, how to stand it, and `ours()`, which returns our surface points tagged by domain and copy. Read the entry's `_struct_ref` to turn a database's residue numbers into the entry's.

## Gotchas

- **Node 22.** The headless scripts need Node 22 (global `WebSocket`). The shell's Node may be older (20 here). Run them as `npx -y node@22 scripts/<name>.mjs`. `vite-node`, vitest, eslint, bake and build run on the default Node.
- **Always wrap headless runs in `gtimeout`** (for example `gtimeout 1500 ...`, label checker `gtimeout 2400 ...`). Runs have hung for hours. `check:explorer` does this for you with a per-place limit (`--timeout=SECONDS`, default 2400).
- **Software rendering only** (`--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader`; the scripts already do this). Never use the GPU the owner's browser is using.
- **Kill stale headless Chrome by its profile path.** The scripts kill the browsers they start, even on a crash, but a killed parent can leave one behind. Find them with `ps -eo pid,etime,command | grep -E 'user-data-dir=.*bx'` (profile folders start with `bx`), and kill only runs you started, or ones that have run for hours.
- **Chrome's temp folder.** Set `TMPDIR` to `.claude/worktrees/checks/chrome-tmp` (the absolute path of that folder) so profiles do not land in the system temp folder. `check:explorer` sets it if the `checks` worktree exists.
- **Bake before testing.** The packages are generated and not committed. `npm test`, `npm run dev` and `npm run build` bake first (`pretest`, `predev`, `prebuild`). `npx vitest run` does not, so run `npm run bake:levels` first. A test fails if `levels.json` is not what a fresh bake gives.
- **Revert the timestamp-only diff** in `src/knowledge/models/hodgkin-huxley.results.json` after `npm run knowledge` (`git checkout -- src/knowledge/models/hodgkin-huxley.results.json`). Only the `"ranAt"` line changes. If anything else in the file changed, look at it.
- **Vitest noise under load.** With the heavy-job lock a full run should no longer share the machine with another heavy job, so timeouts are rarer; they can still happen with the owner's own browser or dev server busy. `Timeout calling onTaskUpdate` lines under CPU load are not failures. A single test near 5 s can time out while headless Chrome or another agent is running: rerun that file alone (`npm run -s test:quiet -- <file> --no-file-parallelism`). `check:explorer` does this once automatically.
- **Software rendering usually misses mid-flight zoom frames.** Compare the parent's close-up on the anchor with the child's arrival instead, and ask the owner to check the flight by eye.
- **Shoot after the focus fade settles.** After a step jump wait about 2 s before a screenshot (the scripts wait and then poll until nothing moves, but a hand-written script must).
- **`shoot-steps` side-by-side output is healthy-only.** Its pictures of the side-by-side layer show only the healthy view (known from earlier runs; not investigated). Shoot `healthy` and `alzheimers` separately and look at both.
- **`shoot-body.mjs` (h6).** A relative `<outDir>` is resolved against the main checkout's `frontend/` folder, so from a worktree `../.claude/worktrees/checks/shots/<name>` lands in the shared checks folder (an absolute path is used as given). A shot under 15 KB (blank: about 1 in 100 before) is retaken up to twice and named at the end if still blank (exit code 2; `BLANK_KB=n` changes the limit). `HIDEBRAIN=1` also hides the engine's glowing marker sprites (the orange glow at the brain's anchor that lit the dome in solid shots).
- **`shoot-anchor-zoom` hard-codes `neuronCell` as the parent.** For another parent use `shoot-zoom.mjs`.
- **Ports.** Use only your own port ([WORKFLOW.md](WORKFLOW.md)). Never stop 5173, 5198 or 5203 (daves-world's) or 5231 (the main checkout's server).
- **Nothing in `/tmp`.** Screenshots go under `.claude/worktrees/checks/shots/<name>/`.
- **`?detail=low` (software budget).** SwiftShader cannot draw the laptop budget of 3 M triangles in reasonable time, so the check scripts open every explorer URL with `?detail=low`, which `engine/detail.js` (`budgetFromUrl`, applied when the detail owner is created) turns into the software budget of 400 k triangles and 100 draw calls; levels only read `detail.getBudget()`. It is for checks only and is not offered to users. Each run says which budget it used, so a report says what its pictures show (the shoot scripts in their one closing line, `detail low`; the others print `detail: low (software budget 400k triangles)` or `detail: full` first). Pass `--detail=full` to any of `shoot-steps`, `shoot-zoom`, `shoot-anchor-zoom`, `check-explorer-labels`, `check-explorer-bounds`, `explorer-mem` and `explorer-prof` to use the laptop budget instead; `explorer-detail-audit.mjs --detail=low|full` reports against the matching budget. The URL building lives in `scripts/explorer-url.mjs`.
