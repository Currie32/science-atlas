// Sweeps a cord along its path (step mv-1b): an elliptical, slightly ribbed cross-section whose thickness swells and thins, so that a cord is not
// a pipe. Everything goes into one growing mesh (positions, colours, indices); normals are made from the triangles. Pure; 1 unit = 1 mm.
import { noise, add, scl, sub, unit, dot, cross, len } from './mitralSurface.js';

export const meshParts = () => ({ P: [], COL: [], IDX: [] });

const catmull = (a, b, c, d, t) => [0, 1, 2].map(k => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t));

// an even spacing along a path through its points (a smooth curve through them), with every per-point number carried along
export function resample(pts, per, step) {
  const dense = [], N = 6;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < N; k++) dense.push({ p: catmull(a, b, c, d, k / N), s: i + k / N });
  }
  dense.push({ p: pts[pts.length - 1], s: pts.length - 1 });
  const acc = [0];
  for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + len(sub(dense[i].p, dense[i - 1].p)));
  const total = acc[acc.length - 1], n = Math.max(2, Math.round(total / step) + 1), out = { pts: [], per: Object.fromEntries(Object.keys(per).map(k => [k, []])), s: [] };
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = total * i / (n - 1);
    while (j < dense.length - 2 && acc[j + 1] < s) j++;
    const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1);
    out.pts.push(add(dense[j].p, scl(sub(dense[j + 1].p, dense[j].p), t)));
    const at = dense[j].s + (dense[j + 1].s - dense[j].s) * t, k0 = Math.min(pts.length - 1, Math.floor(at)), k1 = Math.min(pts.length - 1, k0 + 1), f = at - k0;
    for (const key of Object.keys(per)) {
      const x = per[key][k0], y = per[key][k1];
      out.per[key].push(Array.isArray(x) || Array.isArray(y) ? mixVec(x, y, f) : x + (y - x) * f);
    }
    out.s.push(s);
  }
  return out;
}
const mixVec = (a, b, f) => (a && b ? add(a, scl(sub(b, a), f)) : a || b || null);

// pts, r (equivalent radius), e (flatness: width / thickness), major (the direction of the width, or null) and w (how much `major` counts,
// 0..1) per point; `tint(i, s, theta)` gives a colour; sides; seed picks the pattern; cap: a rounded tip at that end
export function sweep(out, { pts, r, e, major, w, sides = 8, seed = 0, tint, capStart = false, capEnd = false }) {
  const n = pts.length, first = out.P.length / 3;
  const T = pts.map((p, i) => unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let N = unit(cross(T[0], Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  let s = 0, before = null;   // the width's direction at the last point that lined up with `major` (its sign must not flip)
  const frames = [];
  for (let i = 0; i < n; i++) {
    if (i) s += len(sub(pts[i], pts[i - 1]));
    N = unit(sub(N, scl(T[i], dot(N, T[i]))));
    let axis1 = N;
    // the flat side turns slowly along the cord; near the leaflet it lines up with `major`
    const turn = 0.22 * s + seed + 1.6 * noise(s * 0.16, seed, 3.3);
    const B0 = cross(T[i], N);
    axis1 = add(scl(N, Math.cos(turn)), scl(B0, Math.sin(turn)));
    if (major && major[i] && w[i] > 0) {
      let m = unit(sub(major[i], scl(T[i], dot(major[i], T[i]))));
      if (dot(m, before || axis1) < 0) m = scl(m, -1);
      before = m;
      if (dot(axis1, m) < 0) axis1 = scl(axis1, -1);
      axis1 = unit(add(scl(axis1, 1 - w[i]), scl(m, w[i])));
    }
    frames.push({ a1: axis1, a2: cross(T[i], axis1), s });
  }
  for (let i = 0; i < n; i++) {
    const { a1, a2, s: at } = frames[i];
    // thickening and thinning along the cord
    const swell = 1 + 0.19 * noise(at * 0.42, seed * 1.7, 0.6) + 0.08 * noise(at * 1.25, seed, 8.4);
    const flat = Math.max(1, e[i] * (1 + 0.14 * noise(at * 0.3, seed, 5.5)));
    const a = r[i] * swell * Math.sqrt(flat), b = r[i] * swell / Math.sqrt(flat);
    for (let k = 0; k < sides; k++) {
      const th = (k / sides) * 2 * Math.PI;
      const rib = 1 + 0.09 * Math.cos(3 * th + seed + 0.35 * at) + 0.05 * Math.cos(5 * th - 2 * seed);
      const q = add(pts[i], add(scl(a1, a * rib * Math.cos(th)), scl(a2, b * rib * Math.sin(th))));
      out.P.push(...q);
      out.COL.push(...tint(i, at, th));
    }
  }
  const at = (i, k) => first + i * sides + (k % sides);
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sides; k++) {
    out.IDX.push(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k + 1), at(i + 1, k));
  }
  const cap = (i, dir) => {
    const id = out.P.length / 3;
    out.P.push(...add(pts[i], scl(T[i], dir * r[i] * 0.8)));
    out.COL.push(...tint(i, frames[i].s, 0));
    for (let k = 0; k < sides; k++) out.IDX.push(...(dir > 0 ? [at(i, k), at(i, k + 1), id] : [at(i, k + 1), at(i, k), id]));
  };
  if (capStart) cap(0, -1);
  if (capEnd) cap(n - 1, 1);
}
