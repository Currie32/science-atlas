# Step 6s17: the toes

From whole-body review 3 (18 Dec 2026, `plans/whole-body/realism-loop.md`, Review log, fault 2) and the feet's "Still" list after 6s13 ("the toe bases a little pegged and the toes a little short from the front; the clefts between the toes very regular"). **Visible up close** (`footfront`, `foottop`, `toeclose`, `footside3q`). After 6s16 (one skin mesh).

## What is wrong now
- From the front (`footfront`) the toes come out from under the front wall of the forefoot as five separate short pegs, each nearly the same width from root to tip, with clear gaps between them; the big toe is a blunt stub. From above (`foottop`) the lesser toes look like fingers: long, straight, parallel and evenly spaced. Up close (`toeclose`) the big toe is a round-ended cylinder with a dark diagonal mark on the tip, and the lesser toes are sausages with a gap all the way down to their roots.
- A lean adult man's bare foot standing: the toes lie pressed side by side, touching along most of their length, so from above they read as one fan with fine dark lines between them, not separate fingers. The web joins neighbouring toes up to about the middle of the first segment. The big toe is broad and flat on top, wider at its tip than at its neck, its nail a broad plate. The lesser toes are short and arch a little at their middle joints (the knuckles a row of small rises), their tips round pads pressed to the floor, and they get shorter and smaller to the fifth, which curls in under the fourth. There is no step where the toes leave the forefoot: the ball's fullness runs on into the toes' bases.

## Suspects (to be checked, not assumed)
- The toes' half widths (`spec` 7th number 0.62 to 0.82 for the lesser toes, `rowsLes` widths) leave clefts wider than they need between the toes' sides; the toe test asks only for a cleft of at least 0.25 cm (the skin grid's cell) somewhere where five toes show (`kit/body.test.js` 265 to 273).
- The `webs` (one small ellipsoid per pair at the toes' roots, radius 0.85 to 0.9, blend 0.5) are too small to join the toes' bases, so the clefts run down to the roots.
- The forefoot's front end (the loft's last rows f 20.3 and 22.0, crest heights 3.9 and 2.9, and the ball-pad `knobs` at f 20.5 and 19.8) stands taller than the toes' roots, which makes the front wall with the toes coming out under it.
- The big toe's tip rows (`rowsBig`, depth on top 0.92 to 0.78 at the tip against 1.40 at the root) and the nail plate's position make the blunt stub and the dark mark (the plate at a grazing angle, as the thumb's speck was in 6s14).

## What to build (`kit/body.js` `footPiece` and the toe lines of `footSd`; pure)
1. **Look first**: measure the width of each cleft along the toes (at their roots, middle and tips) and the height of the forefoot's front edge over each toe's root; find where the dark mark on the big toe comes from. Record the numbers in the report.
2. **Toes that lie together**: widen the toes (and taper them less) so neighbouring toes nearly touch over their front halves (a cleft of about 0.25 to 0.35 cm, the grid's cell, enough for the test's five runs), and join their bases with a web reaching about the middle of the first segment, so the clefts show only toward the tips. The fifth toe a little smaller and curled in under the fourth.
3. **The toes leave the forefoot with no step**: the ball's fullness and the loft's front end lower toward the toes' roots, so the top of the foot runs on into the toes.
4. **The big toe**: broad and a little flattened on top, widest at the tip pad, a broad flat nail; no dark mark at the tip. The lesser toes short, arched a little at the middle joint, round tip pads on the floor.
5. **Sizes stay**: `footLength` (heel to the longest toe within 0.5 cm), `footBreadth` at the ball (0.5 cm), the sole flat on y = 0, the foot tests of 6s13 (instep dome, heel, Achilles). Every new number is "shape". Never invent a figure or a source.
6. **Meshing**: closed mesh, same bytes twice; skin triangles under the test's cap (34,000; check what 6s16 left); body data under 400 KB.
7. **New test**: between neighbouring toes, the gap at the middle of the toes is at most about 0.45 cm wide and the gap is closed (the web) at the toes' roots; the big toe is wider at its tip pad than at its neck. It must fail on the old code (say the old numbers). The old five-runs test stays.
8. The skin stays see-through (owner, 15 Dec). Both feet are built from the same piece (mirror): check both.

## Files it may touch
`src/lib/explorer/kit/body.js` (`footPiece`: the `body` rows f 17 to 22, toes `spec`, `rowsBig`, `rowsLes`, nails, `webs`, `knobs`; the toe lines in `footSd`), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift or error only), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s17/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1` for the solid set): `footfront`, `foottop`, `toeclose`, `footside3q`, `footinner`, `footouter`, `instep`, `footarch`, `footback`, `ownerside`. Add a view from in front and a little above at toe height, close, if none shows the clefts clearly. One line each of what still looks wrong compared with photos of a lean adult man's bare foot.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after the 6s15 merge; re-check the lines after 6s16)
- `kit/body.js` (1,294 lines): `chain` 265, `chainSd` 277; `footPiece` 578: section rows `body` 583 to 587 (f 20.3 crest 3.9, f 22.0 crest 2.9); toes `spec` 591 to 597 (big toe half width at the base 1.30; lesser 0.82, 0.76, 0.70, 0.62; the fifth's curl -0.4); `rowsBig` and `rowsLes` about 601 to 602; nails about 614 to 620; `webs` 623; `ridges` (the big toe's tendon) about 625; `knobs` 630 (ball pads f 20.5 and 19.8); `footSd` 663, the toes' line 694.
- Figures (`src/knowledge/figures/body.json` via `FIG`, body.js 24): `footLength` 27.12, `footBreadth` 10.19, `bimalleolarBreadth` 7.48.
- Tests (`kit/body.test.js`): 244 to 273 (foot length, breadth, ankle bones, five toes and the cleft of at least 0.25 cm), 357 to 372 (the toes' joints and nails, the fifth turned in, the big toe the broadest). `levels/body/body.test.js` 74 (skin triangles under 34,000).

## Rules
The brief rules (the explorer-step agent type has them). Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked. Commit after every working part and push the branch (`git push -u origin cd-6s17`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report. Keep the step to about an hour.
