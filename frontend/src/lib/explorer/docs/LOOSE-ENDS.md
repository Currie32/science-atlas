# Loose ends

Every known small fault, open question and untested corner in one list. A handoff changes this file (adds what it found, removes what it closed, in the same commit) and names only those changes; it never says "the older loose ends still stand" and never sends the reader to older handoffs. The run's last step (CLOUD.md, run rule 4) updates it.

Not here: realism faults of the body (they are in [plans/whole-body/realism-loop.md](../plans/whole-body/realism-loop.md), "Known faults"), the roadmap (`tracker.json`) and owner questions (`tracker.json` `questions`).

Format: what; where; since when (date, step); what would close it. Checked against `main` on 20 Dec 2026 (step h6), which also closed: the shallow clone and the missing `checks/logs` folder (start hook), the relative `<outDir>` of `shoot-body.mjs`, its blank shots (retaken now), `HIDEBRAIN`'s glow, the two bizygomatic tests (one now), CHECKS.md's baseline paragraph, the skin-cell-size wording (SPEC and docs no longer say 0.5 cm), SCALES.md's brain span (no stale figure left), the hippocampus-scale note (now in SCALES.md), and (coordinator, 20 Dec) the laptop home paths in ten older plans (now `<repo>`).

## Infra
- A dev server started with `npx vite ... &` is stopped by vite's own PID, not the `npx` wrapper's (find it with `lsof -iTCP:<port> -sTCP:LISTEN`); the wrapper's PID leaves vite running. Since 15 Dec (15d). Closes with one line in `docs/WORKFLOW.md` ("headless runs").
- The main dev server's background job is cut by the harness's 30-minute default; start it with a longer `timeout` when a worker needs it. Since 18 Dec. Closes with a line in `docs/CLOUD.md` or a `timeout` in the start line.
- Headless Chrome as root: a worker said in 15d it needed `--no-sandbox` and a short `TMPDIR`. Not reproduced on 20 Dec (h6: `shoot-body.mjs` ran as root with `TMPDIR=<checks>/chrome-tmp` and no `--no-sandbox`). Close it if no worker hits it again; if one does, add the flag in `shoot-steps.mjs` `openChrome` (line 36).
- `shoot-steps.mjs shoot` on port 5231 failed with "reading 'timeline'" when the main dev server was not running (6s16, 18 Dec). Probably that cause; not traced. Closes with a clear message from the script when the URL does not answer.
- `check-explorer-labels.mjs` defaults to port 5231 and fails with "reading 'goTo'" when nothing runs there (14 Dec). Closes with a message that says "nothing on <port>".
- `check-explorer-bounds.mjs`: "wheel out ... OUTSIDE after release" fails for body and brain (seen 14 and 15 Dec; not rerun on 20 Dec), and "never reached the place" fails with two places in one call (15 Dec, the navigate-then-reload bug the drag script had). Closes with a small step (soft wheel-out limit; one load per place).
- `check:explorer`'s label step "hung 4.5 h" on hippocampus once (12 Dec) although each place's label run is killed after 2400 s. Cause not found. Closes if it never happens again, or by finding the kill that failed.
- `shoot-zoom.mjs` stalls on brain to hippocampus under software rendering (13 Dec; 14 frames in 25 min, then landed); `shoot-zoom brain 0 ..` produced 600 identical frames (Up did not run, 14 Dec); `shoot-anchor-zoom` follows the neuron chain only. Closes with a tour of the pair or a note that it cannot be shot here.
- Heavy work in parallel slows vitest: with a worker scanning, the full check's body tests timed out (17 Dec); the two slow ones have 60 s timeouts. If another times out under load, give it the same limit, never a skip.
- The Stop hook asks to push `main` while a merge is still unchecked (15 Dec). Closes with the hook checking the run's state (`scripts/hooks/`).
- The 47-hour gap in scheduled runs (15 to 17 Dec) was never traced. Closes by reading the scheduler's history, or by one more gap with a cause.
- The `~/.local/bin` fallback for the `gtimeout` link may not be on PATH when `/usr/local/bin` is not writable (13 Dec); untested in a real session.
- `/tracker` (no slash) redirect is untested on the live host; `firebase.json` rewrites exclude `tracker` (13 Dec). Closes with one `curl -I` after a deploy.
- Phone size: the label checker runs 1440x900 and 1100x820 only; on a phone the body's labels were not checked (14 Dec); phone rotate fix untried on a real phone (14 Dec).
- `ContextMap.jsx` covers the neuron levels only (13 Dec). Closes when the owner wants the body in it.
- Adding to `sources.json` re-bakes every level (identical output, 14 Dec); the docs say "bake only what you touch". Closes with a line in `docs/WORKFLOW.md` or a per-source input hash.
- Paper figures from the cloud: `pmc.ncbi.nlm.nih.gov` (and its `/bin/` images) answers with a captcha page, `europepmc.org` and `doi.org` are refused by the proxy, and the PMC open-data bucket has no images for author manuscripts (PMC4293313, the average-face seed, dropped). Europe PMC's REST search gave 503 all of 20 Dec. Since 20 Dec (6s33). Closes if a route to author-manuscript figures is found; the open-access route (EBI or eutils XML, `pmc-oa-opendata.s3.amazonaws.com`) works.

