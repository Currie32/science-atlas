# Decisions

Short dated entries, newest first within each group. Each has the decision, why, and where it applies. Dates come from SPEC.md, ROADMAP.md, the plans, git history and the owner's handoff; where I could not find a date it says "date unknown".

## How we build

### 2026-12-13: brain realism before the body level; the scheduled coordinator starts
- **Decision.** The owner's answers (13 December 2026): (1) fix the brain level's proportions (it was 9-13 % short front-to-back and 4-15 % low against Lancaster 2007) before the body level; (2) add a shallow parieto-occipital groove so that border no longer reads as a painted line; (3) the scheduled coordinator's prompt in [CLOUD.md](CLOUD.md) is approved: a cloud scheduled task starts it every 5 hours.
- **Why.** Realism and true size: the body level draws the brain from the same generator, so its shape should be right first.
- **Where.** `tracker.json` queue items `p6-0c` and `p6-0d` (before `p6-c1`); [CLOUD.md](CLOUD.md), "The scheduled coordinator".

### 2026-12-13: all development is hosted; deploys by GitHub Action; the tracker is a page on the site
- **Decision.** Option B: all development runs in hosted sessions on claude.ai/code. An Opus coordinator plans, runs Sonnet workers as subagents in its own machine, reviews, merges and pushes `main`; a GitHub Action (`.github/workflows/deploy.yml`) builds, deploys to `science-atlas-32` and runs the live check on every push to `main`, so "deploy" means "push checked work to `main`". The tracker is https://science-atlas-32.web.app/tracker/, built from `tracker.json` with every deploy (the old claude.ai tracker artifact is stale and unused; its store held only the order, now the queue order in `tracker.json`). Handoffs are committed in `handoffs/`. A scheduled coordinator starts every 5 hours, one at a time, at most three small steps per run, never guessing an owner decision ([CLOUD.md](CLOUD.md)). The owner's order, notes and answers come in the session chat.
- **Why.** The owner wants nothing to depend on their own computer.
- **Where.** `plans/PLAN-hosted.md`, `plans/hosted/`, [CLOUD.md](CLOUD.md), [WORKFLOW.md](WORKFLOW.md) (Deploying, Tracker), `CLAUDE.md`.

### 2026-12-11: the whole body as the top level: real brain width, every organ now, then open on the body
- **Decision.** The owner's answers to the p6 plan: (1) widen the brain level's hemisphere to real proportions before it goes inside a true-size head (it was about half as wide as a real one); (2) every major organ gets a real-looking outer shape in the body level now, replaced as each organ's slice is built (as `PLAN-v1.md` says; supersedes the free-exploration plan's "organs only with their slices"); (3) once the body has its organs (step 6g), the page opens on the whole body instead of the brain.
- **Why.** True size and consistency: the brain must fit its own head, and the body level should show the whole body, not only the nervous system.
- **Where.** `plans/PLAN-whole-body.md`, `plans/whole-body/`.

### 2026-12-10: the explorer has its own public repo (Science Atlas)
- **Decision.** The Body Explorer moved, with its history, to its own public repo, Science Atlas (github.com/Currie32/science-atlas, MIT). The main checkout on `main` is the integration checkout: steps merge there, it holds `node_modules`, and its baked packages are the ones step worktrees link. Step worktrees are `.claude/worktrees/cd-<step>`, made from `main`. The explorer is at `/` (deep links `/#<place>`). The site is https://science-atlas-32.web.app (M3, 10 December 2026), and the owner's standing deploy rule applies to it (confirmed 10 December 2026).
- **Why.** The explorer is the start of a bigger project and no longer belongs inside daves-world. The Living Body Atlas (`/science`), the old body model and the Rust engine stay in daves-world.
- **Where.** `plans/PLAN-science-atlas-repo.md`, [WORKFLOW.md](WORKFLOW.md).

### 2026-12-09: flying a little past what is built is fine for now
- **Decision.** Owner's answer to the tracker question on the bounds rule (9 December 2026): "it's fine to be able to fly a bit past what is built. It's also fine for users to be able to see the edge of what is built since we will fix that later." The 14 places that break the bounds contract as worded (camera side beyond the cut) stay listed as known exceptions; no step is needed to shrink their limits or build them out now. The edges get fixed later, with the slices and the v2 complete-detail work (and the long-term goal of no edges except the body's surface).
- **Why.** Building out 14 places now would hold up v1 for little gain; the limits already stop the camera from leaving the place.
- **Where.** `engine/detail.test.js` (known exceptions), `plans/PLAN-complete-detail.md` (step 3d).

