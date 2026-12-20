# Step 6s33: review the body against real photos from papers

Agreed with the owner in the chat, 20 December 2026. The whole-body reviews so far compared our shots "from memory of real anatomy" (`realism-loop.md`, "How each coordinator run uses this plan", step 2). Each review passed regions the owner then found unrealistic (14 Dec: the torso, fingers, face; 18 Dec: the torso, "the face could look more human"), and steps were spent on looks that were later undone (6s4, 6s20 and 6s22 built and polished a six-pack that 6s25 removed). This step gives every review real pictures to compare with: figures from open-access medical papers, looked at side by side with our shots from the same direction. It is a tooling and docs step: it does not change the skin, so it may run while a body step is building.

## The idea, and what it is not
- **References are figures in published papers**: standardised clinical and research photos (posture photogrammetry, anthropometry, surface anatomy, plastic surgery norms) and 3D renders of average faces. Each is cited like any other source: DOI, figure number, panel.
- **Kept as a list, never as images.** The repo stores only the list (`src/knowledge/references/body-photos.json`). A script fetches the figures at review time into the git-ignored checks folder; nothing is committed, hosted or copied. Licences vary (CC BY, CC BY-NC-ND, author manuscripts); looking at a figure for comparison is fine for all of them, storing or redistributing it is not, so we never do.
- **For looking only.** Never traced, measured off for geometry or used as a mesh. Own geometry only (`SPEC.md` Principles). Size and fullness still come from the numbers (ANSUR II means in `figures/body.json`); a photo decides how a surface looks (how a navel, a jaw edge, the knuckles or the back of the knee read), not how big it is.
- **One person is not the average.** Most paper photos are of young, lean adults, and the body is an average man (ANSUR II, BMI about 27). Use two or more references per region where they exist, and judge fullness from the numbers.

## What was tested before this plan (coordinator, 20 Dec 2026, from a laptop, not from the cloud)
- Europe PMC's REST search (`www.ebi.ac.uk/europepmc/webservices/rest/search`, `resultType=core`) gives each paper's licence and DOI; the PMC article page (`pmc.ncbi.nlm.nih.gov/articles/<PMCID>/`) has every figure as `<figure>` with an `<img>` and a `<figcaption>`. **Every figure image is served from `cdn.ncbi.nlm.nih.gov`.** All 8 papers tried gave their figures (21 to 331 KB each, about 600 to 800 px wide: enough for side-by-side montages, not for close-ups at pore level).
- Keyword and caption searches mostly find case reports of disease and deformity: the wrong references. So the list is chosen by hand once (this step), checked figure by figure, and kept; reviews never search.
- Not tested: whether the cloud environment reaches `pmc.ncbi.nlm.nih.gov` and `cdn.ncbi.nlm.nih.gov` (part 0).

