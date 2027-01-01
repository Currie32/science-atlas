# Loose ends

Every known small fault, open question and untested corner in one list. A handoff changes this file (adds what it found, removes what it closed, in the same commit) and names only those changes; it never says "the older loose ends still stand" and never sends the reader to older handoffs. The run's last step ([RUN.md](RUN.md), run rule 4) updates it.

Not here: realism faults of the body (they are in [plans/whole-body/realism-loop.md](../plans/whole-body/realism-loop.md), "Known faults"), the roadmap (`tracker.json`) and owner questions (`tracker.json` `questions`).

Format: what; where; since when (date, step); what would close it. Keep each entry within three lines. Longer history of an entry, and watches with nothing to do, are in [archive/LOOSE-ENDS.md](archive/LOOSE-ENDS.md).

## Infra
- Chrome never answers when `TMPDIR` holds a `..` ("Cannot read ... 'webSocketDebuggerUrl'"): use the absolute path (23 Dec). Closes when `openChrome` (`scripts/shoot-steps.mjs`) resolves it or says Chrome did not start.
- `check-explorer-bounds.mjs`: "wheel out ... OUTSIDE after release" fails for the brain (159 units against 3.4; 14 to 22 Dec, h8). Closes with a small step (soft wheel-out limit).
- `shoot-zoom.mjs` stalls brain to hippocampus under software rendering, `brain 0 ..` gave 600 identical frames; `shoot-anchor-zoom` follows the neuron chain only (13, 14 Dec). Closes with a tour of the pair or a note that it cannot be shot here.
- Heavy work in parallel slows vitest (17 to 24 Dec). The files of `kit/body/*.test.js` have a 60 s limit. If a test of another file times out under load, give it the same limit, never a skip.
- The start hook's "newest handoff" goes by file time and names an old one on a fresh clone: go by the date in the name (24 Dec). Closes by sorting on it (`scripts/hooks/session-start.mjs`, line 84).
- The Stop hook asks to push `main` while a merge is still unchecked (15 Dec). Closes with the hook checking the run's state (`scripts/hooks/`).
- Scheduled runs that vanish: a 47-hour gap (15 to 17 Dec, never traced). Both runs of 30 Dec stopped on the plan's usage limits (the 5-hour one at 11:02 UTC, the weekly one at 20:31), so nothing released the lock; their pushed branches were finished on 31 Dec. Closes when a run checks how much is left before it starts a step.
- A bake in the main checkout deletes the old package folder that a step's worktree links to, and breaks that worktree (24 Dec; again 27 Dec, all 17 at once in the middle of mob-7's checks). Until fixed: bake in main only when no worktree is open, or copy the old folders into the worktree first. Closes when `writeLevel` (`levels/bake.js`) keeps a folder that a worktree links to, or `new-step.sh` copies.
- "Inside a neuron", phone setting, clicked at the first frame of "A whole neuron": still "Loading", there in 4.0 to 4.4 s (5.4 to 5.7 before perf-8); 3 of 20 runs had a block of 2.1 to 2.3 s, a shader compiled in the first transition frame (26 Dec, software rendering; no real phone tried). Closes with step 5 of `plans/performance/instant-levels.md` or a look on a phone.
- The outside of the neuron is sent twice (since perf-16 at most 0.46 MB, the whole file of `neuron`), in the packages of `neuron` and `neuronCell` (26 Dec, perf-8). Closes if a package can use another's meshes.
- "The nucleosome", after the visitor has moved: 40 of about 600 copies a fresh arrival would draw can be missing (two tiles about 79 nm away), because a tile is thrown out only for one nearer by more than half a tile; the edge of the drawn chain is uneven by up to 20 nm (27 Dec, mob-6; hardly seen in a close view). Closes with room for more copies, or a choice made afresh at rest.
- "The nucleosome", arrival, phone setting: one run in three had a frame of 105 ms (six tiles and 34 copies filled in one frame; 27 Dec, mob-6). Closes with fewer copies filled in a frame that takes tiles.
- "The nucleosome" sends about 105 MB of instance buffers to the graphics chip in its first frame (all the room, not what is used), and three.js works out a bounding sphere of each sphere set there (0.1 s) (28 Dec, mob-9). Closes with buffers sized to what is used and a cheaper sphere that is the same.
- Loading ahead: a download under way for a level that is no longer a neighbour is not stopped, so the next one waits for it (27 Dec, perf-13; moves load their own level at once). Closes with an abort in `levels/loader.js`.
- The first ray's trees come from a worker (perf-14, 27 Dec); the phone setting slows the page's thread but probably not workers, so on a real phone they come later than measured. Closes with one look on a phone.
- "Inside a neuron" opens by its link in 3.7 s on the phone setting (perf-17, 29 Dec; one run of three 4.02): shaders are compiled while the file loads, only for a level whose runtime exports `standIns()`, so far this one; moves inside the app still compile after the file is there. Not tried on a phone or a fast line. Closes with one look on a phone.
- Phone on its side (740x360): the boxes of `transport` overlap and the body's "Brain ›" lies under the buttons (27 Dec, mob-7, older than it). Closes by giving low screens the phone's grid too.
- In a tour at 360 px wide, a Layer bar of two rows covers the top of the framed mitochondrion; "Up to ..." stays on screen when a tour is started at the edge, and reads "Up to the inside the neuron" (27 Dec, mob-7, older than it). Closes with a small page step.
- "The nucleosome": the spot of its "DNA" button is outside the default view at every size, so there is no way down on arrival (27 Dec, mob-7, older than it). Closes with a default view or an anchor that shows it.
- "CA1 neurons" on a phone has no "capillary" label any more: its target is hidden from the farther default view (27 Dec, mob-7). Closes with another target point for it.
- `npm run tracker:step -- <id> live` refuses an item of the queue ("not in now"), so a big item whose steps are all done has to be moved by hand (27 Dec, `instant-levels`). Closes in `scripts/tracker-step.mjs`.
- `renderer.info.memory.geometries` goes 29, 111, 183 over two walks through all levels while the buffers stay at about 6 MB (26 Dec, mob-3; holder not looked for). Closes by finding it, or showing they are empty.
- From a rested synapse to the action potential, phone setting with drawing (software): the first visit arrives in 3.0 to 3.3 s against 2.1 to 2.2 s before perf-11, one block of 2.5 to 2.9 s; with nothing drawn 0.67 against 1.5 s (26 Dec). Thought to be the first frame that draws both levels, no longer skipped; not proved. Closes with a profile or a look on a phone.
- `docs/CHECKS.md` 7b's table still names `places/synapse.js` (its counts are of 9 Dec) (26 Dec, perf-10). Closes with the next change to that table.
- From a rested synapse up to the dendrite, phone setting: a block of about 1.4 s remains (1.5 before perf-9; 26 Dec, not profiled; software rendering). Closes with a profile.
- On a phone, the closest tour view of `synapse` shows a label on a plain pink wall, and that of `actionPotential` only a few small blobs (26 Dec, mob-1; seen in still pictures, not in a played tour). Closes by playing both tours at phone size.
- The first picture of the body (perf-5, 25 Dec) was seen in Chrome only: Safari 16 and Firefox 110 have the CSS it needs but were not tried, nor a real phone; a blocked `data.bin` was not tried either. Closes with one look on a phone.
- Phone size: `scripts/check-phone.mjs` (mob-7, 27 Dec, about 7 minutes) checks the page's boxes and zoom buttons on all levels; since mob-10 the full check runs it for the places of `--only`; the tours' labels are still checked at 1440x900 and 1100x820 only. The phone rotate fix was not tried on a real phone (14 Dec).
- The timed level limits (`check-level-limits.mjs`, 28 Dec, mob-10): on a busy machine the scaled times come out up to 36 % low, so a slowdown can hide there; not tried on a machine with a slower processor. Closes with a look at the figures if such a machine turns up.
- Two sibling steps adding the same new `sources.json` id make a duplicate key that git merges silently (24 Dec, `beer-2001`). Closes with a repeated-key check in `npm run knowledge`.
- `fetch-references.mjs` is slow (about a minute an entry, one call per id can run side by side) and asks for an article's XML again for every entry; PMC4841054 gets a 500 after a minute (22, 24 Dec). Closes by keeping the XML per article within a run.
- A dev server with a two-hour limit can end in the middle of the full check, whose browser steps then fail in 1 s ("nothing answers"; 29 Dec). Again 1 Jan, in the middle of two steps. Start a fresh server just before the full check, in the same command, which stops it after and rerun only those steps (`--skip=`). Closes if `check-explorer.mjs` tests the server at the start and serves its own when there is none.
- `ContextMap.jsx` covers the neuron levels only (13 Dec). Closes when the owner wants the body in it.
- Paper figures from the cloud: PMC pages captcha, `europepmc.org` and `doi.org` are refused, no open-data images for author manuscripts (20 Dec, 6s33). The EBI/eutils XML and `pmc-oa-opendata` route works. Closes if an author-manuscript route is found.

