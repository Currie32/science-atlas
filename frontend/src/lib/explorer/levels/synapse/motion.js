// The motion of the things the particle close-ups of the synapse follow (sodium ions, the magnesium plug, the vesicles and the
// glutamate inside them), as pure functions of the timeline time. The runtime draws with them, and the bake calls the same
// functions to put each close-up on a particle that is really drawn at the checked times (bake.js, HERO). No generator, no
// three.js, no engine import, no random number. Scene units of the synapse: 1 unit is 150 nm.
import { seg, lerp, wobble } from '../../kit/anim.js';
import { TOP } from '../../places/synapseAnchors.js';

export const BOT = 0.065;   // the presynaptic membrane (the postsynaptic one, TOP, is in synapseAnchors.js): cleft 0.13 units = 20 nm
export const DOTS = 40;     // glutamate molecules drawn in a vesicle
export const jit = (i, t, a) => [wobble(i, t, 0) * a, wobble(i, t, 1) * a, wobble(i, t, 2) * a];

// sodium ion i, through an AMPA receptor into the spine; p = { x, z, t0, end }. Writes x, y, z and the size s (0: hidden) into o.
export function naPose(p, i, t, o) {
  const s = seg(t, p.t0, p.t0 + 0.08) * (1 - seg(t, 9.2, 10.2));
  if (s <= 0.001) { o.s = 0; return o; }
  const u = seg(t, p.t0, p.t0 + 1.1);
  const j = jit(80 + i, t, 0.004 * seg(t, p.t0 + 1.0, p.t0 + 1.4));
  let x = p.x, y, z = p.z;
  if (u < 0.5) y = lerp(TOP + 0.1, TOP - 0.05, u * 2); else { y = lerp(TOP - 0.05, p.end[1], (u - 0.5) * 2); x = lerp(p.x, p.end[0], (u - 0.5) * 2); z = lerp(p.z, p.end[2], (u - 0.5) * 2); }
  o.x = x + j[0]; o.y = y + j[1]; o.z = z + j[2]; o.s = s;
  return o;
}

// the magnesium plug of NMDA receptor i at [x, z]
export function mgPose([x, z], i, t, o) {
  const out = seg(t, 6.8, 7.6) * (1 - seg(t, 10.8, 11.8));
  const jj = jit(400 + i, t, 0.003 * out);
  // out of the pore: up about 2.5 nm to the level of the side openings between the ligand-binding domains and the
  // membrane part (ions reach the pore through these, not through the top of the receptor), then about 5 nm out of the
  // opening that faces the default view (+z, a little +x) into the cleft, so the receptor's own domains never hide it
  const rise = Math.min(1, out * 3), side = seg(out, 0.33, 1);
  o.x = x + 0.006 * side + jj[0]; o.y = TOP + 0.017 * rise + 0.013 * side + jj[1]; o.z = z + 0.035 * side + jj[2]; o.s = 1;
  return o;
}

// vesicle v. d = { ves: [[x, y, z]...], fi: the one that fuses }. Writes its place x, y, z, its size sx, sy, sz and the size of
// the molecules inside it, dot.
export function vesiclePose(d, v, t, o) {
  const [bx, by, bz] = d.ves[v];
  let x = bx, y = by, z = bz, sx = 1, sy = 1, sz = 1;
  if (v === d.fi) {
    const f = fusion(t);
    y = lerp(by, BOT + 0.075, f); sx = sz = 1 + 0.22 * f; sy = 1 - 0.55 * f;
  } else { const j = jit(120 + v, t, 0.012); x += j[0]; y += j[1]; z += j[2]; }
  o.x = x; o.y = y; o.z = z; o.sx = sx; o.sy = sy; o.sz = sz;
  o.dot = v === d.fi ? (t < 7 ? 1 - seg(t, 2.55, 3.0) : seg(t, 11.2, 12.0)) : 1;
  return o;
}
export const fusion = t => seg(t, 2.35, 3.2) * (1 - seg(t, 10.6, 11.6));   // 0 docked .. 1 merged with the membrane

// glutamate molecule k of the vesicle whose pose is q (from vesiclePose); off = its place inside the vesicle. n = k's number among all of them.
export function dotPose(q, off, n, t, o) {
  const jj = jit(200 + n, t, 0.01);
  o.x = q.x + (off[0] + jj[0]) * q.sx; o.y = q.y + (off[1] + jj[1]) * q.sy; o.z = q.z + (off[2] + jj[2]) * q.sz; o.s = q.dot;
  return o;
}
