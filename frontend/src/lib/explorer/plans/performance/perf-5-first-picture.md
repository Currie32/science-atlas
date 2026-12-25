# Step perf-5: the body is there at once

Step 4 of [first-load.md](first-load.md). It runs beside `perf-4` (the brain's package) and `near-1` (the near plane): leave `levels/`, `places/`, `engine/camera.js` and `nav.js` alone.

## Why
After `perf-2` and `perf-3` a phone (slow setting) still shows "Loading the explorer…" and then "Loading Body…" on an empty background until the first drawn frame at 5.2 s. The page itself is there after 0.7 s. A still picture of the same body in the same place, in the page from the start, fills that wait; the live 3D body then takes over with no jump.

## Numbers checked (25 December 2026, `main` at `55da22b`)
- The first view is fixed: `VIEWS.body.camera` (`places/layout.js`), field of view `TR.FOV`, and on a narrow stage `defaultPose` (`labels.js`) moves the camera back so that 90 cm fit across (`fitWidth: 90`). So the picture on the stage is always the same view, only scaled: **one image is enough**. Its scale follows from the stage's width and height alone (`k = max(1, need / dist)`; the visible height at the target is `2 * dist * k * tan(FOV / 2)`), which CSS can express (`min()` of a share of the stage's height and of its width).
- The stage is not the whole window: `.bx-stage` in `BodyExplorer.jsx` ends `min(364px, 38vw + 24px)` before the right edge above 700 px, goes to the right edge below that; the site header is 48 px; `.bx-root` has a `min-height` of 460 px. There is no dock in explore mode, which is how the body opens.
- On screen (1440x900) the body is about 160 px wide and 790 px tall; on a phone (412x915) 160 by 790 too. A picture of the body alone (no background) about 1,500 px tall is enough for a screen with two pixels a point.
- What moves or differs at the start: the glow round the brain (the zoom marker) and the labels belong to the page, not to the picture: leave both out of the image.

## What to build
1. **A script that makes the picture**, `scripts/make-first-picture.mjs`: opens the body in headless Chrome as the shoot scripts do, at the default pose, hides the markers and overlays, renders on a transparent background (or takes the alpha from two renders, on black and on white; the skin is see-through, so real alpha matters), cuts it to the body's box and writes a WebP with alpha (`@jsquash/webp` is installed) as a committed file under `src/assets/` or `public/`, with a small JSON beside it: the box in body centimetres at the target's plane, and the hash of the `body` package it was made from. Aim for under 40 KB; say what you got and how it looks at that size.
2. **The page shows it at once**: in `index.html`, outside `#root`, with inline CSS, so it does not wait for the script; also the stage's background gradient, so nothing flashes. Only when the page opens on the body (no `#level`, or `#body`); a direct link to another level must not flash a body. A small inline script may decide this before the first paint. Preload the image if that helps (measure). Its size and place come from the numbers in the JSON: no number typed twice (a small Vite plugin in `vite.config.js` or a generated CSS file; pick the simpler).
3. **The hand-over**: when the engine has drawn its first full frame of the body, the picture fades out in about 0.2 s and is removed. It must also go when the start fails (the error cards), when the visitor leaves the body or moves the camera before the fade, and when the window is resized (the CSS follows the stage, so nothing special should be needed; check it). It is never clickable, is hidden from screen readers (`alt=""`), and the "Loading Body…" note stays as the honest sign that it cannot be turned yet.
4. **It cannot go stale**: a check that fails when the picture's body hash is not the baked `body` package's hash, naming the one command that makes it again. Put it where a body step will meet it (a test next to `levels/body/body.test.js` cannot be used if packages are not baked there; look at how `check-explorer.mjs` and the bake tests know the hash, and choose). Say in `docs/CHECKS.md` (one short entry) and `plans/whole-body/realism-loop.md` (one line) that a body step makes the picture again.
5. **On a phone the "Loading …" note lies over the first button of the Look bar** (`docs/LOOSE-ENDS.md`, Infra): place it under the bar while you are in `BodyExplorer.jsx`.

## Files it may touch
`index.html`, `vite.config.js`, `src/pages/BodyExplorer.jsx`, `src/App.jsx`, `src/index.css`, `src/lib/explorer/engine.js` (only if the page cannot tell that the first frame was drawn), `scripts/make-first-picture.mjs` and its data files, `scripts/check-explorer.mjs`, `scripts/perf-load.mjs` (only to report when the picture is on screen), a test, `docs/CHECKS.md`, `plans/whole-body/realism-loop.md`, `plans/performance/first-load.md` (the measured rows).

## Acceptance
- **No jump**: at 1440x900, 1100x820, 820x1180, 412x915 and 915x412, the picture just before the hand-over and the live body just after lie on each other to within 2 px at the head, the hand and the toes, and in colour closely enough that the change is hard to see. Give the shots (just before, just after, and their difference) for each size.
- The picture is on screen within 0.3 s of the first paint on the phone setting; `perf-load.mjs`, phone and laptop, `main` and the step in the same hour: turnable no more than 10 % slower.
- `#neuron`, `#brain` and a wrong `#name` never show it (a wrong name opens the body, so there it may).
- With the network's package blocked, the error card is readable and the picture is not left behind as if it were live.
- `npm run build` passes, and the built `index.html` carries it (the deployed site is the build).

## Rules
The brief rules (the explorer-step agent type has them). The picture is our own render, nothing else. Commit after every working part, push the branch; do not merge, push main or move the tracker.
