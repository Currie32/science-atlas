# Handoff: hosted coordinator, run 4 continued with the owner (14 December 2026)

Follows `handoffs/HANDOFF-hosted-coordinator-2026-12-14b.md` (6c1, 6c2, 6d). After that handoff the owner replied in this session's chat; this file covers what followed. Read it, then `CLAUDE.md` and `frontend/src/lib/explorer/docs/CLOUD.md`.

## The owner's words this session
- On the mannequin skin before the organs: "Yes make it more realistic." (recorded in `docs/DECISIONS.md`, 2026-12-14)
- "moving the camera on my phone can be too sensitive and not move in the expected way"
- After the first fix went live: "The camera movement could still be improved. Sometimes it zooms when I rotate, and the zoom speed seems to depend on where I'm zooming into" and "I noticed that most when looking at the CA1 neurons".

## Done and live (every Action run green; last `be67c3d` checked below)
- **touch-feel** (branch `cd-touch-feel`, plan `plans/free-exploration/touch-orbit-feel.md`): touch orbit gain π per canvas height (was 2π; constants `MOUSE_ORBIT_TURN`, `TOUCH_ORBIT_TURN`, `TOUCH_DEAD_ZONE_PX` 6 in `nav.js`), 6 px dead zone, a touch orbit pivots on the view target (mouse still on the point under the cursor), pinch dollies then pans.
- **touch-feel-2** (branch `cd-touch-feel-2`, plan `.../touch-orbit-feel-2.md`): the "zoom while rotating" was `fitOrbit` sliding the camera toward the pivot when a turn left the tight camera box (neurons: a 100 px swipe halved the distance). Now a touch turn keeps its distance and may leave the box; the spring is held off by a flag `orbitOut` until a mouse press, wheel, key, reposition or a pinch arms. Pinch: `NAV.pinchDolly` moves a share of the distance to the view target (0.45 per 100→200 px spread everywhere), toward the point under the fingers. A second finger for < 3 events or < 80 ms is not a pinch. **The wheel still depends on the point under the cursor** (measured 0.38-0.43; a few 0 cases unexplained) — not changed; offer it as a step.
- **6s1** (branch `cd-skin-trunk-head`, plan `plans/whole-body/6s1-skin-trunk-head.md`): face (jaw, chin, cheekbones, brow, lips, nose), ear about 5.8 cm close to the head, forward-leaning neck with sternocleidomastoid, trapezius slope, deltoid cap, pectoral sheet, shoulder blades, buttocks with gluteal fold, no crease at y ≈ 84. Skin colour `0xb4684a`, opacity 0.34, rim `0xffb088`. Brain least gap 0.60 cm. No new figures (all new numbers marked "shape").
- **6s2** (branch `cd-skin-hands-feet`, plan `.../6s2-skin-hands-feet.md`): hands (palm, thenar/hypothenar, four 3-segment fingers, a thumb; middle tip exactly `handLength`), feet (heel, medial arch, ball, five toes, malleoli). Skin mesh now one 0.25 cm grid with a banded field, slabs of 12 cm, `orient()` for consistent winding, grid `SHIFT` [0.0611, 0.0407, 0.0523] found by search to give a closed mesh (`skin.test.js` guards: every directed edge once with its reverse). Package about 225 KB (manifest 11.0 + data 219.4).
- **Checks after each merge** (main checkout, server 5231): touch-feel `check:explorer` 6/6 (vitest 860); touch-feel-2 6/6 (vitest 866); 6s1 `--browser --only=body` 7/7 (vitest 871, labels body 0 problems); 6s2 `--only=body` 7/7 (vitest 879, build gzip 562.05 kB, labels 0 problems).

## Running right now
Nothing. Lock set `free` in the same push as this handoff.

## Next steps
1. Tell the owner (if not seen): both phone fixes and both skin steps are live; phone not tried on a real device.
2. **Skin, what still looks wrong** (from the workers and the coordinator's look): head still loaf-like (brain only 0.6 to 1 cm under the skin on top; rounding needs the brain fit rule or the scalp gap revisited — owner decision if so); trunk a little boxy (ANSUR waist breadth 32.6 > chest breadth 28.9); no iliac crest or abdomen detail; flat pectorals; back fairly straight from the side; fingers stiff straight tubes, flat palm, toes fused; low contrast against the beige ground (the ground is not in the body package); the translucent skin shows inner overlaps (shoulder blades, slivers) as darker patches. Candidate step 6s3 (contrast and the dark patches: e.g. render the skin's back faces first or a depth pre-pass so only the nearest skin surface shows).
3. **Arrival size step** (from the previous handoff): ~6 % size jump at the end of every zoom-in; `engine/transitions.js` `childFit` unused. Small engine step.
4. **6e** chest organs: plan to write (`plans/whole-body/6e-chest-organs.md`), Crossref-checked sources.
5. Mouse wheel with the same rule as the pinch (if the owner wants).

## Loose ends
- `check-explorer-labels.mjs` defaults to port 5231 and fails with "reading 'goTo'" if nothing runs there: pass the URL.
- 6s2: future head, ear or crotch changes may reopen non-manifold edges at 0.25 cm (the closed-mesh test will say so); `SLAB` must be a multiple of the cell. SPEC.md and docs still say the skin cell is 0.5 cm.
- Touch: after a big turn the camera can sit outside the box; the next pinch lets the spring pull it back over about 1 s (may feel like a slide).
- Pre-existing: `check-explorer-bounds.mjs --only=brain` "wheel out ... OUTSIDE after release".
- On a phone the body's labels lay out far from their pins (brain label line crossing the body): not checked at phone size; the label checker runs 1440x900 and 1100x820 only.
- Everything in the previous handoff's loose ends still stands.
