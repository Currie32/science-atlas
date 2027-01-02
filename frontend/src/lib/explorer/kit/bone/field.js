// The bone generator's pieces (step sk-1): signed distance fields (negative inside), in mm. A bone is a list of pieces joined in order:
// each is added (a union, with a blend of k mm) or cut away (a carve), and has a box so that far points skip it. Pure functions.
import { smin, tubeSd } from '../sdf.js';
import { curveRows, superEllipse2, smax } from '../body/math.js';

export { smin, smax, tubeSd, curveRows };

// the superellipse section of the body kit, kept sane at its very middle (there its slope is 0 and the plain formula gives -1e9)
export const section = (u, v, ru, rv, n) => Math.max(superEllipse2(u, v, ru, rv, n), -Math.min(ru, rv));

export const clamp = (t, a, b) => (t < a ? a : t > b ? b : t);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));

// a closed outline through the points (Catmull-Rom), `n` steps to each point: a flat array [x, y, ...]
export function smoothClosed(P, n = 4) {
  const out = [], N = P.length;
  for (let i = 0; i < N; i++) {
    const p0 = P[(i - 1 + N) % N], p1 = P[i], p2 = P[(i + 1) % N], p3 = P[(i + 2) % N];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      for (let c = 0; c < 2; c++) out.push(0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3));
    }
  }
  return out;
}
// signed distance to a closed outline (flat array), negative inside
export function polygonSd(x, y, P) {
  let best = Infinity, inside = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const ax = P[i], ay = P[i + 1], ex = P[j] - ax, ey = P[j + 1] - ay, wx = x - ax, wy = y - ay;
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-12), 0, 1), dx = wx - ex * t, dy = wy - ey * t;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
    if ((ay > y) !== (P[j + 1] > y) && x < ax + ex * (y - ay) / ey) inside = !inside;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}
// an outline's distance d2 given a thickness: half width hw at distance w from the middle plane, edges rounded with radius r (the outline stays the same at the middle)
export function roundedSlab(d2, w, hw, r) {
  const a = d2 + r, b = Math.abs(w) - hw + r;
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r;
}
export const boxOf = (points, pad = 0) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], p[c] - pad); max[c] = Math.max(max[c], p[c] + pad); }
  return [min, max];
};