## Shots
- The solid look (`SOLID=1`) is a dark orange-brown with dark patches on the face (light on small hollows of a dark colour, 6s50, 24 Dec). For reviews only. Closes with a lighter colour or softer light in `shoot-body.mjs`, or never.
- `shoot-body.mjs` leaves a late picture blank now and then even after two retakes (24 Dec, `hand`, `kneeback`): since 6s52 a retake moves the camera and back, untested because no blank came since. Closes at the first blank that a retake repairs.
- In "Inside a neuron" and other places without a `nearest()` of their own, a thin thing in front of the camera and off its five rays can still be cut away when the camera's target is far behind it (25 Dec, near-1; not seen in any tour step). Closes by giving that place a `nearest()` as `places/neuron.js` has.
- The label checker fails on `mitochondrion`, Alzheimer's step 1, at 1100x820: two labels' targets are covered (25 Dec; the same two on 26 Dec, `5079ecea`). Closes with a small label step.
- The label checker fails on `nucleus`, Alzheimer's layer, steps 1, 2 and 4, at 1100x820: 14 problems (26 Dec, two runs; the same 14 on `26ac9347`). The longer text leaves the 3D view a strip about 170 px high and the panels cover the labels. Closes with a text panel that scrolls or keeps a least height for the view.
- At 1100x820 "All places" lies on the Look or Layer bar where the bar is long (`mitochondrion`, `neuronCell`; both sit at top 52 px between 701 and 1250 px; 27 Dec, mob-7, older than it). Closes by giving that range the phone's grid (`pages/BodyExplorer.jsx`).
- `grid ba` squashes the shots by about 4 % (its cells assume 1100x820, `shoot-body.mjs` gives 736x572; 24 Dec, ctx-3). Closes by taking the cell's shape from the shot (`scripts/compare-references.mjs`).


