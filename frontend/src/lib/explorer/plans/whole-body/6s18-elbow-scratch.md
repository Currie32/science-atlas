# Step 6s18: the scratch on the back of the elbow

From whole-body review 3 (18 Dec 2026, `plans/whole-body/realism-loop.md`, Review log, fault 3) and the arms' "Still" list after 6s8 ("a faint short scratch where the ulnar furrow ends about 6 cm below the olecranon"). **Visible up close**, and at the default distance from behind as a dark tick at each elbow (`backclose`, `back`). After 6s17 (one skin mesh).

## What is wrong now
- Just below the point of each elbow, on the back of the forearm, a short dark V-shaped cut shows, like a scratch or a nick in the skin (`elbowback`, `elbowinner`, `armback`, `backclose`). Above it a thin pale line runs up and out over the back of the elbow, and a faint diagonal line crosses the upper forearm.
- A lean adult man's elbow from behind: the olecranon a blunt rounded point, the skin over it a little loose; the forearm below runs on smoothly, with a soft shallow furrow along the ulna between the flexor and extensor masses that fades in gradually. Nothing reads as a cut or a line.

## Suspects (to be checked, not assumed)
- The olecranon solid (`el(E + 0.8, -0.1, -3.2, 1.6, 1.8, 1.9, 0.7)`, blend 0.7 cm, small for its size) meeting the extensor mass (`el(E + 8, 1.5, -2.0, ...)`, blend 1.8) and the flexor mass (`el(E + 9, -1.9, 0.3, ...)`, blend 2.2): two masses meeting under a small-blend knob can leave a crease (a plain minimum of fields).
- The ulnar furrow carve (`el(E + 16, -1.5, -3.9, 8, 0.7, 0.7, 2.4)`): a long thin carve (0.7 cm across) whose upper end, near E + 8, may cut a short sharp notch where it meets the masses.
- The triceps tendon plate (`el(26.0, 0, -3.2, 4, 2.4, 1.0, 1.0)`) for the pale line above.
- The skin simplifier or a flipped triangle (the arms' "Still" list mentions dark specks from flipped triangles below the elbow, `elbowinnerb`); check the field first, then the mesh.

## What to build (`kit/body.js` `armPiece`, pure; `levels/body/skin.js` only if the cause is in the mesh)
1. **Find the cause first**: scan the field along lines down the back of the forearm and across it (t from E - 4 to E + 12, samples 0.05 to 0.1 cm near the skin), the slope's turn and curvature spikes, as 6s13, 6s15 and 6s16 did; switch the suspects off one at a time; and look for flipped triangles in the mesh near the elbow. Record the numbers in the report.
2. **Fix it at the cause**: for example a wider blend for the olecranon, the furrow carve made wider and shallower with a soft start, or the masses' meeting softened. Keep the olecranon standing out behind (test 656 to 658), the epicondyles, the cubital fossa, and the forearm's fullness.
3. Every new number is "shape". Never invent a figure or a source.
4. **Meshing**: closed mesh, same bytes twice; skin triangles under the test's cap (34,000; check what 6s17 left); body data under 400 KB.
5. **New test**: along lines down the back of the forearm from the olecranon to E + 12, the surface's slope turns by less than about 20 degrees between samples 0.5 cm apart and there is no curvature spike (set limits the old code fails; say its numbers). If the cause is in the mesh, a test in `skin.test.js` that the elbow region has no triangle facing against the field's normal.
6. The skin stays see-through (owner, 15 Dec). Both arms are built from the same piece (mirror): check both.

## Files it may touch
`src/lib/explorer/kit/body.js` (`armPiece` `solids` and `carves` near the elbow), `kit/body.test.js`, `src/lib/explorer/levels/body/skin.js` (grid shift, error, or the triangle orientation only if the cause is there), `skin.test.js`, `levels/body/body.test.js`, `levels/levels.json` (the bake writes it), `scripts/shoot-body.mjs` (views). If anything else must change, stop and say why.

## Acceptance
- All body, kit and skin tests pass, plus the new test.
- Shots at 1100x820, UI hidden, `frontend/scripts/shoot-body.mjs` with an **absolute** out dir (`/home/user/science-atlas/.claude/worktrees/checks/shots/6s18/`), before and after, see-through and solid (`SOLID=1 HIDEBRAIN=1`): `elbowback`, `elbowinner`, `elbowinnerb`, `elbowfront`, `armback`, `armside`, `armfront`, `backclose`, `back`, `wristback`. Add a close view straight at the back of the left elbow if none shows the scratch clearly. Side-by-side compare images (before left, after right). One line each of what still looks wrong compared with photos of a lean adult man's arm.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean; label checker on `body` at `--sizes=1100x820`.
- Dropped: other places, build.

## Numbers checked (18 December 2026, on `main` after the 6s17 merge)
- `kit/body.js`: `armPiece` 459; arm `solids` 475 to 490 (triceps tendon 479, olecranon 482, epicondyles 483 to 484, flexor mass 485, brachioradialis 486, extensor mass 487); `carves` 492 to 495 (cubital fossa 493, ulnar furrow 494); `armSd` 521 (solids 531, carves 532). Lines may shift by a few; find them by name.
- Figures (`src/knowledge/figures/body.json` via `FIG`): `upperArmLength` 33.52, `forearmLength` 26.79.
- Tests (`kit/body.test.js`): 166 to 167 (arm lengths), 633 to 660 (the arm's sections, the forearm's fullness, the oval upper arm and the cubital fossa, the olecranon and the epicondyles).

## Rules
The brief rules (the explorer-step agent type has them). Heavy jobs through the lock; no npm install; nothing in /tmp (TMPDIR=/home/user/science-atlas/.claude/worktrees/checks/chrome-tmp, `CHROME=/usr/bin/google-chrome`); stage named paths; `git -c core.hooksPath=/dev/null commit`. Take the before shots in the worktree before its first bake, while main's package is still linked. Commit after every working part and push the branch (`git push -u origin cd-6s18`). Don't merge into main, push main or deploy; do not move the tracker. Stop every server and Chrome you start (by its own PID: the vite node process, not only the `npx` wrapper), before you report, and report with one message only after everything you started has ended. Keep the step to about an hour.