### 2026-12-07: complete detail at every level (owner's rule, with four decisions)
- **Decision.** "All levels should have complete detail." Every part of a level is fully detailed when the camera is near it; a simplified form is allowed only where it is too far to tell (less than 1 pixel of difference, measured on screen, not in distance); the camera may never reach space that has not been built. The seven testable rules are in [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md) ("Complete-detail rules") and `plans/PLAN-complete-detail.md` section 1. Owner's four decisions: (1) atoms switch to a smooth surface baked from the same atoms at **4 px**, not 1 px; (2) bulk water is a **medium** (a tint, never cut off), single water molecules only next to the molecules; (3) over budget, **build around the camera** in tiles generated in the background, and the flight limits grow as tiles finish (shrinking the limits is a last resort); (4) in the nucleus, **real nucleosomes within about 3 µm** of the camera and a matched grain beyond that, turning into real ones on approach.
- **Budgets** (proposed in the plan, measured by `scripts/explorer-detail-audit.mjs`): at most 3 M triangles and 300 draw calls on a laptop GPU (400 k and 100 in the software check), 150 MB of textures and attributes per level, tiles built in 30 ms or less each, first detail within 0.3 s of arrival. Over budget the engine sets `overBudget` (and the quality tuner lowers the pixel ratio, which moves every pixel threshold nearer); it never drops or simplifies full detail near the camera.
- **Why.** The free camera lets the reader fly anywhere in a level, and most levels were one finished island in empty space.
- **Where.** `plans/PLAN-complete-detail.md`; `kit/lod.js` (the pixel rule), `engine/detail.js` (per-frame owner), `tiles.js`, `levels/genWorker.js`, `levels/instances.js` (tiles around the camera); `window.__explorer.detail()`.

### 2026-12-07: copies of a molecule come from a template, varied by a pure function of ids (`kit/template.js`)
- **Decision.** Many copies of one molecule share one template (parts in its own frame) and differ only in a pose (12 floats) plus values derived from `(templateId, instanceId)`: tail seed, which marked residue carries the mark, breathing phase, a rigid wobble of at most 4 degrees and 0.15 nm, and a crowding shade (0.78 to 1) from the 8 nearest copies. No random state: a copy looks the same on every visit and in the label and pin rigs.
- **Why.** "Complete detail" needs real, slightly different copies, never one repeated copy.
- **Where.** `kit/template.js`, `plans/complete-detail/1b-templates.md`.

### 2026-11-30: child levels may be generated at run time in a Web Worker from the pure kits
- **Decision.** A child level (for example one chosen mitochondrion of "Inside a neuron") may be generated in the browser at run time, in a Web Worker, from the same pure kits the bake uses. The main-thread runtime chunk still never imports a generator (SPEC.md, "How to migrate a level", step 8); only the worker chunk may. The baked package stays as the cache for the default instance and for deep links, tours and tests.
- **Why.** Letting the reader zoom into any instance (any of the ~50 mitochondria, any nucleosome) cannot be baked: the download and bake time would grow with the number of instances. One generator for both paths means a test can prove they agree. Measured generation times are in `plans/PLAN-free-exploration.md` ("Phase 0 results").
- **Where.** `plans/PLAN-free-exploration.md` (A3, A4), `scripts/explorer-gen-times.mjs`, future `levels/genWorker.js`.

### 2026-11-30: instance ids in links are append-only and never renumbered
- **Decision.** The id of an instance in a link or address (`#mitochondrion@mito-23`, a nucleosome number, a neuron number) is append-only: an id is never reused for a different object and never renumbered, even when the layout changes. New instances take new ids. This is a hard rule, next to "do not change the parent's random streams or indexes".
- **Why.** Deep links, label pins and tours name instances by id; renumbering would silently point them at other objects, and would change the random streams that the parent and its other children depend on.
- **Where.** [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md) (hard rules), `plans/PLAN-free-exploration.md` (A1, A5).

### 2026-11-30: explore is the default mode and the guided steps become tours (agreed 2026-11-30)
- **Decision (agreed with the owner, 2026-11-30).** Opening a place shows it alive and freely explorable (live motion, free camera); the guided steps become optional tours ("Take the tour") that reproduce today's steps exactly. Built in Phase 3 (`SPEC.md`, "Explore mode and tours").
- **Why.** The owner's priority is freely exploring the healthy body at every level; the step-by-step guide is the current default and gets in the way of that.
- **Where.** `plans/PLAN-free-exploration.md` (C, E phase 3).

### 2026-11-29: deploy explorer work when it is complete and every check passes
- **Decision.** A standing approval from the owner ("deploy as things are improved/completed") for explorer work only. Deploy once the work is complete and all checks pass. Never deploy half-done work, and never deploy non-explorer parts of the site without asking.
- **Why.** Small finished pieces reach the owner sooner and are easier to verify live.
- **Where.** [WORKFLOW.md](WORKFLOW.md) ("Deploying"), ROADMAP.md ("Way of working").

