// Lysosomes. Moved unchanged from places/neuronCell.js (k4); every random draw is where it was.
import { InstSet } from '../../instances.js';
import { MATS } from '../../cells/ca1Materials.js';
import { lumpGeometry } from '../../organelles.js';
export function buildLysosomes(out, layout, spec, cell, ctx) {
  const { within, mk } = out;
  const { rngB, noise } = out, { COL, BIG } = ctx;
  const { put } = out.u;
  // ---- lysosomes ----
  {
    const set = new InstSet(lumpGeometry(1, noise, { detail: 2, amount: 0.1, freq: 1.5 }), MATS.lyso(COL.lyso), layout.lyso.length, BIG);
    layout.lyso.forEach((l, i) => put(set, i, l.p, rngB.unit(), rngB.range(0, 6.28), l.r, l.r, l.r));
    set.flush(); within.add(set.mesh);
    mk('lyso', 'Lysosomes', [set.mesh], { anchorMinScale: 0.1 });
  }
}
