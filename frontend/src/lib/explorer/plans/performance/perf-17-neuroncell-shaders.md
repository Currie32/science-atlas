# Step perf-17: "Inside a neuron" opens in under 4 s on a phone

29 December 2026, for `mobile-levels` ("Next" in [mobile-levels.md](mobile-levels.md)). The last of 17 levels over the target.

## Numbers checked (perf-16, "As built", 28 December; phone setting, nothing drawn, middle of 3)
- `neuronCell` opens in 4.4 s; target under 4. Decoding is 46 ms in a worker, so it is not that.
- The first drawn frame links about 27 programs one by one: about 7 make the environment light, then about 20 of the level: 4 variants of the patched neuron-cell material, 12 of `MeshStandardMaterial` (8 plain, 4 instanced), one each of Basic, Points and Sprite, and the sky. About 0.1 s each with its first draw, in software; 0.8 s of the opening.
- `warmUp` (`engine/instances.js`, about line 184) already compiles a place's shaders ahead with `compileAsync`, on a move; on a direct link nothing is compiled while the 1.86 MB file is on its way.

## What to build
1. Measure first: which define or flag makes each of the 12 standard variants differ (vertex colours, flat shading, side, transparency, map, instancing colour, ...), and what blocks the page between the file's arrival and the first frame.
2. **Fewer variants**, where two materials differ only in a flag that can be made the same without changing the picture (a white vertex colour, a uniform in place of a define).
3. **Compile while the file is on its way**, on a direct link too: the materials do not need the geometry. Build the level's materials on small stand-in meshes with the same attributes and lights, compile, and make sure the real meshes get the same programs (check by counting programs after the first frame: none new). Prefer a general way the other levels can use later over one for this level only; do not hold back the first picture for it.
4. Lower the limit of `neuronCell` in `scripts/level-limits.json` to the 4,000 of the others and drop its "why", if it is met with some margin.

## Files it may touch
`levels/neuronCell/runtime.js`, `engine/instances.js`, `levels/loader.js`, the materials in `kit/` that only this level uses, their tests, `scripts/level-limits.json` (its line), this plan, "Next" in `mobile-levels.md`. Not `levels/hippocampus/`, `kit/hippoSection.js`, `places/layout.js`, `levels/levels.json`.

## Acceptance
- `neuronCell` on the phone setting, nothing drawn, by the link: before and after, production builds in turn under one lock, 3 runs each; under 4.0 s. `neuron`, `body` and `hippocampus` not later.
- The same pictures: default view and every step, both looks, `STILL=1`, `shoot-steps.mjs diff` under 0.1 %.
- Programs in the first frame, before and after. Related tests, eslint, build.
- Time only while you hold the heavy lock; hold it for at most about 5 minutes at a time, because two sibling steps wait for it.

## Rules
The brief rules. If 4.0 s cannot be reached, commit what helps and write what is left.

## As built (29 December 2026)

**What differed (measured before, first drawn frame).** 26 programs: 6 for the environment light, the sky, and 19 for the level. Of the 12 patched or standard variants of the organelles, three.js compiles apart by: the number of clipping planes (the cut lines had none), back or double side, transparency (two programs for the see-through mitochondrion membrane, one for each face), vertex colours, instancing, instance colours, and the onBeforeCompile key (cell membrane, grain). After the file arrived the page was blocked twice: about 0.6 s (renderer, environment light, build) and 0.8 to 0.9 s (first frame: the links waited for one by one).

**Built.**
- `runtime.standIns()` and `engine/stage.js` `prewarm`: renderer, textures, environment light and shaders are made while `data.bin` is on its way; the renderer and textures moved from `engine.js` into `engine/stage.js` so both use the same code, and the loader calls the warmer (`setShaderWarmer`, set by `engine.js`). Two files outside this plan's list: `engine.js`, `engine/stage.js` (and a bullet in `SPEC.md`). The stand-ins are only compiled, not drawn (the first version drew them and held the page 1 s waiting for the links).
- Four variants merged without changing a pixel: white vertex colours (envelope with nucleolus and cristae; cristae insides with the envelope's lining), white instance colours (plain copies with chromatin and vesicles), a clipping plane that cuts nothing on the cut lines. About 0.5 MB more in buffers.
- First frame: 22 programs (6 and 16), all linked before the data arrives (the last about 0.7 s before), none new in the first frame. A test holds the stand-ins against the built scene.

**Measured** (phone setting, nothing drawn, by the link, production builds of `06ca472` and the branch in turn under one lock, 3 runs each, middle run until turnable):

| Level | before | after |
|---|---|---|
| `neuronCell` | 4.55 s (4.34, 4.55, 4.57) | 3.73 s (4.02, 3.73, 3.68) |
| `neuron` | 2.63 s | 2.66 s |
| `body` | 2.62 s | 2.63 s |
| `hippocampus` | 3.32 s | 3.35 s |

Pictures (`STILL=1`, 1100x820, `main`'s server against the branch): the default view and every step in both looks, 0.000 % of pixels changed. `check-level-limits` of `neuronCell`: open 3.2 s (scaled), so its limit is now the target 4,000 and the "why" is gone.

**Left.** Not tried on a real phone (software rendering here, without parallel shader compile; a phone's graphics chip compiles differently). Moves inside the app still compile after the file arrives (`warmUp`); the other 16 levels have no `standIns()`. What is left of the opening: the file (2.7 s), then about 1 s to decode, build (0.25 s) and draw, of which the camera's probe is about 0.1 s.