### 2026-11-29: kits are extracted only after two or three real uses; organs are built directly, the toolbox comes later
- **Decision.**
  - Cells, organelles and molecules get a shared kit, but extracted from generators that already exist (`kit/mitochondrion.js`, `kit/nucleus.js`, `kit/dna.js`, `kit/nucleosome.js`, `kit/chromatin.js`, `kit/pyramidal.js`, `kit/nissl.js`, `kit/golgi.js`), never a speculative framework.
  - Whole organs (heart, kidney, liver, the folds of the brain) are built directly, each with a hand-authored overall shape made of sourced pieces, as the hippocampus is. Extract a toolbox (tubes, branching trees, layered walls, lobes, LODs) after the first one or two exist.
  - Every kit keeps seeded natural variation, sources, and LODs that coincide so zooms stay consistent.
- **Why.** Rules alone render organ shapes as generic; kits suit things whose shape follows rules and repeats.
- **Where.** ROADMAP.md ("Later", "Rules for every kit").

### 2026-11-29: the agreed order of body parts
- **Decision.** After the nucleus-to-DNA chain: (1) glia and the brain capillary, with the Alzheimer's layers; (2) the heart, from the organ down to actin and myosin, with motion from the Rust engine; (3) blood vessels and blood, where the organ toolbox is extracted; (4) the kidney; (5) later, as the toolbox matures: lungs, gut wall, liver lobule, skin, bone. The cell, organelle and molecular kit comes first.
- **Why.** Glia finish the Alzheimer's story across levels and are the first users of the cell kit; the heart is the first organ and the slice the body platform agreed first.
- **Where.** ROADMAP.md ("Body parts to add next", "Open decisions").

### 2026-11-29: detached places are a temporary state
- **Decision.** A place may be `detached` (no parent yet) while its parent level is still to come. It is listed in "All places" and reached by its link or `#id`, but is not part of the tree. Once nothing is detached, decide whether to keep the feature (it is harmless) or remove it.
- **Why.** The DNA and nucleosome levels were built before the chromatin level that will parent them.
- **Where.** `registry.js` (`validate`), `levels/nucleosome/bake.js` (`TODO(phase 2B)`), [SCALES.md](SCALES.md), [PLACES.md](PLACES.md). Today only `nucleosome` is detached.

### 2026-11-29: the nucleosome is anchored on the +1 nucleosome beside a promoter's nucleosome-depleted region (in progress)
- **Decision.** When the chromatin level lands, the nucleosome becomes its child, anchored on the +1 nucleosome beside a promoter's nucleosome-depleted region (NDR). Its entry linker is then free NDR DNA, which holds the DNA level's 44 base pairs (the Drew dodecamer in the middle); its exit linker is about 13 pairs long into a drawn neighbour (neuron repeat about 160 base pairs, Thomas & Thompson 1977). The DNA level's piece is therefore free DNA, not DNA wrapped on an octamer.
- **Why.** It makes the nucleus, chromatin, nucleosome and DNA levels one connected story with a believable reason to zoom into free DNA.
- **Where.** `plans/PLAN-nucleus-to-dna.md`, the handoff of 2026-11-29. Being built on the `chromatin-level` branch; this entry describes work that has not merged.

### 2026-11-29: no regular 30 nm chromatin fibre
- **Decision.** The chromatin level draws an irregular 10 nm fibre of nucleosomes, packed as clutches, with loops held by cohesin and CTCF. No regular 30 nm fibre.
- **Why.** ChromEMT shows no regular 30 nm fibre in cells (Ou 2017, `ou-2017` in `sources.json`).
- **Where.** `plans/PLAN-nucleus-to-dna.md` (`kit/chromatin.js`); the chromatin level (on another branch).

### 2026-11-28: every plan and review includes a realism pass
- **Decision.** "Remember that we are trying to make the science atlas very realistic." Reject pill, slab and capsule placeholders.
- **Why.** The owner wants EM sections, tomograms and structure pictures, not diagrams.
- **Where.** [REALISM.md](REALISM.md), ROADMAP.md ("Principles"), plans.

### 2026-11-28 (reaffirmed; first decided 2026-11-09): our own geometry only
- **Decision.** Every shape is generated by our code. No third-party meshes, textures, PDB or other structure files. On 2026-11-28 the owner declined BodyParts3D meshes and PDB again: "we want full control and no licensing issues". Published numbers are fine, with citations.
- **Why.** Full control and no licensing issues. Everything is MIT-licensed so anyone can reuse a piece.
- **Where.** SPEC.md ("Principles", "Reuse and open source"), ROADMAP.md, all plans, [REALISM.md](REALISM.md). (BodyParts3D meshes still exist in the repo for the Science atlas stills and the unrouted body model; the explorer does not use them.)

### 2026-11-24: label pins
- **Decision.** Where a label's ring lands is decided ahead of time by a pin (`pins/<placeId>.json`, made by `npm run labels:pins`), not by a search at run time. A fast Node check (`labels.test.js`) replaces most of the slow browser walk; the browser checker stays for fonts and page overlap.
- **Why.** About 15 of the first 33 explorer commits were about labels; the only check was a browser walk of every level that took hours.
- **Where.** SPEC.md ("Labels"), `plans/PLAN-label-pins.md`, `pins.js`, `labels.js`, `labelRig.js`.