## Tests
- Thin margins: 6s24's hand back, 6s22's profile notch, chest breadth (0.84 of 1 cm), 6s21's gap windows, bizygomatic breadth (0.46 of 1.0 cm) (18 Dec on). Each closes when the shape has margin or the limit is argued.
- The fifth toe cannot curl under the fourth: the five-runs toe test caps its turn at 0.5 cm (`kit/body/foot.test.js`; 18 Dec, 6s17). Closes by relaxing that test with a reason in the toe step.
- 6s26 loosened the visible globe width limit (over 1.7 cm, was 2.0; measures 2.08) and `levels/body/runtime.js` tolerates a package with no `extra.eye` (19 Dec). Closes by restoring 2.0 or arguing 1.7, and requiring `extra.eye`.

## Levels under the brain
- "Dendrite" looks like a model, not tissue: smooth lathe-shaped spines all alike, egg-shaped boutons, a plain tube, nothing round them; and its spines are not those of the neuron above it (26 Dec, seen at perf-9, older than it). A realism fault. Closes with a step that draws it from `kit/pyramidal.js` with shapes as in EM reconstructions (`p5b`, `plans/PLAN-free-exploration.md`).
- "Synapse" looks like a model, not tissue: a lathe-shaped bouton with a hard corner, a spine like a goblet, a plain skirt for the astrocyte, a box-like mitochondrion whose crista plates poke through its wall, nothing round them (26 Dec, seen at perf-10, older than it). A realism fault. Closes with the same kind of step as the dendrite's.
- "Synapse", close up: the actin filaments pass behind the neck's inner wall and look cut into pointed pieces, and an end of the astrocyte's rim sticks out at its tip (26 Dec, perf-10, older than it). Closes with that step.
- "Action potential", tour step "rise": at its start the close-up shows one shut channel as separate angular lumps on a plain wall, no ions (26 Dec, perf-11, older than it). A realism fault. Closes with a channel whose parts join and a start of the step where ions are seen.
- "Inside a neuron": microtubules and neurofilaments in the branches run straight through the mitochondria (26 Dec, seen close up at perf-8, older than it; `kit/cell/organelles/filaments.js` keeps clear of nothing there). A realism fault. Closes with a step that bends or places them round the mitochondria; the children `transport` and `mitochondrion` hang on these positions.
- "AMPA receptor": the place's text says "movements, glutamate and ions are enlarged so they show", but they are drawn at true size; `SPEC.md` 6c says "glutamate (1.8x) and ions (3x)" (26 Dec, perf-7, older than it). Closes with a text fix in `levels/ampa/bake.js` and `SPEC.md`.
- "Cell membrane": the water molecules jump in orientation when the loop restarts (`kr * 0.7` and `kr * 1.3` in `levels/membrane/runtime.js` are not whole turns; read in the code, 26 Dec, perf-7, older than it). Closes with whole numbers of turns.