## Seed list (found on 20 Dec; DOIs from Europe PMC, not yet Crossref-checked)
| PMCID | DOI | Licence | Figure | What it shows | Use for |
|---|---|---|---|---|---|
| PMC9680464 | 10.3390/jfmk7040098 | CC BY | 2 (A front, B side, C back) | a healthy young man in briefs on a grid, standing, the three standard posture views; landmark lines drawn over him, face masked | whole body outline from front, side, back; shoulders, flanks, knees, calves, the back |
| PMC4293313 | 10.1111/ocr.12055 | none given (author manuscript) | 2, centre images | 3D surface renders of the average face of adult men, front and profile, grey shading like our solid shots | the face: proportions of nose, lips, chin, cheeks, the eye region |
| PMC4841054 | 10.1186/s13293-016-0076-8 | CC BY | 6 (adults; 5 is children, looked at) | 3D Facial Norms average-face warps, front and profile | the face (check that 6 is adults before using it) |
| PMC9592660 | 10.1007/s00266-022-02798-7 | CC BY | 1 (navel shapes), 8 (a man's abdomen, before and after) | navel shapes; fig 8 is a patient after weight loss: use the navel only, not the belly | the navel |
| PMC12617536 | 10.1097/gox.0000000000007274 | CC BY-NC-ND | 4, 5, 7, 8 (vertical, horizontal, T, oval) | normal navel shapes in adults (not 2, 3, 6: protruded) | the navel |
| PMC4008801 | 10.1007/s00414-013-0821-z | CC BY-NC | 2 | the back of a woman's hand, standardised | the back of the hand (knuckles, tendons, taper); a man's hand is wanted |

Gaps to fill in part 1: the feet (foot-posture-index papers are a likely source), the neck and the Adam's apple, a man's hand (back and palm), the arm from the side, the whole body of a man of average build (not lean), the face in ordinary photos (most mask the eyes), the buttocks and the back of the knee.

## What to build
**Part 0 (5 minutes): can the cloud reach the figures?** From the worktree: `curl -s -o /dev/null -w "%{http_code}" https://pmc.ncbi.nlm.nih.gov/articles/PMC9680464/` and the same for one figure's `cdn.ncbi.nlm.nih.gov` URL (take it from that page). If either is refused (403 from the proxy, or no connection), **stop and report** which host: the coordinator gives the owner the checklist (`docs/CLOUD.md` setup, step 3, **Allowed domains**; add the host, then the same `curl` shows 200) and the step waits. Also put `pmc.ncbi.nlm.nih.gov` and `cdn.ncbi.nlm.nih.gov` into that list in `docs/CLOUD.md` (it still shows only the first three hosts; the paper hosts the owner added on 15 Dec are missing from it: write the ones that answer).

**Part 1 (about 40 minutes): the reference list.**
- Start from the seed list. Look at every figure yourself (fetch it, open the image). Keep it only if it shows a healthy adult (no disease, deformity, surgery result or child; an "after" photo only for the part it is about), in a known view, sharp enough at the region.
- Fill the gaps above: search Europe PMC with `OPEN_ACCESS:y` (the `FIG:` field searches captions), and the web for studies of healthy adults, then look at each figure. Prefer men, adults, average build, front/side/back views, a scale or grid in the picture.
- Each kept figure becomes an entry in `src/knowledge/references/body-photos.json`: `id`, `source` (its id in `sources.json`), `pmcid`, `figure`, `panel`, `region` (one of the review's regions: head and face, neck, shoulders, upper arm, elbow, forearm, wrist and hand, chest, belly, back, hips and buttocks, thigh, knee, calf, ankle and foot, whole body), `view` (front, back, left, right, three-quarter, above, below), `who` (sex, age group, build as the paper says), `licence`, `lookFor` (one line: what this picture is good for and what to ignore, e.g. "landmark lines drawn on the skin"), `shootView` (the matching view name in `scripts/shoot-body.mjs`).
- Each paper gets a `sources.json` entry, its DOI checked on Crossref (`api.crossref.org/works/<doi>`; write the title Crossref returns). Never invent a source or an id.
- Aim: every region has at least one entry and the whole body, face, hand, foot and belly at least two. Say in the report which regions have none.

**Part 2 (about 40 minutes): fetch and compare.**
- `scripts/fetch-references.mjs`: reads the list, finds each figure's image URL from its PMC article page by figure number, saves it to `.claude/worktrees/checks/refs/<id>.<ext>` (git-ignored), skips files already there, and prints a line per entry (fetched / cached / failed and why). Plain `fetch` in Node 22, no new package.
- Matching views in `scripts/shoot-body.mjs`: for each `shootView` the list names, a view from the same direction and height as the photo (read the paper's methods for camera distance and height where they give them; whole-body posture photos are usually taken from about 3 m at hip or chest height, so use a far camera, not the 260 cm close one, so the perspective matches).
- `scripts/compare-references.mjs`: for each entry, puts our shot (see-through and solid) beside the reference, both scaled so the region is the same height on screen, with the citation (`<source> fig <n><panel>`) written under the reference. Compose in the headless Chrome page the shoot scripts already open (a canvas), no new package, through the heavy-job lock. Output `.claude/worktrees/checks/shots/<run>/ref/<region>-<id>.png`.
- **Grids** (owner, 20 Dec: cheaper reviews; a picture the coordinator opens costs about as much as a grid of several): the same script, with a mode for each, also makes
  - **region grids** for a whole-body review: the views of one region (`shoot-body.mjs` views grouped by the region names above) in one image, each cell at least 360 px wide, named under each cell;
  - **before/after grids** for a body step's review: for each region a step names, before and after side by side in each of its views (see-through and solid rows), from two shot folders with the same view names.
  Usage lines in `docs/CHECKS.md`. Output beside the shots (`<folder>/grid/`).
- Run both on `main`'s body and look at every compare yourself.

**Part 3 (15 minutes): the review uses them.**
- `realism-loop.md`, "How each coordinator run uses this plan", step 2: replace "(atlas photos and drawings, from memory of real anatomy; no image is copied into the repo)" with: run `fetch-references.mjs` and `compare-references.mjs`; judge each region against its references side by side; size and fullness against the numbers in `figures/body.json`, not against one photo; references are for looking only, never committed or traced. Each fault line names the reference it was judged against.
- `docs/CHECKS.md`: the two scripts, their usage lines and where their output goes.
- `.claude/agents/explorer-step.md` (owner, 20 Dec: fewer send-backs; most steps went back once for something visible in the shots): before reporting a body step, the worker makes the before/after grids for the plan's regions and the reference compares for them, looks at them, and fixes what still looks wrong against the references (at most one extra round of its own) before it reports; the report links the grids and says, per region, how ours compares with its references.
- The report: a first reference review of `main` (each region: what our body shows against the references, worst first), so the coordinator can turn it into the next body steps.

## Files it may touch
New: `src/knowledge/references/body-photos.json`, `scripts/fetch-references.mjs`, `scripts/compare-references.mjs`. Changed: `scripts/shoot-body.mjs` (new views only; keep every existing view as it is), `src/knowledge/sources.json` (new, Crossref-checked entries only), `src/lib/explorer/plans/whole-body/realism-loop.md` (step 2 only), `src/lib/explorer/docs/CHECKS.md`, `src/lib/explorer/docs/CLOUD.md` (the allowed-domains list only), `.claude/agents/explorer-step.md` (the self-check before reporting only). Not `kit/`, `levels/`, the engine or any place. If the knowledge loader or a sources test rejects a new folder or a source with no fact attached, say so and follow what it needs.

## Acceptance
- Part 0 shows both hosts answer from the cloud (or the step stopped there and said which did not).
- The list: every entry's figure looked at by the worker; each source Crossref-checked; every region covered or named as a gap; at least two entries for whole body, face, hand, foot and belly.
- `fetch-references.mjs` fetches every entry from a clean `refs/` folder, and a second run fetches none (cached).
- `compare-references.mjs` makes one compare per entry, our shot and the reference the same height, the citation under the reference; looked at by the worker; one line each in the report of what our body shows against it.
- Its grid modes make the region grids of a whole review (every region of the list, from one shot folder) and the before/after grids of two folders (try it on the 6s28 `before` and `after` view names, or two shot runs of `main`).
- `npx vitest related --run` on `src/knowledge/sources.json` (the sources tests), eslint clean on the new scripts. Nothing under `.claude/worktrees/checks/refs/` is committed (`git status` clean of it).
- Dropped: bake, build, other places, the full check (no runtime code changes; the coordinator runs `check:explorer` once after the merge as usual).

## Numbers checked (20 December 2026, on `main` at `ff8c798`)
- `scripts/shoot-body.mjs`: views are `[position, target]` in cm, the body faces -x; `front` is `[[-260, 115, 30], [0, 115, 0]]`, `face` `[[-52, 160.5, 0], [0, 160.5, 0]]`.
- `figures/body.json`: 67 figures, 47 of them ANSUR II (`gordon-2014`).
- `.gitignore` line 9 ignores `.claude/worktrees/`, so `checks/refs/` is never committed.
- `docs/CLOUD.md` setup step 3 lists `api.crossref.org`, `www.ebi.ac.uk`, `science-atlas-32.web.app` only.
- The seed list's licences and DOIs: Europe PMC `resultType=core`, 20 Dec; PMC4293313's licence field is empty.

## Next, after this step (not part of it)
A measurement report: every ANSUR II figure that can be measured on the baked skin (breadths, circumferences, heights) against its mean, so reviews judge size from numbers as well as form from pictures. The coordinator plans it as its own step.

## Rules
The brief rules (the explorer-step agent type has them). Effort: **medium** (scripts, sources and docs; no geometry; CLAUDE.md "Who does what"). Port 5245. Heavy jobs through the lock (the shoot and compare scripts take it); no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Commit after every working part and push the branch (`git push -u origin cd-6s33`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID) before you report.
