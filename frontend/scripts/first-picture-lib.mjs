// What the first picture of the body was made from (step perf-5). scripts/make-first-picture.mjs writes it beside the picture;
// src/lib/explorer/levels/body/firstPicture.test.js checks it against the code and the baked package, so the picture cannot go stale.
import { createHash } from 'node:crypto';

export const MAKE_COMMAND = 'npx -y node@22 scripts/make-first-picture.mjs';

// levels: levels/levels.json; runtime: the text of levels/body/runtime.js (the materials and colours, which the package hash does not cover)
export function sourceOf(levels, runtime, background) {
  const e = levels.levels.body;
  return {
    bodyHash: e.hash,
    camera: { pos: e.place.camera.pos, target: e.place.camera.target },
    fitWidth: e.place.fitWidth,
    background,   // the stage's gradient the colours are matched to (pageLayout.js)
    runtime: createHash('sha256').update(runtime.replace(/\r\n/g, '\n')).digest('hex').slice(0, 10),
  };
}