- "Hippocampus", the slice: at 1100x820 a cell is about 9 px, so its nucleus barely shows; the painted face is soft when magnified; the specks of the moist look can read as dust very close up (29 Dec, hr-2; the join with the gyrus is right since hr-3). Closes with a look on a large screen.
- "Hippocampus", the whole organ (1 Jan, hr-5): close from the inner side the three long arteries cross the gyrus as plain stripes, their fine branches very faint; where the fimbria lifts off the head it is a wide flat ribbon; the tail's cap and the head's front are smooth and plain; a very short ridge low on the front; the picture is soft nearer than about 5 mm. How far apart the vessel trees stand is our estimate. Closes with a small step, or never.
- "Hippocampus", step 1 draws 51 calls (45 is the limit of the default view, which the check measures; older than hr-5; 1 Jan). Closes by joining meshes of the solid, or measuring step 1 too.
- "Hippocampus": the strata of the subiculum, CA2, CA3 and the cortex have no measured source; the slice was never held against a published section (picture hosts are blocked here; 29 Dec, hr-1). Closes with sources and a look at real sections.

- "The mitral valve", nearer than 25 mm the camera is kept off, because there a ragged line shows where a cord's end meets the leaflet, with flat facets on the thick cords, roots and muscles (29 Dec, mv-1d). Closes with `mv-5` (`plans/heart/PLAN-mitral-valve.md`), which lowers `KEEP` in `levels/mitralValve/keepOff.js`.
- "The mitral valve", at 25 mm and more: the cords' ends on the leaflet are broad smooth tongues, less finely split than real ones; the roots on one muscle head overlap with small nubs; a streaked wet highlight at each commissure from above (29 Dec); the wall's ridges are smooth rods close up; even fine dashes on the cut face near the outer skin; never held beside a photograph (31 Dec, mv-2). Closes with `mv-5`.
- "The mitral valve": its bake takes about 45 s (17 s before mv-2), which every full bake, check and deploy pays (31 Dec; all 18 levels: 164 s). Closes with a coarser first pass or a cache, if it ever hurts.

