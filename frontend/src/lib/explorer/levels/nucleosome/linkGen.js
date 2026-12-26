// The linker DNA atoms of "The nucleosome" (step mob-5), made away from the page: levels/genWorker.js runs this file in the worker for the runtime
// (runtime.js); where there is no Worker (Node, tests) the runtime imports it and makes them in place. It is the only place of this level that
// uses the DNA generator kit/dna.js, so the page's own chunks do not hold it.
//
// One link is the DNA along its path: the points are base pair origins 0.34 nm apart, without the first and last pair (those are the wrapped
// pairs of the copies at its ends). Its sequence is seeded by the two nucleosomes it joins, so the same link always has the same atoms.
import { dnaAlong, pathFromPoints, randomSequence, PARAMS } from '../../kit/dna.js';
import { shade as atomShade } from '../../kit/atomStyle.js';

// pts: x, y, z per point in units (0.1 nm); colors: the level's palette (extra.colors); occ: the occlusion assumed for these atoms.
// -> { n, pos (units), rad (units), col (linear rgb) }
export function makeLink({ pts, seed }, colors, occ) {
  const points = [];
  for (let j = 0; j < pts.length / 3; j++) points.push([pts[j * 3] / 10, pts[j * 3 + 1] / 10, pts[j * 3 + 2] / 10]);
  const path = pathFromPoints(points), rise = PARAMS.rise, n = Math.max(2, Math.floor((path.length - 2 * rise) / rise));
  const { atoms } = dnaAlong(path, { seq: randomSequence(n, seed), s0: rise }).atoms();
  const pos = new Float32Array(atoms.length * 3), rad = new Float32Array(atoms.length), col = new Float32Array(atoms.length * 3);
  atoms.forEach((a, i) => {
    pos.set([a.p[0] * 10, a.p[1] * 10, a.p[2] * 10], i * 3); rad[i] = a.r * 10;
    const g = a.part === 'base' ? 'ATGC'[['A', 'T', 'G', 'C'].indexOf(a.base)] : (a.part === 'phosphate' ? 'phosphate' : 'sugar') + (a.strand + 1);
    col.set(atomShade(colors[g], a.el, occ), i * 3);
  });
  return { n: atoms.length, pos, rad, col };
}

// what the worker runs for one message: links: [{ li, pts, seed }] -> [{ li, n, pos, rad, col }], all together
export default function makeLinks({ links, colors, occ }) {
  return links.map(l => ({ li: l.li, ...makeLink(l, colors, occ) }));
}
