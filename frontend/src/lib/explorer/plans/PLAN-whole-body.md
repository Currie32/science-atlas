# Plan: the whole body as the top level (phase 6)

Status: **agreed with the owner, 11 December 2026** (answers below). Tracker item `p6`. Builds on `PLAN-free-exploration.md` section D (the design) and `PLAN-v1.md` phase 1 ("Whole-body root"). Where the two differ, v1 (8 December) wins: every major organ gets a simple but real-looking outer shape now, replaced as each slice is built.

## Goal
Open `#body` and see an adult body at true size, which you can fly round: a translucent skin, the brain inside the head at its true place, the spinal cord, and every major organ where it belongs. Zoom into the head and press the chip to reach today's brain level, which looks like the same brain. Every existing link (`#brain`, `#hippocampus`, ...) keeps working. The page still opens on the brain until you decide otherwise (question 2).

## Decisions taken from the earlier plans
- **Frame:** the brain's axes. y up, the front of the body toward −x, the body's left toward +z (the brain is seen from the left). So the brain anchor needs no rotation. 1 unit = 1 cm; `VIEWS.body = view(..., 0.01)`; the body is about 175 cm tall.
- **Baked package** `levels/body/` (anchor, bake, runtime), at or under 400 KB, like the other packages. The outline is a signed distance field, meshed with `kit/sdf.js` (`sdfGeometry`).
- **Own geometry only**, every proportion sourced (`sources.json`, checked against Crossref). No scanned bodies, no BodyParts3D.
- **Consistency:** the body draws the brain from the same generator as the brain level (extracted to `kit/brain.js`), at low detail, plus its mirror image for the right hemisphere. On arrival in `brain`, the right hemisphere and the skin fade out, so the cut is shown happening. A test checks that the brain level's vertices, moved into body units, lie on the body's brain.
- **Levels change only by a button** (chip or Up), as everywhere.