## Body and data
- Flipped triangles and folded pairs appear at new places with every bake (2 to 5 flipped, 5 to 12 edge folds; 20, 21 Dec, 6s31, 6s32). The scan test gates them by region counts; the way out is in the mesh (`orient()` in `levels/body/skin.js`), not the shape.
- Field step of 0.1 to 0.18 cm under the chin and jaw at y 153.5 (15 Dec; not rechecked since 6s28 changed the under-chin). Closes with a face step that smooths the relief's cut there.
- A tiny dark notch at the top back of the dome in the `profile` shot (15 Dec, 6s6). Closes by a close shot of the dome's back and a fix or a "not there".
- `scripts/fit-head.mjs` does not give the committed `HEAD_SH` (first term 30.350 against 30.536; 24 Dec, ctx-1): `--write` today would change the head. Closes by finding what the committed fit used, before any head refit.
- The head is 0.2 cm wider than ANSUR (15.65 against 15.43; 20 Dec, 6s30): brain plus coverings make a floor of 15.56 cm. Closes with a source measuring skull, scalp and brain at the widest place on the same men.
- The CSF layer of 2 mm comes from a head model (another paper, `deng-2015`, uses 3 mm; 15 Dec, 6s6). Closes by a measured source.
- The cord's line (since 6s58 its own smooth curve, our estimate), the width places and the 3.7 cm vertebra spacing have no source (cord numbers from abstracts; 14 Dec, 6-0d). At its top the cord is narrower than the brainstem's cut end (0.8 against 1.15 cm from the side): a visible step (31 Dec). Closes by a full-text source and a short taper.
- The brain is 15 to 19 % short front to back and 18 to 27 % low against Lancaster 2007 (cerebrum; 14 Dec, 6-0c; full text unread). Closes after the owner or a realism review decides.
- `knowledge/parts/body.json` and the manifest legend still call the skin "almost clear"/"translucent" (it is opacity 0.42; 14 Dec). Closes with a text fix.
- On arrival in the brain, labels and panel switch only at the end of the fade; the hippocampus arrival still pops (its `arrive()` opens the cut) (14 Dec, arrival-fit). Close with the arrival step.
- The body panel's "You are looking at ..." and second paragraph overlap a little (14 Dec).
- "Learn more" on the cards goes to `/science#/part/...`, a page of the old site that this one does not have: it only reloads the explorer (1 Jan, older than it). Closes by hiding the button (`components/explorer/PartLinks.jsx`) or giving it a page.
- Camera (14, 15 Dec): a 300 px drag moves 218 px, a fast flick loses its excess to the 0.2 rad cap, big touch turns can leave the box, long swipes slide close to the brain. Closes with an owner decision.
- `wheel-speed` (tracker): the wheel's dolly depends on the point under the cursor.
- 6-0d's notch is subtle at the default zoom (raise its depth 0.35 or add a short dark tube; 14 Dec).
- The skin scan test misses a gentle ledge like 6s15's hips band (10 to 20 degrees per cm; 20 Dec, 6s31). Closes with a ledge measure on the field, or once the slivers are gone so `edge` can gate.
- "back of the armpit" is allowed in `levels/body/skin-scan.allow.json` (a real concave corner; 21 Dec, 6s32). Closes if a later step shapes the fold so the scan passes without it.
- The body simplifies at 1.2 mm with field normals (was 0.43 mm): the crown's outline from behind is a little polygonal close up (`headback`), and the scan does not measure outlines (21 Dec, 6s32). A vault tier may close it.
- Fingers: after 6s51 the scan still has 198 and 171 facets over the low limit (73 and 40 over the high), at tips and nail rims (24 Dec; 6s29 raised the widest-cleft limit to 0.9 cm). Closes with a fingertip step.
- The brainstem's surface details have no source figure; cranial nerve roots, superior cerebellar peduncles and the fourth ventricle are not drawn (22 Dec, 6s42). Closes with a sourced nerve-root step.
- 6s37's cerebellum test allows 0.45 into the lobes' rim and 0.6 beyond the cortex's side; not remeasured since 6s38 lifted the occipital underside (22 Dec). Closes by measuring and tightening.
- MNI space against the upright head: the atlas's axes are used as they are; the Frankfurt plane's tilt (about 5 degrees, by eye) is not applied (22 Dec). Closes by measuring it and deciding if the brain is pitched.
- 6s39 left one 26 degree facet at the back of the right shoulder (4.4, 140.0, -16.8; `axilla`); under four triangles, scan passes (22 Dec). Closes at the next skin step.
- Skin budget: 41,036 of 43,000 triangles (after 6s59), package 369,981 of 409,600 bytes; what binds is the phone limit, 161k of 162k drawn (31 Dec, after 6s57), so about 340 skin triangles are left. Closes with a cheaper brain or eyes in that view.
- 6s55: the sharpest turn at the inner back of the knee is 35.5 degrees per cm against its limit of 36; "the patellar tendon stands in front of the leg beside it" went from 1 to 0.35 cm, because only the two carves removed there reached 1 (29 Dec). Closes with a knee step that draws the tendon and the kneecap clearer.
- 6s52: the ankle's girth is 22.0 cm against the survey's 22.93, just inside the 1 cm test; more depth breaks the foot's heel test (24 Dec). Closes in a step that changes `leg.js` and `foot.js` together.
- 6s48: chest depth at the nipples 26.97 cm, on its limit (27.0); shoulder scan low counts rose a little, 5 flipped slivers at the left armpit top (23 Dec). Closes at the next shoulder or armpit step.
- The survey's own definitions of chest and waist breadths are unread (site refused by the network); built chest and waist near the tests' edge (23 Dec). Closes when read, or never.
- 6s46: the low cortex is fitted to a box in `kit/brain.js` (`DETAIL.low.box`) with the same numbers as `BRAIN_UNITS` in `kit/body/head.js` (23 Dec). A head refit must change both; closes with one shared constant.
- 6s47: the skin over the globe is 0.050 cm at its thinnest, on 6s45's limit (over 0.05); the inner corner and tear lake shapes have no source (23 Dec). Closes when a lid step gives the skin margin.
- 6s50's shader costs 10 to 25 % more frame time in software rendering; not measured on a GPU or phone (24 Dec). Closes with one look on a phone, or by baking the patches into vertex colours.

## Process
- `.claude/agents/explorer-step.md` names a fixed model version in its `Co-Authored-By` line; a worker may not change agent configuration (22 Dec). Closes when the owner agrees: use the harness's line, the present one only if there is none.
- `CLAUDE.md` asks for `effort: "medium"` on steps that touch only scripts or docs, but the Agent tool of the 24 Dec evening run had no effort setting, so ctx-2 and ctx-3 ran at the agent's own high effort. Closes with a second agent type at medium effort, if the owner wants it.
- Pull before every push; another session pushed to `main` during a run on 15 Dec.
