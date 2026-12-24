// Shared distance and blend functions of the body kit: ellipsoid, superellipse, smooth max, elliptic chains (fingers, toes), monotone cubic curves.
// Pure functions; units are the caller's (cm in the body kit). Negative is inside.
// No tests of its own: the region tests cover it.
import { smin } from '../sdf.js';

export const TAU = Math.PI * 2;
export const sstep = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
// ellipsoid, axis-aligned (Inigo Quilez' bound: k0 (k0 - 1) / k1)
export function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-9;
  return k0 * (k0 - 1) / k1;
}
// smooth maximum (a carve: a with b cut out of it), the mirror of smin
export const smax = (a, b, k) => -smin(-a, -b, k);
// A digit is a chain of elliptic sections along a polyline of nodes (the joints, with the middle of each shaft between them): at each node the
// half width, the half depth on the pad side (the fingertip's pulp, the pads of the segments) and the half depth on the back (the nail side).
// The joints are a little wider than the shafts (the knuckles show), the distal segment is flat on the back (the nail) and full on the pad side.
// A digit's frame at each segment: d along the segment, m toward the pad (the pad direction made square to d), s across (d x m).
export function chain(nodes, sec, pad) {
  const seg = [];
  for (let i = 0; i + 1 < nodes.length; i++) {
    const A = nodes[i], B = nodes[i + 1], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(d[0], d[1], d[2]);
    d[0] /= L; d[1] /= L; d[2] /= L;
    const k = pad[0] * d[0] + pad[1] * d[1] + pad[2] * d[2], m = [pad[0] - k * d[0], pad[1] - k * d[1], pad[2] - k * d[2]], lm = Math.hypot(m[0], m[1], m[2]);
    m[0] /= lm; m[1] /= lm; m[2] /= lm;
    seg.push({ A, d, L, m, s: [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], r0: sec[i], r1: sec[i + 1] });
  }
  return { seg, tip: nodes[nodes.length - 1] };
}
// the distance to a chain (elliptic sections; the ends are ellipsoids): d = k0 (k0 - 1) / k1, the bound of ellipsoid() above
// blend > 0 joins the segments with a smooth minimum (the toes: no crease where two segments' sections cross); 0 is the plain minimum (the fingers)
export function chainSd(a, b, c, ch, blend = 0) {
  let best = 1e9;
  const S = ch.seg;
  for (let i = 0; i < S.length; i++) {
    const g = S[i], rx = a - g.A[0], ry = b - g.A[1], rz = c - g.A[2];
    let t = (rx * g.d[0] + ry * g.d[1] + rz * g.d[2]) / g.L; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const vx = rx - g.d[0] * t * g.L, vy = ry - g.d[1] * t * g.L, vz = rz - g.d[2] * t * g.L;
    const va = vx * g.d[0] + vy * g.d[1] + vz * g.d[2], vs = vx * g.s[0] + vy * g.s[1] + vz * g.s[2], vm = vx * g.m[0] + vy * g.m[1] + vz * g.m[2];
    const rb = g.r0[0] + (g.r1[0] - g.r0[0]) * t, rp = g.r0[1] + (g.r1[1] - g.r0[1]) * t, rk = g.r0[2] + (g.r1[2] - g.r0[2]) * t;
    const rm = vm >= 0 ? rp : rk, ra = ((t === 0 && i > 0) || (t === 1 && i < S.length - 1)) ? rb : 0.85 * rb + 0.2 * rm;   // the cap at the end of the last segment (and the first) is an ellipsoid; between segments the neighbour covers
    const ux = vs / rb, uy = vm / rm, uz = va / ra, k0 = Math.sqrt(ux * ux + uy * uy + uz * uz), k1 = Math.sqrt(ux * ux / (rb * rb) + uy * uy / (rm * rm) + uz * uz / (ra * ra)) || 1e-9;
    const d = k0 * (k0 - 1) / k1;
    best = blend > 0 && best < 1e8 ? smin(best, d, blend) : d < best ? d : best;
  }
  return best;
}
// the distance to a superellipse (exponent n; n = 2 is the ellipse, larger is squarer) in a plane: (F - 1) / |grad F|, F = (|u/ru|^n + |v/rv|^n)^(1/n)
export function superEllipse2(u, v, ru, rv, n) {
  const pu = Math.abs(u) / ru, pv = Math.abs(v) / rv, F = Math.pow(Math.pow(pu, n) + Math.pow(pv, n), 1 / n) || 1e-9, k = Math.pow(F, 1 - n);
  const gu = k * Math.pow(pu, n - 1) / ru, gv = k * Math.pow(pv, n - 1) / rv;
  return (F - 1) / (Math.hypot(gu, gv) || 1e-9);
}
// a monotone cubic through rows [y, v1, v2, ...] (no overshoot, continuous slope): returns f(y, out)
export function curveRows(rows) {
  const n = rows.length, m = rows[0].length - 1, ys = rows.map(r => r[0]);
  const sl = [];   // slopes per column
  for (let c = 1; c <= m; c++) {
    const d = [], t = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (ys[i + 1] - ys[i]));
    t[0] = d[0]; t[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    sl.push(t);
  }
  return (y, out) => {
    let i = 0;
    while (i < n - 2 && y > ys[i + 1]) i++;
    const h = ys[i + 1] - ys[i], t = (y - ys[i]) / h, t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    for (let c = 0; c < m; c++) out[c] = h00 * rows[i][c + 1] + h10 * h * sl[c][i] + h01 * rows[i + 1][c + 1] + h11 * h * sl[c][i + 1];
    return out;
  };
}
