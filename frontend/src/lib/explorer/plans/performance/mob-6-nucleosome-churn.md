# Step mob-6: the nucleosome's drag, the rest

Item 4 of "Steps proposed after step 1" in [mobile-levels.md](mobile-levels.md), after [mob-5](mob-5-nucleosome-finger.md). Sibling steps at the same time: `perf-12` (`levels/loader.js`, the page's head) and `perf-13` (`engine/instances.js` loading ahead, `kit/raycast.js`). The files do not overlap, except one field in `engine/instances.js` (point 4).

## Why
After mob-5 a finger drag of "The nucleosome" on the phone setting gives 9 frames in 10 under 50 to 100 ms (target 33), the longest 100 to 167 ms (target 100). A dragged frame's script is now mostly copies that change form and tiles that come and go. And while the motion is paused nothing asks for a frame when the worker answers, so a linker can stay a tube, or a copy coarse, until the next move.

## Numbers checked (27 December 2026, `f1f8253c`; Node, the real tile generator as a stand-in worker, 300 frames = 5 s of a finger sweeping 60 degrees to and fro each second)
- At rest: 617 copies (room for 627), 120 of them atoms (`SLOT_CAP`, always full), 78 tiles, 2.33 M triangles, 90 links as atoms. The same at 640, 1290 and 1700 rendered pixels of height: **the slot cap decides who is atoms, not the pixel rule.**
- During the drag: 215 copies become atoms and 215 go back to coarse, in 185 of the 300 frames; **92 of the 215 had left less than a second before**. 92 tiles are taken in and 84 thrown out (up to 6 in one frame): the copy table is full, so tiles at the edge push each other out.
- At three times the turning speed: 677 in, 677 out, 400 of them back within a second, 295 tiles in and 311 out.
- `view` plus the detail pass: 1.3 ms middle, 3.1 ms 9 in 10, 14 to 16 ms the longest (a phone: four times that, plus sending the changed buffers and making picking blocks again). The `nav.bounds` getter: 0.12 ms a read, 0.5 the longest, and it is read several times a frame.
- Script: `.claude/worktrees/checks/research/run-1227/drag.mjs` in the main checkout (`VP=1700 DEG=60 node_modules/.bin/vite-node <path>` from `frontend/`; copy it and change the path `X`). It prints these lines; use it for before and after.

## What to build (`levels/nucleosome/runtime.js`)
1. **Slots that hold.** When the choice is limited by room (slots or budget), a copy that has atoms keeps them until a copy without atoms is clearly nearer (its surface distance less than the holder's by a margin; start with 15 % of the switch between them or 100 units, and choose by the script's count). Copies the pixel rule needs as atoms while there is room get them as now. The order among equals must not flicker, and the choice is a function of the last state and the camera only.
2. **Tiles that hold.** A tile is not thrown out for one that is only a little nearer (margin about half a tile), so at the edge they stop trading places; a tile thrown out is not asked for again until that margin is met. At most **one** tile taken in a frame while the camera moves (`MAX_ABSORB`); on arrival, before anyone has moved, the present six are fine if no frame passes 100 ms on the phone setting.
3. **The bounds kept**: `nav.bounds` gives the kept box until the set of ready tiles or the camera's tile changes. The callers must not be able to change the kept object (they read only; check `engine/freecam.js`).
4. **A frame when an answer comes.** `getInstance` (`engine/instances.js`) passes `place.build` one more field, `redraw`: a function that asks the engine for a frame (`c.invalidate`), safe after the level is disposed and in Node (absent: no-op). The nucleosome calls it when linker atoms arrive, when a tile is ready, and as long as copies wait to be filled or tiles to be taken in; never otherwise (a paused scene at rest draws no frames: test it). Name the field in `SPEC.md` where `build`'s context is described.
5. **Small, beside it**: `levels/nucleus/runtime.js` leaves about 5 MB of textures on the graphics chip at every visit (`vtex`, `ptex`, `sectionTex` sit in shader uniforms, which `kit/dispose.js` does not reach): give it a `dispose` that frees the three.
6. Then profile a drag on the phone setting. Whatever is still over the targets and is not in these five points is another step: name it with its share.

## Files it may touch
`levels/nucleosome/runtime.js`, `levels/nucleosome/nucleosome.test.js`, `levels/instances.js` and its test (only if the store must say when its ready set changed), `levels/nucleus/runtime.js` and its test, `engine/instances.js` (the one field) and one test for it in `engine/`, the nucleosome paragraph and the `build` context in `SPEC.md`, `plans/performance/mobile-levels.md` (item 4 and the "Targets" row). Not `levels/nucleosome/bake.js` or `levels/nucleus/bake.js` (no package hash may change), `kit/raycast.js`, `levels/loader.js`, `tracker.json`, `docs/LOOSE-ENDS.md`.

## Acceptance
- **The same picture at rest**: default view and one close view, motion stopped (`?still`), before and after, looked at, with the largest pixel difference. At rest from a fresh arrival the atom copies are the nearest ones, as now. After a drag the set may differ only by copies within the margin (a test says so), and no copy inside the 4 px switch is coarse while there is room (the test with 200 cameras stays as it is).
- **Less churn**: the script's drag at 60 degrees: at most 60 copies in (now 215) and at most 10 back within a second (now 92); tiles in at most 40 (now 92), never more than one a frame. If the real field cannot give that, say what it gives and why.
- Tests: the holding rule, no trading at the edge, the kept bounds equal to a fresh `boundsFromReady` at every step of a flight, a frame asked for when the links arrive with the motion paused and none at rest, the nucleus's textures disposed.
- **Drag**: `scripts/perf-levels.mjs --drag --only=nucleosome` on production builds of this branch's first commit and its last, one after the other, three times each: 9 in 10 under 33 ms, the longest under 100 ms. If not reached, the profile's shares. Untouched for 6 s: no long task.
- Related tests, eslint on the changed files, `npm run build`, label check of `nucleosome` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them). Push the branch after every working part; do not merge, do not push `main`, do not move the tracker, do not pull `main` into this branch. Timings only while you hold the heavy-job lock; keep each command short, and run what does not need the lock side by side.