## Shots
- `plans/whole-body/realism-loop.md` line 53 still says `HIDEBRAIN` leaves its glow and edge above the brows. Since h6 (20 Dec) it hides the glow. Closes at the next review (it rewrites that caution).
- Blank shots (about 1 in 100, 9 KB) are now retaken by `shoot-body.mjs`; `shoot-steps.mjs` and the other shoot scripts do not do it yet. Closes by moving the check into a shared helper.
- The solid look (`SOLID=1`) is a dark orange-brown, not the skin's colour, and the face shows dark mottled patches in it that the see-through look does not (h6 `after-solid/h6-face.png`, 6s33 compares). Since 20 Dec (6s33). Closes when a step finds whether it is the opaque material's lighting or the skin's own shading (the flipped triangles above the brows are one candidate).

## Tests
- 6s34 loosened `kit/brain.test.js`'s high-detail lobe-border tolerance from 1e-4 to 5e-3 units (0.06 mm: one occipital vertex 0.03 mm past the temporal border, a cut triangle's chord) and regenerated `places/__snapshots__/brain.json` (20 Dec). Closes if a later brain step brings the border back under 1e-4.
- Thin margins: 6s24's hand back (23.5 against 25 degrees per cm; 10.3 against 12), 6s22's profile notch (0.109 against 0.12), the chest breadth 0.84 cm from its 1 cm limit, 6s21's gap windows (0.12 against 0.1), the bizygomatic breadth (14.72 cm against 14.26, 0.46 cm; limit 1.0 cm). Since 18 Dec. Each closes when the shape it guards has margin or the limit is argued.
- The fifth toe cannot curl under the fourth while the five-runs toe test caps its turn at 0.5 cm (`kit/body.test.js` near line 286). Since 18 Dec (6s17). Closes by relaxing that test with a reason in the step that curls the toe.
- 6s26 loosened one bound (the visible globe width over 1.7 cm, was 2.0; measures 2.08) and `levels/body/runtime.js` tolerates a package with no `extra.eye`. Since 19 Dec. Closes by restoring 2.0 or arguing 1.7, and by requiring `extra.eye`.
- 6s28 raised the Adam's apple footprint limit from 3.8 to 4.5 cm and moved the height it uses to the ridge's peak (19 Dec). Closes if the apple is reshaped.
- Future head, ear or crotch changes can reopen non-manifold edges at 0.25 cm; the closed-mesh test says so (6s2). Not a fault, a watch.

