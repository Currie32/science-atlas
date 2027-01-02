# Step body-room-2: lighter forms of what the body draws, and the limits

Part of [PLAN-v1.md](../PLAN-v1.md), block 2. After [body-room-1](body-room-1.md) is merged: it uses that step's forms by distance and its rule for a phone.

Model: sonnet, because it is the body's runtime and bake, and the picture must not change.

## Goal
The body's opening view draws far fewer triangles with no change anyone can see, so that the skin gets room again and a system fits beside it.

## Numbers checked (2 January 2027)
- Drawn at the default view: 161k (the parts: [body-room-1](body-room-1.md)). The brain's two halves and brainstem are 51k and the eyes 13.5k: 40 % of the whole, for a brain of about 150 pixels and eyes of about 20.
- A pixel there is 0.11 cm on a phone (ratio 2). The brain's low form is already within 0.1 cm of the smooth surface.

## What to build
1. Simplified forms of the brain's meshes, the eyes and the cord in `levels/body/bake.js`, with body-room-1's helper, chosen by its pixel rule. The brain's halves switch together, so no seam opens between the lobes (lock the borders they share, or simplify the joined half and cut it after).
2. The skin: try a form for the far view; its outline is what the eye sees first, so keep it only if the outline at the default view moves under half a pixel. Its depth pass may use the same form as the skin, never another.
3. Limits: `scripts/level-limits.json` for `body` lowered to what is measured; `check-level-limits.mjs` also measures each system shown by itself (`#body&show=<name>`) against the budget of body-room-1, and all together (none exist yet: test it on a made-up list).
4. `docs/CHECKS.md` "The skin's budget" and the entry "Skin budget" in `docs/LOOSE-ENDS.md`: the new numbers.

## Files it may touch
`levels/body/bake.js`, `levels/body/runtime.js`, `levels/body/*.test.js`, body-room-1's helpers if a fault shows, `scripts/check-level-limits.mjs` and its test, `scripts/level-limits.json`, `docs/CHECKS.md`, `docs/LOOSE-ENDS.md` (that one entry), this plan.

## Acceptance
- The opening view draws at most 110k triangles (target; say what stopped you if not), at most 33 calls, and opens in no more time than before (the package may grow by at most 60 KB).
- Before and after shots at the default view, at the size of a phone and at 1440x900, and of the head at the distance where the brain switches (just before and just after): no difference seen; the largest pixel difference in the report.
- Zooming in slowly to the head and to an eye shows no jump. The brain level's arrival is as before.
- The body's tests, the skin scan unchanged, `related` tests, the limits check for `body`, labels of `body` at 1100x820. The first picture (`make-first-picture.mjs`) only if the view changed.
