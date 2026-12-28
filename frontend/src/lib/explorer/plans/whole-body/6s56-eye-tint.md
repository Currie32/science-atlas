# Step 6s56: the eyes behind the see-through skin (body level)

Planned by the coordinator, 28 December 2026, from whole-body review 9 ([realism-loop.md](realism-loop.md), fault 4). Shader only: it can run beside any skin step.

## What is wrong now
In the see-through look, the one every visitor sees, the eyeballs behind the lids are opaque brown balls, the darkest thing in the face (`face3q`, `profile`, `eyeclose3q`); a dark dot at the default view.

## Numbers checked (28 December 2026, read in the code)
- `levels/body/runtime.js`, the `eye` block: `globeMat` multiplies the colour of the hidden part of the globe by (0.5, 0.34, 0.3); what shows in the lid opening keeps its own colour. The reason in the comment: untinted it read as a bright white ball.
- The brain behind the skin has a tint of its own (step glow-1); no body mesh, package or triangle is involved here.

## What to build
1. A paler, less brown tint for the hidden globe, so that it reads as a pale ball seen through skin: a real sclera is off-white, and the tissue in front of it reddens and dims it. Between the skin's tone round it and the sclera; still visible (the skin stays see-through, owner; the fault is not solved by hiding the eye).
2. The change from the hidden part to the opening stays soft, with no bright or dark ring round the lids, in both looks.
3. Keep `customProgramCacheKey` right if the shader's text changes in a way that depends on anything.

## Files it may touch
`levels/body/runtime.js` (the `eye` block only), its test, `src/assets/first-body.*` (remade by its script if the first picture moves), this plan.

## Acceptance
- Before/after of `face`, `face3q`, `profile`, `eyeclose`, `eyeclose3q`, the default view, both looks. In the solid look nothing changes (say the share of changed pixels).
- The mean colour of the hidden globe and of the skin beside it in `face3q`, before and after: the globe no longer the darkest thing in the face.
- Related tests, eslint, the label check of `body` at 1100x820.

## Rules
The brief rules (the explorer-step agent type has them).

## Built (28 December 2026)
- Behind the lids the globe has one colour, `GLOBE_HIDDEN` (linear 0.88, 0.73, 0.66; the old brown was the vertex colour times 0.5, 0.34, 0.3), and the shading of a plain ball turned 0.55 of the way to the viewer. Without that, the step at the limbus drew a thin arc over the upper lid and the lower half of the ball was dark.
- The change from the opening is made under the rim of the lids (d from -0.03 to 0.05 cm): the solid look is unchanged (no pixel differs by more than 24 of 255).
- `face3q`, mean sRGB of the hidden globe: near eye (150, 109, 94) to (189, 153, 139), far eye (146, 104, 89) to (181, 143, 129). The skin beside it: (192, 163, 150) and (206, 175, 161); the brain beside it (123, 86, 73). The globe is no longer the darkest thing in the face; it is still a little darker than the skin beside it on average, because it is a shaded ball.
