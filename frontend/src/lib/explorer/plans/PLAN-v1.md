# Plan: the complete atlas (rewritten 1 January 2027)

What we are working towards. It was "Body Explorer v1" (8 December 2026; the old text is in git history before this date). The owner, 1 January 2027: "I'd like V1 to be like rather complete, so maybe it's even wrong to call it V1, but more just what we're working towards." It sits above the topic plans and sets their order. Each step has its own plan in `plans/<topic>/<step>.md`, written when the step is next.

## 1. What it is (owner, 1 January 2027)
- **For the owner.** No date; as soon as it can be, but never by lowering the bar.
- **Complete:** every major organ, and the skeletal, muscular, circulatory and lymphatic systems. Each can be zoomed from the body to its tissue, cells, organelles and molecules. Healthy processes run everywhere.
- **The mitral valve's detail everywhere.** That level is the standard, not an exception. Things look real before we stop working on them. This replaces "quite realistic, not perfect" of 8 December.
- **Everything is our own geometry.** Nothing we ship depends on someone else's files or licence. Public structures and scans may be a guide (section 4).
- **Works on a phone**, and stays accurate there.
- **Cheaper means fewer tokens**, not less detail.
- Every fact is sourced; true size; levels change only by a button. Edges of a built patch are still allowed (no edges but the skin comes after this plan). Diseases are off the site.

Taken to be part of "every major organ", unless the owner says otherwise: brain, spinal cord and nerves, eye and ear, heart, lungs, liver and gallbladder, stomach, gut, pancreas, spleen, kidneys and bladder, the glands, the male reproductive organs (the body is a man), skin.

## 2. What the first month showed
- About 150 items went live from 9 December to 1 January. About 70 of them are the body's skin and the brain's surface; none is an organ inside the body.
- One valve took six build rounds and then five workers for most of its beat. Made one by one at that level, every part of the body would take years.
- So the saving has to come from **making many parts with one generator**, and from **fewer rounds for each part**, not from less detail.

## 3. The order
| # | Block | Why here |
|---|---|---|
| 1 | **The heart's beat** (`mv-3a`): live since 2 January. Its tour (`mv-3b`) and closer view (`mv-5`) wait for the heart slice. | done |
| 2 | **Room in the body.** Each system in its own package, loaded and drawn when it is looked at; a phone's own detail budget (`mob-4`). The body draws 161k of its 162k triangles now, so nothing more fits. | blocks everything inside the body |
| 3 | **The guide tool** (section 4) | fewer rounds for every part after it |
| 4 | **The skeleton** | everything hangs on it: organs sit in the ribcage, muscles run from bone to bone, vessels follow bones. The skin's open faults at the elbow, knee, shin, collarbone, shoulder blade and ankle are bones under skin: they are fixed from the real bone, once |
| 5 | **Chest, belly and pelvis organs**, outer shape and surface at the full bar | the body is whole |
| 6 | **Vessels and lymph**: one tree generator for arteries, veins, lymph vessels and nodes; the same one makes airways and nerves | two systems from one kit |
| 7 | **Muscles**: one generator (origin, insertion, belly, fibre direction, tendon), one table of muscles | a system from one kit |
| 8 | **Inside each organ**, one slice at a time: tissue, cells from the cell kit, one process down to molecules. Heart first (the valve is there), then blood and vessel wall, lungs, kidney, gut, liver, muscle and bone, lymph node, skin, glands, brain's support cells | |
| 9 | **The brain chain at the same bar**: CA1 tissue, dendrite, synapse (both read as models today), the small hippocampus faults | cells and membranes from the kits by then |
| 10 | **The last pass**: the whole body by eye at every level; cards complete; phone | |

**The body's skin** (`whole-body/realism-loop.md`) goes on, but not in front of blocks 2 to 7: a skin fault that a bone or a muscle causes waits for that bone or muscle. Others (face, hands, skin texture) are taken when a run has room beside its main step.

## 4. Public structures and scans as a guide (owner, 1 January 2027: "Can we use some of these, like the protein database, as a guide?" Yes)
- **Proteins: the Protein Data Bank.** Its files are CC0, which cannot be taken back later. We measure them (size, where domains and helices sit, angles, contacts) and check our shape against them. Cite the structure's paper.
- **Organs, bones, muscles:** published measurements first. HuBMAP's reference organs are CC BY (credit needed), so they are for looking and for checking a size, never for fitting a shape to.
- **Never shipped, committed, traced or meshed.** Files are fetched when needed into the git-ignored checks folder, like the body's photo references. Our generator makes the shape from numbers we write down with their source.
- **The tool** (`guide-1`): give it a structure id and one of our molecules; it prints our size, domain positions and outline against the measured ones, and makes one picture of both side by side. A worker improves the numbers before it opens a picture. From the cloud, files come from PDBe (`www.ebi.ac.uk/pdbe/entry-files/download/`; checked 1 January 2027; `files.rcsb.org` is refused).

## 5. How it gets cheaper in tokens
1. **Tables, not one-off code.** Bones, muscles, vessels, nerves and cells are rows of sourced numbers fed to one generator each. A new muscle is a row, not a step. Left and right are mirrored.
2. **Build the generator once to the full bar** on two or three hard examples (a long bone, a vertebra, a skull bone), then make the rest in batches by region, one worker a batch.
3. **Shared surfaces:** bone, muscle fibre, fat, vessel wall, wet lining. Made once (start from the valve's), used by every organ.
4. **Numbers before pictures:** a part's sizes, overlaps and outline are checked by a script before anyone looks. Pictures are for what numbers cannot say.
5. **Write the whole fault list after round one**, and fix it in one second round. A third round needs a fault seen from the views a visitor gets; what is left goes to the part's fault list and comes back with the next step that touches it. It is not called done until that list is empty.
6. **One worker, one part, one context** (about 200k tokens): a step that needs more is split before it starts.
7. **Use the cell kit** for every new cell. It has been ready since 11 December and only its test cell uses it.
8. **Haiku where the work is simple enough** (owner, 1 January 2027). Every step plan names its model, and the coordinator cuts a step so that its simple part can go to Haiku by itself:
   - **Haiku:** filling a table's rows from sources the plan names, once the generator and its checks exist; running a batch of parts through a finished generator; first drafts of cards and labels from sourced facts; simple tests; docs, tracker and small script fixes.
   - **Sonnet:** generators, surfaces, motion, shaders, engine and phone work; choosing between sources; any fault of the kind "this does not look real".
   - **Haiku's rows are safe only behind checks:** a script tests each row (the source is in `sources.json`, the number is in a set range, the part fits its neighbours) before it counts as done. So the step that builds a generator also writes that row check, and one finished row as the example.
   - Haiku stops and reports when a source is missing or two disagree, or when a check fails twice. Sonnet takes that row, not the whole batch.
9. **Measure it:** each handoff gives the workers' cache-written tokens for each finished part, so we see if this works. Start: about 1.45 M for two steps and most of a third (1 January).

## 6. Size
Not known yet, and not guessed here: the old estimate (115 to 160 steps) was for less, at a lower bar. Count again from real numbers after the skeleton (block 4) and after the heart slice (first of block 8).

## 7. After this plan
No edges except the skin; zoom into any single cell, mitochondrion or nucleosome; disease layers; journeys; "ask a question".