// ---- the pieces: each returns { sd, box } ----
// a plate: an outline in the x-y plane [[x, y], ...], given a thickness along z about the middle zc(x, y), half width hw(x, y), edge radius r
export function plate({ outline, zc, hw, r }) {
  const P = smoothClosed(outline), xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
  const zcf = typeof zc === 'function' ? zc : () => zc, hwf = typeof hw === 'function' ? hw : () => hw;
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 2) { const c = zcf(P[i], P[i + 1]), h = hwf(P[i], P[i + 1]); z0 = Math.min(z0, c - h); z1 = Math.max(z1, c + h); }
  return {
    sd: (x, y, z) => roundedSlab(polygonSd(x, y, P), z - zcf(x, y), hwf(x, y), r),
    box: [[Math.min(...xs) - 2, Math.min(...ys) - 2, z0 - 2], [Math.max(...xs) + 2, Math.max(...ys) + 2, z1 + 2]],
  };
}
// a round bar or ridge along points, with one radius each
export function bar(points, radii) {
  const P = points.flat(), R = radii.length === points.length ? radii : points.map(() => radii[0]);
  return { sd: (x, y, z) => tubeSd(x, y, z, P, R), box: boxOf(points, Math.max(...R)) };
}
// an ellipsoid with its own axes [a, b, c] (unit, square to each other) and radii
export function blob(c, radii, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
  const [rx, ry, rz] = radii, [A, B, C] = axes, big = Math.max(rx, ry, rz);
  return {
    sd: (x, y, z) => {
      const dx = x - c[0], dy = y - c[1], dz = z - c[2];
      const u = dx * A[0] + dy * A[1] + dz * A[2], v = dx * B[0] + dy * B[1] + dz * B[2], w = dx * C[0] + dy * C[1] + dz * C[2];
      const k0 = Math.hypot(u / rx, v / ry, w / rz), k1 = Math.hypot(u / (rx * rx), v / (ry * ry), w / (rz * rz)) || 1e-9;
      return k0 * (k0 - 1) / k1;
    },
    box: boxOf([c], big),
  };
}
export const ball = (c, r) => ({ sd: (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r, box: boxOf([c], r) });

// distance from a point to a box (0 inside): never more than the distance to what is in the box
export function boxDistance(x, y, z, [min, max]) {
  const dx = Math.max(min[0] - x, x - max[0], 0), dy = Math.max(min[1] - y, y - max[1], 0), dz = Math.max(min[2] - z, z - max[2], 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
// the pieces in order: { sd, box, k, cut }
export function joinPieces(pieces) {
  const box = boxOf(pieces.filter(p => !p.cut).flatMap(p => p.box), 2);
  const sd = (x, y, z) => {
    let d = 1e9;
    for (const p of pieces) {
      const k = p.k || 0, far = boxDistance(x, y, z, p.box);
      // a piece is skipped only from outside its box: inside it, it may be deeper than anything before it (a carve above all)
      if (far > 0 && (p.cut ? far > k - d : far > d + k)) continue;
      // outside its box a piece is never nearer than the box: without this the rough distances of ellipsoids would leave a step where skipping starts
      const e = far > 0 ? Math.max(p.sd(x, y, z), far) : p.sd(x, y, z);
      if (p.cut) d = k ? smax(d, -e, k) : Math.max(d, -e);
      else d = k ? smin(d, e, k) : Math.min(d, e);
    }
    return d;
  };
  return { sd, box };
}

// how far the shape reaches: along the line from `from` in direction `dir` (unit), the first distance at which it is inside (stepping by the field
// itself), or null; used to set a piece from what the bone must measure
export function firstInside(sd, from, dir, max) {
  for (let t = 0; t <= max; ) {
    const d = sd(from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t);
    if (d < 0.05) return t;
    t += Math.max(d * 0.8, 0.1);
  }
  return null;
}
// the lowest and highest coordinate `axis` (0 x, 2 z) of the shape at height y, looked for on lines 1 mm apart within `half` of the centre
export function sectionReach(sd, y, axis, centre, half = 32, far = 55) {
  const other = 2 - axis;
  let lo = Infinity, hi = -Infinity;
  for (let s = -half; s <= half; s += 1) for (const sign of [1, -1]) {
    const from = [0, y, 0], dir = [0, 0, 0];
    from[other] = centre[other] + s; from[axis] = centre[axis] + sign * far; dir[axis] = -sign;
    const t = firstInside(sd, from, dir, far * 2);
    if (t === null) continue;
    const at = from[axis] - sign * t;
    if (sign > 0) hi = Math.max(hi, at); else lo = Math.min(lo, at);
  }
  return [lo, hi];
}

// the lowest and highest distance along `u` from `o` of the section through o spanned by u and v (unit, square to each other), counting only
// what lies within `reach` of o, looked for on lines 1 mm apart
export function planeReach(sd, o, u, v, reach = 23) {
  let lo = Infinity, hi = -Infinity;
  for (let s = -reach + 0.5; s < reach; s += 1) for (const sign of [1, -1]) {
    const far = Math.sqrt(reach * reach - s * s), from = [0, 1, 2].map(i => o[i] + v[i] * s + u[i] * sign * far);
    const t = firstInside(sd, from, [-u[0] * sign, -u[1] * sign, -u[2] * sign], 2 * far);
    if (t === null || t === 0) continue;   // (0: the line starts inside something that runs on past the reach)
    if (sign > 0) hi = Math.max(hi, far - t); else lo = Math.min(lo, t - far);
  }
  return [lo, hi];
}