### 2026-11-21: level packages, baked at build time
- **Decision.** A level's geometry is generated once, in Node, at build time (`npm run bake:levels`), and the browser downloads and decodes the result. Each package has an input hash, so only changed levels are re-baked; the directory name holds the content hash so hosting caches it for a year. The runtime may not import a generator.
- **Why.** Faster loads and zooms, and reproducible bytes (same inputs, same hash). The hippocampus was the pilot.
- **Where.** SPEC.md ("Level packages", "How to migrate a level"), `plans/PLAN-explorer-packages.md`, `levels/`. New levels are built as packages from the start (transport, mitochondrion, nucleus, nucleosome, dna).

## What the scenes must show

### Date unknown (a permanent rule from the owner, in force by 2026-11-29): consistency across levels through shared generators
- **Decision.** "The explorer should have consistency so as we zoom in/out the levels feel consistent with each other rather than changing the look of something." A child shows the same object as its parent (same place, size, shape, colours), made by one shared pure generator in `kit/`, with tests that they coincide (within about 1 nm at the child's scale; the child may add detail and may cut the object open, but the cut is shown happening).
- **Why.** A zoom must feel continuous.
- **Where.** SPEC.md ("Consistent across levels"), `plans/PLAN-inside-neuron-shared-cell.md`, `plans/PLAN-mitochondrion-level.md`, [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md).

### Date unknown (in SPEC "Principles" from the start of stage A): true size, and time slowed only if the text says so
- **Decision.** Nothing is enlarged and no movement is exaggerated. Things far below a pixel are drawn only as labelled stand-ins, at true size, with no 3D arrows or motion tails. Say "life size", never "enlarged". Time may be slowed if the text says so.
- **Why.** Correct before pretty; users zoom in to see small things.
- **Where.** SPEC.md ("Correct before pretty", "Realistic scenes"), [REALISM.md](REALISM.md).

### Date unknown: picture first, text second; one idea per step
- **Decision.** Each step is understandable from the scene alone (2 to 4 labels); the caption adds detail. Check every step with the caption hidden.
- **Where.** SPEC.md ("Principles"), [REALISM.md](REALISM.md) review checklist.

### 2026-11-10: sources and standard ids
- **Decision.** Every fact and number cites a verified source (articles are checked against Crossref); standard ids (GO, UBERON, CL, ChEBI, PR) come from an EBI OLS lookup by exact label and are never written from memory. Uncertainty is stated, never hidden.
- **Why.** Never invent a citation or an id.
- **Where.** SPEC.md ("Reuse and open source"), `src/knowledge/KNOWLEDGE.md`, [ADDING-A-LEVEL.md](ADDING-A-LEVEL.md) (Sources, Ontology ids).

### 2026-11-10: knowledge is data, reuse is a goal (MIT)
- **Decision.** Diseases, events, parts, sources and parameters live in plain data files with a checker; code reads them. One package per job, one-way dependencies. MIT for everything.
- **Why.** Anyone should be able to take one piece without the rest.
- **Where.** SPEC.md ("Reuse and open source"), `src/knowledge/KNOWLEDGE.md`.

### 2026-12-07: atoms and beads at full detail are ray-cast impostors (`kit/impostor.js`)
- **Decision.** Many spheres are drawn as one quad each (2 triangles) whose shader ray-casts the exact sphere and writes its true depth. The material is a `MeshStandardMaterial` with only the vertex placement, the normal, the view position and the depth replaced, so lights, environment, fog and colour handling are three.js's own and match `std`.
- **Why.** A sphere that is exact at any size is full detail at 1/54 of the triangles of the low sphere. Browser check `scripts/check-impostor.mjs`: under 0.1 % of pixels differ visibly from real spheres.
- **Limits.** Perspective cameras only; no cut-away clipping planes; opaque only. Picking is an exact ray-sphere test in `mesh.raycast`.
- **Where.** `kit/impostor.js`, `plans/PLAN-complete-detail.md` (S3).

## How we work

### 2026-11-29: the main session plans and reviews; Sonnet subagents build, one per worktree
- **Decision.** Plans go in `plans/`; Sonnet subagents write the code in their own git worktree and branch (in parallel when pieces do not touch the same files); the main session looks at the screenshots itself, merges into `main` and runs the checks.
- **Why.** The owner's standing instruction: use subagents whenever useful, parallelise with worktrees when possible.
- **Where.** ROADMAP.md ("Way of working"), [WORKFLOW.md](WORKFLOW.md).

### 2026-12-14: the body's skin made realistic before the organs; the phone camera's feel
- **Decision.** Asked whether the mannequin-like skin of `#body` (6c1) should be improved before the chest organs (6e), the owner said: "Yes make it more realistic." Steps 6s1 (head, neck, shoulders, trunk) and 6s2 (hands, feet) come before 6e. The same message: "moving the camera on my phone can be too sensitive and not move in the expected way" (step touch-orbit-feel).

### 2026-12-14: remove everything about diseases (later)
- **Decision.** The owner: "Add to the plan to remove anything related to diseases. We'll get to that later". Queued as tracker item `remove-disease` (plan `plans/cleanup/remove-disease.md`) after the whole-body items; not started. The owner's answer the same day: "Take it off the site, but keep the data and code" (hide it behind a flag, off by default; delete nothing).

### 2026-12-14: every new part realistic from its first build
- **Decision.** The owner: "update the plan so that when a new part of the body is added, it is reasonably realistic. For example, the body and brain should be more realistic." A new part is merged only when it reads as the real thing (REALISM.md, "Realistic from the first build"); bigger parts are split and stay detached until they do. The body (`p6-s3`) and the brain (`brain-realism`) are brought up to the bar before the chest organs (6e).

### 2026-12-14: the head is fitted to a real brain with real coverings; the body level shows no drawing notes; one camera rule
- **Decision.** On the question `head-shape` (the head looked loaf-like because the skin sat only 0.6 to 1 cm over the brain), the owner: "the question can be answered by following the realistic principle". So the brain keeps its sourced size and the head is built round it with the real thickness of scalp, skull and coverings (sourced, Crossref-checked), rounded as a real skull is, even if that makes the head a little larger than the ANSUR mean (step 6s6). The owner also: "The body still isn't very realistic. Look at the torso and fingers. You should verify work more before calling it done" (steps 6s4 torso, 6s5 hands and feet; reviews look at the body from at least eight directions); "the body's text and circles are dumb. I don't need to read that the skin is almost clear" (step body-labels: no labels on the body level, text about the body, never about the drawing); "Add a link to the tracker on the main page" (same step); "fix the camera movement on the body level. The rotating is bad and too fast at times. The camera movement code should generalize well at all levels" (step camera-feel).
- **Where.** `plans/whole-body/6s4-torso.md`, `plans/whole-body/body-labels.md`, `plans/free-exploration/camera-feel.md`; 6s5 and 6s6 plans to write after 6s4.

### 2026-12-14: a real face
- **Decision.** The owner, with a phone screenshot of the body from the side: "The face also looks weird. Fix that too." The face is rebuilt as a real face (profile, eyes with lids, nose, lips, chin and jaw line, ear, the neck's join under the jaw) on the head of 6s6, with ANSUR's face figures, verified from many directions before it is called done (step 6s7, after 6s6).
- **Where.** `plans/whole-body/6s7-face.md`; tracker `p6-s7`.

### 2026-12-15: keep making the body realistic
- **Decision.** The owner: "Update the plan and handoff to continue trying to make the body look realistic." Making `#body` look like a real adult man is standing work before the chest organs (6e): after 6s5b, 6s6 and 6s7, every coordinator run reviews the whole body from every side, logs the faults and turns the worst into small steps until a review finds nothing unrealistic. Merged improvements are not "done"; their remaining faults go in the review log. On question `skin-look` (how far the skin may move toward solid), the owner: "Keep the skin see through". Steps may tune its tone, rim and light, never make it solid.
- **Where.** `plans/whole-body/realism-loop.md`; tracker `p6-real`.

### 2026-12-15: head sources, open the paper sites
- **Decision.** On question `head-sources` (6s6 stopped because the cloud proxy blocks the papers), the owner: "allow those sites in the cloud environment's network setting". The owner adds the paper hosts to the Default environment's **Allowed domains** (Network access **Limited**, **Allow package managers** kept on); 6s6 then reads the full texts (e.g. Van Hoornweder 2023, GetTissueThickness) and Crossref-checks each source as planned. No unsourced thickness is used.
- **Where.** `plans/whole-body/6s6-head.md` (Status); the question is removed from `tracker.json`.

### 2026-12-15: an average man's brain, at both levels
- **Decision.** 6s6 built the head from the brain outward with sourced coverings (about 1.5 cm a side) and the head came out 17.1 cm wide against ANSUR's 15.4 cm, a bulb over the face, because the brain is the ICBM-152 template's size (144 mm wide; Lancaster 2007, Table I), larger than an average man's brain. Asked to keep the template brain or shrink it, the owner: "Option two". The brain is scaled to a measured average adult man's brain (an MRI or CT source, read in full and Crossref-checked), the same size at the brain level and inside the body so zooming stays continuous, and the head is built round it. If no measured source can be found, keep the template brain and say so. This replaces "the brain keeps its sourced size" in `plans/whole-body/6s6-head.md`.
- **Where.** `plans/whole-body/6s6-head.md`; the brain level's size tests (`places/brain.width.test.js`).

### 2026-12-18: an average man, no six-pack; a more human face; turning without jumps
- **Decision.** On question `body-build` (no V from the armpits to the waist from behind, because the ANSUR II mean waist is wider than the mean chest), the owner: "Keep the average man's measurements." The same message: "I still think the torso could be improved. Probably remove the six pack since we want this to be an average male. The face could look more human. Remember that this should look quite realistic since it's the first level that people might see. Also the rotation can be jumpy if I'm not exactly rotating on the person." So the body keeps the ANSUR II means everywhere; the reference for the realism reviews is an **average adult man** (not a lean one): a soft, smooth abdomen with no visible six-pack, soft muscle relief, a natural face. `#body` is the first level people see, so it must look realistic at first sight. Turning the view must not jump wherever the press starts (on the body, beside it, on the background).
- **Where.** `plans/whole-body/realism-loop.md` (the reference); steps `6s25-average-torso.md`, `6s26-face-human.md`, `plans/free-exploration/turn-jumps.md`; the question is removed from `tracker.json`.

### 2026-12-19: realism is decided from real data, never asked; nothing is pasted into a new session
- **Decision.** After question `head-breadth` (keep the 16.7 cm head or narrow it toward ANSUR's 15.43 cm), the owner: "Remember that the goal is to be realistic, grounded in real data. You shouldn't have to ask me questions about being more realistic or not because the body should be created at all levels to be realistic." So a choice about looking real, or between sources that disagree, is never an owner question: the coordinator settles it from the data (the direct measurement of what is seen wins; the rest is reconciled within its sources), writes why into the plan and builds it. Questions are only for scope, priorities, accounts and other things that are not about realism. For the head: the skin follows the survey's `headBreadth` (the outside of living men's heads, the same survey as every other body figure), and the inside (brain, skull, scalp) is reconciled with it from sources (`plans/whole-body/6s30-head-breadth.md`).
- **Decision.** The same day, the owner: "I won't copy and paste anything into the next session. You need to update docs or artifacts so that the next session can read and find them." Handoffs carry no starter prompt; every session reads `CLAUDE.md`, `docs/CLOUD.md` and the newest `handoffs/` file itself, and lasting rules go into those docs.
- **Where.** `CLAUDE.md` ("Who does what"), `docs/CLOUD.md` (run rule 2), `.claude/skills/handoff/SKILL.md` (section 5), `plans/whole-body/6s30-head-breadth.md`; the question `head-breadth` is removed from `tracker.json`.

### 2026-12-20: reviews judge against real photos from papers; one scan of the whole skin; loose ends in one list
- **Decision.** After a review of the hosted runs of 13 to 19 December (in a chat with the owner), the owner agreed three steps and their order: the tidy-up `h6` (small tooling faults fixed, every loose end in `docs/LOOSE-ENDS.md` instead of a chain of handoffs), then after 6s30 the reference review 6s33 and the whole-skin scan 6s31, then 6s29. On the references, the owner asked: "aren't there typical medical research photos that could be used that don't have to be downloaded?", then to test it first. Tested the same day: figures from open-access papers (Europe PMC gives licence and DOI; the images are on `cdn.ncbi.nlm.nih.gov`) serve well for the whole body, the face (3D average faces) and the navel. So the references are figures in published papers, kept in the repo as a list (DOI, figure, panel), fetched at review time into the git-ignored checks folder, looked at, and never stored, hosted, traced or used as geometry. Photos judge how a surface looks; size and fullness stay with the ANSUR II numbers.
- **Where.** `plans/hosted/h6-tidy.md`, `plans/whole-body/6s33-reference-review.md`, `plans/whole-body/6s31-skin-scan.md`; `tracker.json` queue `h6-tidy`, `p6-s33`, `p6-s31`.
- **Decision.** The same day, on how the hosted runs spend time and tokens, the owner: "do all of those ideas". (1) One push that deploys per run: merges and tracker moves are committed locally and pushed together after the run's one full check; never a `tracker.json` change on its own (70 tracker-only pushes in the week to 19 Dec each ran a deploy). (2) Fewer send-backs: once 6s31 and 6s33 are merged, a body step's worker runs the scan and the reference compares and fixes what they show before it reports. (3) Cheaper reviews: the coordinator looks at region grids and before/after grids, starts from the scan's heat shots, and opens a full-size shot only where something needs a close look. (4) Less reading per run: only the newest review stays in `realism-loop.md` (older ones in `realism-loop-archive.md`), and "Known faults" holds only what is still wrong. (5) One full `check:explorer` per run, after the last merge. (6) Slow mechanical jobs run as one background command, not a subagent; tooling, scripts and docs steps run the worker at medium effort.
- **Where (process).** `CLAUDE.md` ("Who does what", Checks, Deploys, Tracker, Cloud facts), `docs/CLOUD.md` (run rules 2, 4, 5), `docs/WORKFLOW.md` (merge steps, Deploying), `docs/CHECKS.md`, `.claude/agents/explorer-step.md`, `plans/whole-body/realism-loop.md` (steps 2 and 4), and the 6s31 and 6s33 plans (the worker's self-check and the grids).

### 2026-12-22: the workers run on Sonnet 5.6
- **Decision.** The owner: "Ensure that sonnet 5.6 is used instead of sonnet 5.5 going forwards". Sonnet 5.6 (`claude-sonnet-5-6`, released 21 Dec 2026) is pinned by its full id in the worker's frontmatter, and the `sonnet` alias is pointed at it in the project settings, so a coordinator that asks for "sonnet" gets 5.6 too. Claude Code must be v2.1.354 or later for Sonnet 5.6 (code.claude.com/docs/en/model-config); the cloud self-check prints the version. The coordinator stays on Opus (not part of this decision).
- **Where.** `.claude/agents/explorer-step.md` (`model: claude-sonnet-5-6`, co-author line), `.claude/settings.json` (`env` `ANTHROPIC_DEFAULT_SONNET_MODEL`), `CLAUDE.md` ("Who does what"), `docs/CLOUD.md` (model and effort; the self-check), `docs/WORKFLOW.md`.

### 2026-12-22: the cloud sessions may read the body survey's site
- **Decision.** Asked if the cloud sessions may read the US Army body survey's own report and data at `tools.openlab.psu.edu` (question `survey-host`), the owner: "Yes". It is for the survey's chest circumference and its definitions of the chest and waist breadths (`plans/whole-body/realism-loop.md`, review 7, fault 2). The domain has to be in the environment's **Allowed domains**, which only the owner can set; right after the answer it was still refused (403 from the proxy) in the session that asked.
- **Where.** The question `survey-host` was removed from `tracker.json` on 23 December. The site was still refused that day; step 6s43 took the survey's circumferences from a paper that quotes them (`hsiao-2023`), so nothing waits for the site now.

### 2026-12-24: speed comes first: the first load, then every level on a phone
- **Decision.** The owner: "The site takes a long time to load the first body level. Add speeding this up to the plan. Some levels are too slow and basically unusable on mobile. Add fixing this to the plan", and then: "just add it to the plan at the top". Both are at the top of the queue, before the body realism loop and the chest organs.
- **Where.** `plans/performance/first-load.md`, `plans/performance/mobile-levels.md`; `tracker.json` queue `first-load`, `mobile-levels`; the note at the top of `plans/whole-body/realism-loop.md`.

### 2026-12-24: the progress page shows what is next first; finished work stays out of the way
- **Decision.** The owner: "the progress page is quite long with things that have been done. I hope this isn't filling up context. Also, put what's next at the top of the page rather than what's done. In progress items can go at the very top." The page's order is now in progress, questions, up next, then finished, levels and plans, folded. Finished items leave `tracker.json` for `tracker-done.json` when they go live (54 of them had stayed under "in progress"), so the file sessions read went from 73 to 20 KB.
- **Where.** `tracker/index.html`, `tracker-done.json`, `frontend/scripts/tracker-*.mjs`; `CLAUDE.md` (Tracker), `docs/WORKFLOW.md` (Tracker), `docs/CLOUD.md` (rule 4).

### 2026-12-24: use less context, before the speed work; a helper may do the whole-body review
- **Decision.** The owner asked "Where else are we wasting context or could use it better?". The coordinator measured the day's sessions and offered five fixes (split the body's code, a helper for the review, short guides, smaller pictures, quieter tests). The owner: "Do them before the two speed items." So the coordinator no longer has to look at every review picture itself; it still looks at every step's before and after.
- **Where.** `plans/context/ctx-1` to `ctx-4`; `tracker.json` queue, ahead of `first-load` and `mobile-levels`.

### 2026-12-24: the site opens on the body, and every level comes ready-made
- **Decision.** Asked whether the plain address should open on the body instead of the brain, the owner: "Open in the body, but why does the brain and other levels have to be built in the browser? Why can't they be ready to go immediately? I'd like everything to feel as instant as possible." So the start is the body, and the nine levels that are still built in the browser become baked packages, loaded ahead of the zoom.
- **Where.** `plans/performance/perf-2-brain-anchor.md` (the start), `plans/performance/instant-levels.md` (the packages); `tracker.json` queue.

### 2026-12-28: the mitral valve goes to the top of the plan
- **Decision.** The owner: "Add to the top of the plan the mitral valve". It is first in the queue, before `mobile-levels`. Only its place in the order is decided: the scope (part of the heart, or a level of its own) and what of the heart must exist first are for its plan. The simple outer heart is still to come in the chest organs (6e), and the heart slice (`heart`) after that.
- **Where.** `tracker.json` queue `mitral-valve`; `plans/heart/PLAN-mitral-valve.md` (29 Dec: a level of its own, hung on the body once a simple outer heart is there, under `heart` later).

### 2026-12-28: a more realistic hippocampus is second in the plan
- **Decision.** The owner: "Also add to the plan to make the hippocampus more relastic.. priority 2". It is second in the queue, after `mitral-valve` and before `mobile-levels`. The owner named no fault; the ones in the queue item come from the CA1 tissue plan (25 December) and `plans/PLAN-complete-detail.md` (5.9).
- **Where.** `tracker.json` queue `hippo-real`; `plans/hippocampus/hr-1-layers.md`, which takes over the first step of `plans/PLAN-ca1-tissue.md`.

### 2026-12-25: a block of CA1 tissue replaces "CA1 neurons"
- **Decision.** The owner: "Do you think there should be another level between the hippocampus and CA1 neurons? It feels like quite the jump from part of the brain to a cell". The answer was to replace the level, not add one, because "CA1 neurons" is smaller than the whole neuron below it. The owner: "yes, write the plan and add it to the roadmap", after the phone work.
- **Realism, decided from the data.** Human CA1's cell-body layer is about 1.1 mm thick in two direct measurements (Montero-Crespo 2020; Mertens 2024), not the 0.29 mm drawn, and the whole neuron has a rat's size. Both become human.
- **Where.** `plans/PLAN-ca1-tissue.md`; `tracker.json` queue `ca1-tissue`.

### 2026-12-31: faster and cheaper steps
- **Decision.** The owner: "I'm a bit surprised how long it takes to code some things in science atlas. Could anything be changed to speed this up and be more token efficient?", then, on five changes offered: "yes, make all five changes on the branch". (1) The workers' prompt cache is kept for an hour, not 5 minutes. (2) Tests use four workers, not two. (3) While building, a worker runs only the step's own tests; the `related` set runs once, before the report, and once midway when the step changes shared code (the owner, the same day: "yes, add the shared-code rule"). (4) A further round on a step goes to a fresh worker once the last is past about 200k tokens. (5) At most two workers at once, not three.
- **Why.** Read from the run of 30 December, 08:03 UTC: in 90 minutes three workers wrote their whole context (230k to 430k tokens) to the cache again 17 times, 97 % of all they wrote, mostly after waiting more than 5 minutes for a check; they waited about three quarters of the time. That run and the next stopped on the plan's usage limits.
- **Unchanged.** One full `check:explorer` before the run's one push.
- **Measured** (run of 1 January 2027, 08:03 UTC, two steps merged and most of a third, seven finished workers): 1.45 M tokens written to the workers' cache in all, about 0.2 M each, so each context was written once (3.2 M on 29 December, evening, for three steps; 9.75 M on 30 December, morning). Read from the cache: 63 M. All seven reached the 200k mark, four of them with their part unfinished: a step of this size now takes two to four workers, so its plan needs an order of work and a "Next round" note from the start.
- **Where.** `.claude/settings.json` (`subagentPromptCacheTtl`, needs Claude Code v2.1.242 or later), `frontend/vitest.config.js`, `scripts/hooks/handoff-reminder.py`, `.claude/agents/explorer-step.md`, `CLAUDE.md` ("Who does what", Checks), `docs/RUN.md`, `docs/WORKFLOW.md`, `docs/CHECKS.md`, `docs/CLOUD.md`.

### 2027-01-01: the goal is the complete atlas, at the mitral valve's detail; diseases come off the site now
- **Decision.** Asked what v1 is, the owner: it is for the owner, with no date, "ideally as soon as possible"; "I want all the major organs, and even like the skeletal muscular system, circulatory system, lymphatic system"; "rather complete, so maybe it's even wrong to call it V1, but more just what we're working towards"; "I want things to look realistic before we stop working on them"; the mitral valve was "sort of a one-off interest", but "I also want the detail of the mitral valve everywhere"; it may take long; it has to work on phones and be accurate; "Cheaper just means in terms of like token spend."
- **Decision.** Own geometry stays, so that nothing has to change if a licence or its terms change. Public structures such as the Protein Data Bank may be a **guide**: measured and compared with, never shipped, committed or traced.
- **Decision.** "Yes, take the Alzheimer layer off the site now." Done with one switch, `diseases.js`; data, levels and code stay.
- **Decision.** Asked to approve the order, the owner: "yes, put the new order on main too". It is: the order of blocks in the plan (room in the body, guide tool, skeleton, organs, vessels and lymph, muscles, then the inside of each organ), and that the skin's realism loop no longer goes in front of the organs.
- **Decision.** Haiku is used where the work is simple enough: "update the plan to make it more likely that haiku will be used when appropriate" (the owner did not want a Haiku and Sonnet comparison run first). Every step plan names its model, and generators come with a row check so that Haiku can fill the tables.
- **Where.** `plans/PLAN-v1.md` (rewritten), `plans/whole-body/realism-loop.md`, `docs/REALISM.md`, `tracker.json`.
