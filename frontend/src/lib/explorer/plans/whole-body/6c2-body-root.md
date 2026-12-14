# Step 6c2: the body becomes the root, the brain hangs under it

Part of `../PLAN-whole-body.md` (6c, second half). Needs 6c1 merged (the `body` package, detached, with `brainAnchor` and the coincidence test). One subagent turn, under an hour. **Visible**: the tree gains a top level; Up from the brain now goes to the body, and Home flies to the body. The page still opens on `brain` (the owner's answer 2: the default start switches only after 6g).

## What to build
1. **`places/brain.js`**: `parent: 'body'` and `anchor: anchorFor('body', 'brain', brainAnchor(bodyFrame()))` (with the radius that frames the brain from the body's view: about the brain's half-diagonal in body units). The brain's own picture, pins and views do not change.
2. **The body's descriptor** (`levels/body/bake.js`): drop `detached`. Re-bake `body` only.
3. **The zoom from body to brain**: the chip on the body's head goes to `brain`; Up from `brain` goes to `body`. The brain level is in its own units (1.25 cm) and the body's in cm: check the anchor's scale gives a continuous zoom (the brain at the same size on screen just before and just after the switch). The cut is sudden for now (the right hemisphere and the skin stay until the switch); 6d adds the fade. Say how sudden it looks.
4. **Tests**: `places.test.js` "a single root" now expects `body` (seventeen places since 6c1: keep the count, change the title and the root); `levels/chromatin/chromatin.test.js` lines 42-43 (the root list becomes `body`, no detached place); `levels/body/body.test.js` line 34-37 (no longer detached); `placesTree.test.js` and `nav.test.js` where they name the root; a test that `anchorFor('body', 'brain', ...)` puts the brain level's origin where 6c1's coincidence test says. 6c1 found the low-detail folded crowns differ from the brain level's high mesh by up to 2.8 mm (median 0.32 mm); compare against the smooth surface (within 1 mm) or allow 3 mm for crowns.
5. **Docs**: `docs/PLACES.md` (the table: `body` level 0, `brain` level 1 under it, every level below moves down one; the brain's anchor row), `docs/SCALES.md` (the body row: 1 unit = 1 cm, span about 176 cm).
6. **The engine's default start** stays `'brain'` (`engine.js` line 524). Home (`engine/camera.js` line 251) now flies up to `body`: check it does, and that it ends framed.

## Files it may touch
`src/lib/explorer/places/brain.js` (parent and anchor only), `src/lib/explorer/levels/body/bake.js` (the `detached` line), `src/lib/explorer/levels/levels.json` (the bake writes it), `src/lib/explorer/places.test.js`, `placesTree.test.js`, `nav.test.js`, `levels/chromatin/chromatin.test.js`, `levels/body/body.test.js` (root and detached lines only), `src/lib/explorer/docs/PLACES.md`, `docs/SCALES.md`, `src/knowledge/parts-index.json` (regenerated). Nothing else.

## Acceptance
- Every hash still works: the label checker's place list loads (`check-places-load.mjs` against the step's dev server).
- One root, `body`; `brain`'s parent is `body`; nothing detached.
- `places/__snapshots__/brain.json` unchanged (the brain's geometry did not change); brain pins unchanged.
- **Zoom frames** body → brain and brain → body (`shoot-zoom.mjs`, `gtimeout`), looked at by you: the brain must not jump in size or place at the switch. List the frame paths. (The handoff notes `shoot-zoom.mjs` stalls on brain → hippocampus under software rendering; if body → brain stalls too, say so and give the frames you have.)
- Shots of `brain` (default view) before (main checkout's server) and after: identical apart from the Up button; label checker on `brain` and `body` at `--sizes=1100x820`, one call each under `gtimeout 2400`.
- `npm run heavy -- npx vitest related --run` on the changed files; eslint clean.
- Dropped: other places' shots and labels (their parents and pictures do not change; the hippocampus anchor is relative to `brain`), build.

## Realism
The zoom is the point of this step: does the brain inside the translucent head read as the same object as the brain level when you arrive? Say what differs (detail level: `low` vs `high`; the body draws the brainstem mirrored, so two overlapping tubes, the brain level one; the right hemisphere and skin vanishing; lighting) and what 6d must fix.

## Numbers checked (13 December 2026; re-checked 14 December 2026 after 6c1)
- 6c1 merged (`4473b0a`): `kit/body.js` exports `brainAnchor(frame)` = (0.531, 169.086, 0) cm and `BRAIN_CM_PER_UNIT` 1.25; `levels/body/bake.js` place has `detached: true`; `VIEWS.body` unit 0.01.
- `registry.js` line 13: `root()` = the place with no parent and not `detached`.
- `engine.js` line 524: default start `'brain'`. `engine/camera.js` line 251: Home goes to `registry.root()`.
- `places.test.js` line 23 to 26: "has the seventeen places ... the detached body, step 6c1 ... a single root", `expect(registry.root().id).toBe('brain')`.
- `placesTree.test.js` line 59: roots `['brain', 'body']`.
- `docs/PLACES.md` line 13: `brain` is level 1 at depth 0, "(root)", 1.25 cm per unit.
- `src/components/explorer/ContextMap.jsx` covers the neuron levels only (no brain or body spot): no change here, despite `PLAN-whole-body.md`'s 6c row naming it.

## Rules
The brief rules (the explorer-step agent type has them). Port 5243. Heavy jobs through the lock; no npm install; nothing in /tmp; stage named paths; `git -c core.hooksPath=/dev/null commit`. Don't merge, push or deploy.