## Body and data
- Flipped triangles (counted on 20 Dec, step h6, on the skin of `main` at `2cb84ab`, body package `body.c14e497c1a`): 17 of 39,125 triangles have a normal against the field's normal at their centre; 5 of them clearly (cosine under -0.5): at (x, y, z) cm (-0.6, 36.3, 11.6) a calf, (3.2, 93.7, -31.8) and (0.1, 93.9, 27.4) the two forearms near the wrist (0.24 and 0.10 cm2), (-7.5, 171.9, 3.5) the forehead (0.30 cm2, cosine -1.0, the largest), (0.1, 75.8, 35.3) the hand. Earlier (15 Dec, 6s8) about 5 were in the upper body and were thought fixed by 6s10; they are not the same ones. Closes by `orient()` in `levels/body/skin.js` (and a test that counts none under -0.5). Method: `skinMesh(bodyFrame())`, triangle normal against the field's gradient at the centre. Since 6s31 (20 Dec) the skin scan counts them by area (`flipped` over 1.5 mm2) with folded triangle pairs (`edge` 150 to 178 degrees): 4 to 9 of each appear at new places in every bake (a 0.005 cm grid shift moves them), so the scan's test gates them only by region counts; the way out is in the mesh (6s32), not the shape.
- Field step of 0.1 to 0.18 cm under the chin and jaw at y 153.5 (6s10's scan, 15 Dec). Closes with a face step that smooths the relief's cut there (not rechecked on 20 Dec; 6s28 changed the under-chin).
- A tiny dark notch at the top back of the dome in the `profile` shot, not traced (6s6, 15 Dec). Closes by a close shot of the dome's back and a fix or a "not there".
- `figures/body.json`: `waistBreadth` 32.64 is larger than `chestBreadth` 28.94; the survey's definitions are not in the repo (unverified reading: waist at the navel or iliac level). Since 15 Dec. Closes by finding the column definitions in the survey's documentation, or a note in the figure.
- The head is 0.2 cm wider than ANSUR (skin 15.65 against 15.43, step 6s30 part 2, 20 Dec): the sourced brain (12.8 cm, 6s34) and the coverings at the side (scalp 0.553 + bone 0.56 + CSF 0.2, blended with the temporal figure just under the middle) make a floor of 15.56 cm that the skull cannot go under; no euryon source (skull, scalp and brain at the widest place on the same men) found. Closes by such a source.
- The CSF layer of 2 mm comes from a head model, not a measurement; another paper (`deng-2015`) uses 3 mm (6s6, 15 Dec). Closes by a measured source.
- The cord's depth under the skin, the place of each width and the vertebra spacing (3.7 cm) are drawn without a source; the cord numbers came from abstracts (6-0d, 14 Dec). Closes by a full-text source.
- The brain's size against Lancaster 2007: 15 to 19 % short front to back and 18 to 27 % low, measured against the cerebrum (6-0c, 14 Dec; the tracker's earlier 9 to 13 % was wrong); whether the source's full text agrees could not be read from the cloud. Closes after the owner or a realism review decides.
- `SPEC.md` has no paragraph on the eyes (6s26, 19 Dec). Closes with one paragraph.
- `knowledge/parts/body.json` and the manifest legend still say the skin is "almost clear" or "translucent" (it is opacity 0.42; 14 Dec). Closes with a text fix.
- On arrival in the brain the labels and the panel switch only at the end of the fade (the panel says "Body" until then; 14 Dec). The hippocampus arrival still pops because its `arrive()` opens the cut on arrival (14 Dec, arrival-fit). Close with the arrival step.
- The body's panel shows "You are looking at ..." and a second paragraph that overlap a little (14 Dec). The brain card still lists disease sections (paused until the owner asks again).
- Camera: at mid-zoom a 300 px drag moves the centre 218 px, and a fast flick loses its excess to the 0.2 rad cap (15 Dec, a design choice for the owner). After a big touch turn the camera can sit outside the box and the next pinch pulls it back over about 1 s; a long swipe past the cut medial face slides in close to the brain (14 Dec). Closes with an owner decision.
- `wheel-speed` (tracker): the wheel's dolly depends on the point under the cursor.
- 6-0d's notch is subtle at the default zoom (raise its depth 0.35 or add a short dark tube; 14 Dec).
- The skin scan's test (6s31, 20 Dec) does not catch a gentle ledge like 6s15's hips band (normal turning 10 to 20 degrees per cm; only the mesh fold along it shows, which the test cannot tell from the per-bake slivers). The scan reports it; the test is blind to it. Closes with a ledge measure on the field (a step in the normal's turn along a line) or once 6s32 removes the slivers so `edge` can gate.
- The skin scan's test adds 13 s to `skin.test.js` (34 s for the file; 6s31, 20 Dec). A watch for the full check's time.

## Process
- Plan limits must be measured with the test's own definition on the old code: 6s16's (30 degrees, curvature 1.0) could not fail the old code, and 6s20's "about 0.3" was 0.186 (18 Dec). A rule for step plans, not a fault; it closes by a line in `docs/ADDING-A-LEVEL.md` ("Numbers checked").
- Workers should stop their Chrome before their worktree is removed (an orphaned headless Chromium was found on 14 Dec). Closes with a line in the explorer-step agent file.
- Pull before every push; another session pushed to `main` during a run on 15 Dec.
- Git history before `0de7316` still holds the owner's laptop home paths (ten older plans; the files are clean now). Since 13 Dec. Closes only by a history rewrite of a public repo, which is the owner's call; not asked (low value).
