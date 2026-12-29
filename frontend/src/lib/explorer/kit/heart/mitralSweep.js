// Sweeps a cord along its path (step mv-1b): an elliptical, slightly ribbed cross-section whose thickness swells and thins, so that a cord is not
// a pipe. Everything goes into one growing mesh (positions, colours, indices); normals are made from the triangles. Pure; 1 unit = 1 mm.
import { createRng } from '../../rng.js';
import { noise, add, scl, sub, unit, dot, cross, len, C, mixc, mulc } from './mitralSurface.js';

export const meshParts = () => ({ P: [], COL: [], IDX: [] });

const catmull = (a, b, c, d, t) => [0, 1, 2].map(k => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t));

// an even spacing along a path through its points (a smooth curve through them), with every per-point number carried along; the last `tail`
// mm are spaced `fine` apart (the cord's end, where its outline shows against the leaflet)
export function resample(pts, per, step, tail = 0, fine = step) {
  const dense = [], N = 6;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < N; k++) dense.push({ p: catmull(a, b, c, d, k / N), s: i + k / N });
  }
  dense.push({ p: pts[pts.length - 1], s: pts.length - 1 });
  const acc = [0];
  for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + len(sub(dense[i].p, dense[i - 1].p)));
  const total = acc[acc.length - 1], out = { pts: [], per: Object.fromEntries(Object.keys(per).map(k => [k, []])), s: [] };
  const at0 = [], head = Math.max(0, total - tail), n1 = head > 0 ? Math.max(1, Math.round(head / step)) : 0, n2 = Math.max(1, Math.round((total - head) / (head < total && tail ? fine : step)));
  for (let i = 0; i < n1; i++) at0.push(head * i / n1);
  for (let i = 0; i <= n2; i++) at0.push(head + (total - head) * i / n2);
  let j = 0;
  for (const s of at0) {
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
export function sweep(out, { pts, r, e, major, w, sides = 8, seed = 0, tint, capStart = false, capEnd = false, calm = null }) {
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
    // near the leaflet (`calm` 1) no swelling and no ribs, so that the cord goes into its ridge cleanly
    const q0 = calm ? 1 - calm[i] : 1;
    const swell = 1 + q0 * (0.19 * noise(at * 0.42, seed * 1.7, 0.6) + 0.08 * noise(at * 1.25, seed, 8.4));
    const flat = Math.max(1, e[i] * (1 + 0.14 * noise(at * 0.3, seed, 5.5)));
    const a = r[i] * swell * Math.sqrt(flat), b = r[i] * swell / Math.sqrt(flat);
    for (let k = 0; k < sides; k++) {
      const th = (k / sides) * 2 * Math.PI;
      const rib = 1 + q0 * (0.09 * Math.cos(3 * th + seed + 0.35 * at) + 0.05 * Math.cos(5 * th - 2 * seed));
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

// a grid of points (nx by ny, row by row) into the mesh, each triangle turned to its own vertex's outward direction
function grid(out, nx, ny, at) {
  const first = out.P.length / 3, want = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const v = at(i, j);
    out.P.push(...v.p); out.COL.push(...v.c); want.push(v.n);
    if (out.NR) out.NR.push(...v.n);
  }
  const P = k => [out.P[k * 3], out.P[k * 3 + 1], out.P[k * 3 + 2]];
  for (let i = 0; i + 1 < nx; i++) for (let j = 0; j + 1 < ny; j++) {
    const a = first + i * ny + j, b = first + (i + 1) * ny + j;
    for (const t of [[a, b, b + 1], [a, b + 1, a + 1]]) {
      const f = cross(sub(P(t[1]), P(t[0])), sub(P(t[2]), P(t[0])));
      if (len(f) < 1e-9) continue;
      out.IDX.push(...(dot(f, want[t[0] - first]) >= 0 ? t : [t[0], t[2], t[1]]));
    }
  }
}

// the thin webs at the forks: a membrane between two branches near where they part, its free edge hollow, two faces
const along = (pts, s) => {
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = len(sub(pts[i], pts[i - 1]));
    if (d + l >= s) return add(pts[i - 1], scl(sub(pts[i], pts[i - 1]), (s - d) / (l || 1)));
    d += l;
  }
  return pts[pts.length - 1];
};
export function webGeometry(out, webs) {
  const base = mixc(C.cord, C.cordTip, 0.12);
  webs.forEach((w, wi) => {
    const rng = createRng('mitral-web-' + wi), NS = 6, NT = 6, reach = w.reach * rng.range(0.8, 1.15);
    const pt = (i, j) => { const t = j / (NT - 1), s = reach * (i / (NS - 1)) * (1 - 0.6 * Math.sin(Math.PI * t)); return add(scl(along(w.a, s), 1 - t), scl(along(w.b, s), t)); };
    for (const side of [1, -1]) {
      grid(out, NS, NT, (i, j) => {
        const p = pt(i, j), a = pt(Math.min(NS - 1, i + 1), j), b = pt(Math.max(0, i - 1), j), c = pt(i, Math.min(NT - 1, j + 1)), d = pt(i, Math.max(0, j - 1));
        let n = unit(cross(sub(a, b), sub(c, d)));
        if (!len(n)) n = [0, 0, 1];
        const q = add(p, scl(n, side * 0.025));
        return { p: q, n: scl(n, side), c: mulc(base, 1 + 0.07 * noise(q[0] * 1.6, q[1] * 1.6, q[2] * 1.6)) };
      });
    }
  });
}