## Realism
- The skin must read as a real person's body, not a mannequin made of capsules: the outline is a smooth union of shaped pieces (skull and face, neck, ribcage and abdomen, pelvis, limbs with muscle bulges at the shoulders, upper arms, thighs and calves), with sourced lengths and widths. Translucent, with a soft rim light, the way anatomy atlases show it.
- Organs: each a hand-shaped signed distance field with its sourced size and position (lungs with their lobes and the heart's notch, the heart turned left and forward, the liver's wedge under the right diaphragm, the stomach's J, the kidneys at T12 to L3, the coiled small intestine framed by the colon, the spleen, the pancreas, the bladder). No capsules or spheres standing in for organs. Colours from real tissue.
- **Realistic from the first build** (owner, 14 Dec 2026; [REALISM.md](../docs/REALISM.md) "Realistic from the first build"): every organ step (6e, 6f and later) must read as the real organ at its first merge: real shape, real tissue colour and surface, sourced size. If a step cannot reach that in one turn, split it and keep the organ detached until it does. The body (`p6-s3`) and the brain (`brain-realism`) are brought up to the bar before the organs go in.
- Review by eye against anatomy references at every step (the main session looks at the shots), and the owner's look at the step-6c shots before the organs go in.

## Steps (one subagent each, about an hour; each has its own step plan in `plans/whole-body/`, written when the step is next)

| Step | What | Needs | Acceptance |
|---|---|---|---|
| 6-0 | **The brain at its real width** (owner, 11 Dec). Widen the brain level's hemisphere to real proportions; move the hippocampus anchor with it. | — | width within the source; hippocampus inside and the zoom lands on it; label checker on brain and hippocampus |
| 6a | **Body proportions and outline (pure).** `kit/body.js`: segment lengths and widths from sourced anthropometry (stature, head, neck, trunk, limbs, as fractions of height), the outline's signed distance, the head frame (where the brain sits: its centre, in body units, from sourced skull and brain measures). `src/knowledge/parts/body.json` with the sources. No drawing, no place. | — | unit tests: total height 175 cm ± 1; head height and shoulder width within the sources' ranges; the brain box fits inside the skull with the sourced gap; deterministic |
| 6b | **Extract the brain generator.** Move the hemisphere build from `places/brain.js` into `kit/brain.js` with no change to the picture (like k1 to k4: a strict snapshot first, then the move). | 6-0 | snapshot byte-equal; brain step shots against the baseline within control plus 0.3 points; brain pins unchanged |
| 6c1 | **The body level package, detached** (`plans/whole-body/6c1-body-package.md`). The figures table moves to `src/knowledge/figures/body.json`; the brain box in `kit/body.js` becomes the built brain's extent, with `brainAnchor`; `levels/body/` package: translucent skin, both hemispheres at low detail (the right one a runtime mirror), the spinal cord to L1/L2; place `body` with `detached: true`; `VIEWS.body`. | 6a, 6b, 6-0b | package ≤ 400 KB; same bytes twice; brain inside the skin; cord meets the brainstem; the coincidence test (brain level on the body's brain within 1 mm); shots of `#body` looked at; label checker on `body` |
| 6c2 | **The body becomes the root** (`plans/whole-body/6c2-body-root.md`). `brain` gets `parent: 'body'` and its anchor; the body loses `detached`; `places.test.js` root = body; `docs/PLACES.md`, `docs/SCALES.md`. The default start stays `brain` (changed by step perf-2, owner 24 December 2026: the site opens on the body). (The ContextMap covers the neuron levels only: nothing to change there.) | 6c1 | every hash works; one root; brain picture and pins unchanged; zoom frames body → brain looked at; label checker on `brain` and `body` |
| 6d | **Arrival in the brain.** The right hemisphere and the skin fade out as you arrive in `brain` (and back in going up), so the cut shows happening. | 6c | zoom frames both ways looked at; no change to the brain's own shots |
| 6s1, 6s2 | **Realistic skin** (owner, 14 Dec: "Yes make it more realistic"): head, face, ear, neck, shoulders, trunk (6s1); hands and feet, one 0.25 cm closed mesh (6s2). Done. | 6c | shots looked at; breadths within 1 cm of ANSUR |
| 6s3 | **Skin contrast and inner overlaps** (tracker `p6-s3`): only the nearest skin surface drawn, the skin stands off the ground; list of what still looks wrong in the tracker item. | 6s2 | shots looked at |
| 6e | **Chest organs.** Lungs (lobes, fissures, the cardiac notch), the heart in the pericardium, the great vessels' stumps, the diaphragm. Each its own `levels/body/organs/<organ>.js`, all sourced. | 6c | sizes and positions within sources; nothing pokes through the skin or another organ (a sampled overlap test); shots looked at |
| 6f | **Abdomen and pelvis organs.** Liver, stomach, spleen, pancreas, kidneys, small intestine (coiled, our own path), colon, bladder. | 6e | as 6e |
| 6g | **Labels, text and cards for the body level**: what you see, the organ names (no deeper level yet except the brain), sources. Then a deploy. | 6f | label checker at both sizes; `check:explorer` after the merge; deployed and `check-places-load` passes |

6-0 and 6a touch different files and run in parallel; 6b follows 6-0 (both touch `places/brain.js`). 6c is split in two (13 Dec): 6c1 builds the package detached, 6c2 hangs the brain under it. 6e and 6f can overlap once 6c2 is merged.

## Numbers checked (11 December 2026)
- Brain level (`places/brain.js`): 1 unit = 1.25 cm; hemisphere half-axes A = 6.0, B = 3.45, Cz = 3.0 units; built extent about 15.6 × 11.3 × 3.9 cm (the place's own comment). A real adult hemisphere is about 16 to 17 cm long and about 7 cm wide, so **today's brain is about half as wide as a real one** (question 1).
- `VIEWS.brain` is `view([0.3, 0.6, 17], [0.3, -0.5, 0], 0.0125)`; the engine's default start is `brain` (`engine.js` line 524).
- `kit/sdf.js` has `sdfGeometry(sd, min, max, cell)` and `tubeSd`; at 1 cm cells a 175 × 50 × 30 cm box is about 260 k cells, fine for a bake.
- `sources.json` has no anthropometry source yet (only `ding-van-hoesen-2015` for the brain); 6a adds them, verified against Crossref.

## The owner's answers (11 December 2026)
1. **Brain width:** widen the brain level to real proportions first (step 6-0).
2. **Default start:** switch the page to open on the whole body after 6g.
3. **Organs:** every major organ gets its outer shape now (6e, 6f), replaced as each slice is built.
