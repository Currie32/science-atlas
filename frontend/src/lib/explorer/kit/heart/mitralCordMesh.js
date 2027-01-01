// Meshes one cord tree (step mv-1d) as ONE closed surface: from inside the muscle's tendon cap, through every fork, to under the leaflet's
// ridge. One signed distance field per tree: each limb of the tree is a chain of flattened round cones along its centre line, the limbs are
// joined by a smooth union whose reach follows the branch's own radius (so that a fork is a soft Y with a thin web), and at the muscle the
// muscle's own field is one more member of the union (so the root widens into the cap with no rim). The field is meshed with marching cubes
// on a sparse grid round the lines only, and simplified (meshoptimizer) with the field's normals. Pure and seeded; 1 unit = 1 mm.
// The smooth union's reach, the flattening and the meshing numbers are our own drawing choices; no source gives them.
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import { noise, add, scl, sub, unit, dot, cross, len, mix, C, mixc, mulc, clamp } from './mitralSurface.js';
import { smooth } from './mitralLeaflets.js';

await MeshoptSimplifier.ready;

export const CELL = 0.1;          // mm: the grid
const BLOCK = 5;                  // cells a side: the grid is kept in blocks, and only those near the lines are made
const THIN = 0.1;                 // mm: no half width thinner than this (thinner would break into pieces on the grid)
const KFORK = 1.5;                // the union's reach at a fork, times the thinner limb's radius
const FAR = 0.45;                 // mm
const SPECK = 60;                 // triangles: a smaller loose piece is dropped
const KMAX = 0.9;                 // mm: no reach longer than this (a block's lists hold everything that comes this near)
const ERROR = 0.0285, NORMALS = 0.025;   // the simplifier's error (mm) and the weight of the field's normals in it (mm per unit of turn)
const ROOT_SHRINK = 0.07, ROOT_REACH = 1.0;   // the muscle's field lies this far under its surface, and the union's reach there
const FACE_SHRINK = 0.09, FACE_REACH = 0.5, FACE_DEPTH = 0.4, FACE_OVER = 0.025;
const FACE_CLIP = 0.4, ROOT_CLIP = 0.75;  // how far from the limbs the two members reach (beyond it they would only be hidden surface)   // the same at the leaflet, and how deep its member goes

// ----- a smooth curve through a tube's points, sampled evenly, with every per-point number carried along -----
const catmull = (a, b, c, d, t) => [0, 1, 2].map(k => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t));
const mixVec = (a, b, f) => (a && b ? add(a, scl(sub(b, a), f)) : a || b || null);
function resample(pts, per, step, tail = 0, fine = step) {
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
    const t = clamp((s - acc[j]) / (acc[j + 1] - acc[j] || 1));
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

// ----- a limb: the sampled line, its radius (swelling and thinning), flatness and the direction of its width -----
function limbOf(t, seed) {
  const rs = resample(t.pts, { r: t.r, e: t.e, major: t.major, w: t.w }, 0.45, t.ins ? 2.6 : 0, 0.2);
  const pts = rs.pts, n = pts.length, total = rs.s[n - 1];
  const T = pts.map((p, i) => unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let N = unit(cross(T[0], Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), before = null;
  const out = { pts, s: rs.s, total, a: [], b: [], width: [], ins: !!t.ins, end: t.end, muscle: t.muscle, seed, frame: [], r: t.r[t.r.length - 1] };
  for (let i = 0; i < n; i++) {
    N = unit(sub(N, scl(T[i], dot(N, T[i]))));
    const at = rs.s[i], turn = 0.22 * at + seed + 1.6 * noise(at * 0.16, seed, 3.3);
    let axis = add(scl(N, Math.cos(turn)), scl(cross(T[i], N), Math.sin(turn)));
    const m = rs.per.major[i];
    if (m && rs.per.w[i] > 0) {
      let w = unit(sub(m, scl(T[i], dot(m, T[i]))));
      if (dot(w, before || axis) < 0) w = scl(w, -1);
      before = w;
      if (dot(axis, w) < 0) axis = scl(axis, -1);
      axis = unit(add(scl(axis, 1 - rs.per.w[i]), scl(w, rs.per.w[i])));
    }
    // thickening and thinning along the cord; near the leaflet none, so that the cord goes into its ridge cleanly
    const q0 = t.ins ? 1 - smooth(total - 3.5, total - 1.5, at) : 1;
    const swell = 1 + q0 * (0.1 * noise(at * 0.36, seed * 1.7, 0.6) + 0.015 * noise(at * 1.1, seed, 8.4));
    const flat = Math.max(1, rs.per.e[i] * (1 + 0.1 * noise(at * 0.3, seed, 5.5)));
    const r = rs.per.r[i] * swell;
    out.a.push(Math.max(THIN, r * Math.sqrt(flat)));
    out.b.push(Math.max(THIN, r / Math.sqrt(flat)));
    out.width.push(axis);
    out.frame.push({ t: T[i], n: N });
  }
  return out;
}

// the segments of a limb, ready for the field
function segmentsOf(L) {
  const out = [];
  for (let i = 0; i + 1 < L.pts.length; i++) {
    const p = L.pts[i], q = L.pts[i + 1], d = sub(q, p), l2 = dot(d, d) || 1e-9, dir = unit(d);
    let m = add(L.width[i], L.width[i + 1]);
    m = unit(sub(m, scl(dir, dot(m, dir))));
    const n = cross(dir, m);
    const reach = Math.max(L.a[i], L.a[i + 1]);
    out.push({ i, p, d, l2, dir, m, n, a0: L.a[i], a1: L.a[i + 1], b0: L.b[i], b1: L.b[i + 1], reach, cx: p[0] + d[0] / 2, cy: p[1] + d[1] / 2, cz: p[2] + d[2] / 2, out: reach + Math.sqrt(l2) / 2 });
  }
  return out;
}

// the distance (and its direction) from x to the nearest piece of one limb's segments; `hit` collects where on the limb it is
function limbAt(segs, x, y, z, hit) {
  let best = 1e9;
  for (let s = 0; s < segs.length; s++) {
    const g = segs[s], far = best + g.out;
    // (no point of the piece is nearer than its middle's distance less its own size)
    if (far < 0 || (x - g.cx) ** 2 + (y - g.cy) ** 2 + (z - g.cz) ** 2 > far * far) continue;
    const qx = x - g.p[0], qy = y - g.p[1], qz = z - g.p[2];
    let t = (qx * g.d[0] + qy * g.d[1] + qz * g.d[2]) / g.l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const vx = qx - g.d[0] * t, vy = qy - g.d[1] * t, vz = qz - g.d[2] * t;
    const vm = vx * g.m[0] + vy * g.m[1] + vz * g.m[2], vn = vx * g.n[0] + vy * g.n[1] + vz * g.n[2], vt = vx * g.dir[0] + vy * g.dir[1] + vz * g.dir[2];
    const a = g.a0 + (g.a1 - g.a0) * t, b = g.b0 + (g.b1 - g.b0) * t;
    const L = Math.sqrt(vm * vm + vn * vn + vt * vt);
    const q = Math.sqrt((vm / a) ** 2 + (vn / b) ** 2 + (vt / b) ** 2);
    const d = L > 1e-9 ? L * (1 - 1 / q) : -b;
    if (d < best) {
      best = d;
      if (hit) {
        const gm = vm / (a * a), gn = vn / (b * b), gt = vt / (b * b), l = Math.sqrt(gm * gm + gn * gn + gt * gt) || 1;
        hit.gx = (gm * g.m[0] + gn * g.n[0] + gt * g.dir[0]) / l; hit.gy = (gm * g.m[1] + gn * g.n[1] + gt * g.dir[1]) / l; hit.gz = (gm * g.m[2] + gn * g.n[2] + gt * g.dir[2]) / l;
        hit.seg = g; hit.t = t; hit.r = Math.sqrt(a * b); hit.d = d;
        hit.vm = vm; hit.vn = vn;
      }
    }
  }
  return best;
}

// The field of a tree: the smooth union of its limbs, and at the root of the muscle's field. The reach of a union grows with the angle
// between the two surfaces' directions: none where two limbs lie one in the other (the start of a fork, where a plain smooth union would
// swell into a knob), all of it at a crotch.
// ----- fields kept on a coarse grid: the muscle's and the leaflet's face are smooth at this size, so they are read once per node -----
// sample(x, y, z) -> the value; -> (x, y, z, out) the value between the nodes (trilinear), and in `out` its direction
export function gridField(sample, cell) {
  const nodes = new Map(), off = 1 << 12;
  const node = (i, j, k) => {
    const id = ((i + off) * (1 << 13) + (j + off)) * (1 << 13) + (k + off);
    let v = nodes.get(id);
    if (v === undefined) { v = sample(i * cell, j * cell, k * cell); nodes.set(id, v); }
    return v;
  };
  let li = NaN, lj = 0, lk = 0, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0;   // the last cell asked for (the next point is often in it)
  return (x, y, z, out) => {
    const i = Math.floor(x / cell), j = Math.floor(y / cell), k = Math.floor(z / cell), fx = x / cell - i, fy = y / cell - j, fz = z / cell - k;
    if (i !== li || j !== lj || k !== lk) {
      li = i; lj = j; lk = k;
      a = node(i, j, k); b = node(i + 1, j, k); c = node(i, j + 1, k); d = node(i + 1, j + 1, k);
      e = node(i, j, k + 1); f = node(i + 1, j, k + 1); g = node(i, j + 1, k + 1); h = node(i + 1, j + 1, k + 1);
    }
    const x00 = a + (b - a) * fx, x10 = c + (d - c) * fx, x01 = e + (f - e) * fx, x11 = g + (h - g) * fx;
    const y0 = x00 + (x10 - x00) * fy, y1 = x01 + (x11 - x01) * fy;
    if (out) {
      const gx = ((b - a) * (1 - fy) + (d - c) * fy) * (1 - fz) + ((f - e) * (1 - fy) + (h - g) * fy) * fz;
      const gy = (x10 - x00) * (1 - fz) + (x11 - x01) * fz, gz = y1 - y0;
      const l = Math.hypot(gx, gy, gz) || 1;
      out.gx = gx / l; out.gy = gy / l; out.gz = gz / l;
    }
    return y0 + (y1 - y0) * fz;
  };
}

// ----- the leaflet's face round where a limb goes in, as one more member -----
// face: { origin, across, toRing, normal, grid } where grid[i][j] is a point { p, n, c } of the face (or null). The face round an end is a
// height over the plane of the frame: the grid's triangles are laid onto a regular raster there (with their normals and colours), and a
// point's distance is its height over the raster
function faceMember(L, face) {
  const at = L.pts[L.pts.length - 1], radius = 0.9 + 2.0 * L.r, step = 0.09, half = 3.6, n = Math.ceil(2 * half / step) + 1;
  const Z = new Float32Array(n * n).fill(NaN), NZ = new Float32Array(n * n).fill(1), DATA = new Float32Array(n * n * 6);   // normal, colour
  const local = p => { const q = sub(p, face.origin); return [dot(q, face.across), dot(q, face.toRing), dot(q, face.normal)]; };
  const tri = (qa, qb, qc) => {
    const a = local(qa.p), b = local(qb.p), c = local(qc.p);
    const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(det) < 1e-9) return;
    // the slope of the triangle: how much its normal leans off the frame's
    const zx = ((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / det, zy = ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0])) / det;
    const nz = 1 / Math.sqrt(1 + zx * zx + zy * zy);
    const lo = [0, 1].map(k => Math.max(0, Math.ceil((Math.min(a[k], b[k], c[k]) + half) / step - 1e-6))), hi = [0, 1].map(k => Math.min(n - 1, Math.floor((Math.max(a[k], b[k], c[k]) + half) / step + 1e-6)));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) {
      const x = i * step - half, y = j * step - half;
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue;
      const z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v;
      if (!(Z[i * n + j] >= z)) {
        Z[i * n + j] = z; NZ[i * n + j] = nz;
        for (let k = 0; k < 3; k++) { DATA[(i * n + j) * 6 + k] = qa.n[k] * (1 - u - v) + qb.n[k] * u + qc.n[k] * v; DATA[(i * n + j) * 6 + 3 + k] = qa.c[k] * (1 - u - v) + qb.c[k] * u + qc.c[k] * v; }
      }
    }
  };
  const G = face.grid;
  for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < G[i].length; j++) {
    const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1];
    if (a && b && c) tri(a, b, c);
    if (a && c && d) tri(a, c, d);
  }
  // the raster's cells round (x, y): weights of those on the face
  const around = (x, y) => {
    const fi = (x + half) / step, fj = (y + half) / step, i = Math.floor(fi), j = Math.floor(fj), out = [];
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return out;
    for (const [a, b, k] of [[0, 0, (1 - (fi - i)) * (1 - (fj - j))], [1, 0, (fi - i) * (1 - (fj - j))], [0, 1, (1 - (fi - i)) * (fj - j)], [1, 1, (fi - i) * (fj - j)]]) {
      const id = (i + a) * n + j + b;
      if (Z[id] === Z[id]) out.push([id, k]);
    }
    return out;
  };
  // the height of p over the face, or 1 past the face's edge
  const height = p => {
    const [x, y, z] = local(p);
    let sum = 0, w = 0, slope = 0;
    for (const [id, k] of around(x, y)) { sum += k * Z[id]; slope += k * NZ[id]; w += k; }
    return w < 0.5 ? 1 : (z - sum / w) * (slope / w);
  };
  const value = gridField((px, py, pz) => {
    const h = height([px, py, pz]);
    // a thin slab under the face (the leaflet is thin: nothing may come out on its other side)
    return Math.max(h, -h - FACE_DEPTH);
  }, 0.14);
  const member = { at, radius, gx: 0, gy: 0, gz: 1 };
  // -> the face's normal and colour under p, and how far p stands off it
  member.look = p => {
    const [x, y] = local(p), list = around(x, y);
    let w = 0;
    const d = [0, 0, 0, 0, 0, 0];
    for (const [id, k] of list) { w += k; for (let q = 0; q < 6; q++) d[q] += k * DATA[id * 6 + q]; }
    if (w < 0.5) return null;
    return { n: unit([d[0], d[1], d[2]]), colour: [d[3] / w, d[4] / w, d[5] / w], above: height(p) };
  };
  member.sd = (x, y, z) => {
    const ball = Math.hypot(x - at[0], y - at[1], z - at[2]) - radius;
    if (ball > 0.6) { const l = ball + radius; member.gx = (x - at[0]) / l; member.gy = (y - at[1]) / l; member.gz = (z - at[2]) / l; return ball; }
    // cut round by a ball
    const m = value(x, y, z, member), k = 0.2, w = Math.max(k - Math.abs(m - ball), 0) / k;
    return Math.max(m, ball) + w * w * k * 0.25;
  };
  return member;
}

function fieldOf(limbs, root) {
  const h = { gx: 0, gy: 0, gz: 0, r: 0, d: 0, seg: null, t: 0, vm: 0, vn: 0 };
  // (every member must give the same value and direction at a point, whatever was asked before: two blocks share their points)
  const radial = (x, y, z, c, out) => { const l = Math.hypot(x - c[0], y - c[1], z - c[2]) || 1; out.gx = (x - c[0]) / l; out.gy = (y - c[1]) / l; out.gz = (z - c[2]) / l; };
  const muscle = (x, y, z, out) => {
    const ball = Math.hypot(x - root.at[0], y - root.at[1], z - root.at[2]) - root.radius;
    if (ball > 1) { radial(x, y, z, root.at, out); return ball; }
    const m = root.sd(x, y, z, out) + ROOT_SHRINK;
    const k = 0.4, hh = Math.max(k - Math.abs(m - ball), 0) / k;
    return Math.max(m, ball) + hh * hh * k * 0.25;   // the union's twin: the part inside both, with a rounded edge
  };
  // -> the value; `out` (if given) also gets the direction of steepest rise
  return (lists, x, y, z, out) => {
    let D = 1e9, gx = 0, gy = 0, gz = 0, r = 1;
    // ri: the radius of the new limb (0 for the muscle and the face, which have their own `reach`)
    const join = (d, ex, ey, ez, ri, reach = 0) => {
      if (D > 1e8) { D = d; gx = ex; gy = ey; gz = ez; r = ri || r; return; }
      const c = gx * ex + gy * ey + gz * ez, turn = clamp((1 - c) * 0.8, 0, 1.4);
      const k = Math.min(KMAX, reach ? reach * (reach === FACE_REACH ? 1 : turn) : KFORK * Math.min(ri, r) * turn) + 1e-4;
      if (d > D + k) return;
      const blend = Math.max(k - Math.abs(D - d), 0) / k;
      const w = d < D ? 1 - blend / 2 : blend / 2;   // the share of the new one
      gx += (ex - gx) * w; gy += (ey - gy) * w; gz += (ez - gz) * w;
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (d < D && ri) r = ri;
      D = Math.min(D, d) - blend * blend * k * 0.25;
    };
    for (let i = 0; i < limbs.length; i++) {
      const list = lists[i];
      if (!list || !list.length) continue;
      const d = limbAt(list, x, y, z, h);
      if (d > 1.5) continue;
      join(d, h.gx, h.gy, h.gz, h.r);
    }
    // the faces round the ends are one surface seen several times: the nearest of them, joined once
    let fd = 1.5, near = null;
    for (const f of lists[limbs.length + 1] || []) {
      const d = f.sd(x, y, z);
      if (d < fd) { fd = d; near = f; }
    }
    // by the cord the face lies just over the leaflet (so that its ridge cannot stand before the cord's end as a step), further off under
    if (near) {
      const lifted = fd + FACE_SHRINK - (FACE_SHRINK + FACE_OVER) * (1 - smooth(0.05, 0.3, D));
      if (lifted > D - FACE_CLIP) join(lifted, near.gx, near.gy, near.gz, 0, FACE_REACH);
      else join(D - FACE_CLIP, gx, gy, gz, 0, FACE_REACH);
    }
    if (root && lists[limbs.length]) {
      // only round the limbs, as at the leaflet
      const g = root.dir, d = muscle(x, y, z, g), clip = D - ROOT_CLIP;
      if (Math.max(d, clip) < 1.5) { if (d > clip) join(d, g.gx, g.gy, g.gz, 0, ROOT_REACH); else join(clip, gx, gy, gz, 0, ROOT_REACH); }
    }
    if (out) { out.gx = gx; out.gy = gy; out.gz = gz; }
    return Math.min(D, 1.5);
  };
}

// ----- marching cubes on the blocks near the lines -----
const CO = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EB = [[0, 0, 0, 0], [1, 0, 0, 1], [0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 1, 1], [0, 1, 1, 0], [0, 0, 1, 1], [0, 0, 0, 2], [1, 0, 0, 2], [1, 1, 0, 2], [0, 1, 0, 2]];

function surface(field, limbs, segs, root, faces) {
  const size = BLOCK * CELL, margin = KMAX + 0.1;
  const blocks = new Map();   // "i,j,k" -> the segments of each limb that come near
  const touch = (lo, hi, l, s) => {
    for (let i = Math.floor(lo[0] / size); i <= Math.floor(hi[0] / size); i++)
      for (let j = Math.floor(lo[1] / size); j <= Math.floor(hi[1] / size); j++)
        for (let k = Math.floor(lo[2] / size); k <= Math.floor(hi[2] / size); k++) {
          const key = i + ',' + j + ',' + k;
          let e = blocks.get(key);
          if (!e) { e = { i, j, k, lists: Array.from({ length: limbs.length + 2 }, () => null) }; blocks.set(key, e); }
          if (s === null) e.lists[l] = true;
          else (e.lists[l] || (e.lists[l] = [])).push(s);
        }
  };
  segs.forEach((list, l) => list.forEach(g => {
    const q = add(g.p, g.d), m = g.reach + margin;
    touch([0, 1, 2].map(k => Math.min(g.p[k], q[k]) - m), [0, 1, 2].map(k => Math.max(g.p[k], q[k]) + m), l, g);
  }));
  if (root) touch(root.at.map(v => v - root.radius - margin), root.at.map(v => v + root.radius + margin), limbs.length, null);
  for (const f of faces) touch(f.at.map(v => v - f.radius - margin), f.at.map(v => v + f.radius + margin), limbs.length + 1, f);
  const P = [], IDX = [], cache = new Map(), N = BLOCK + 1, F = new Float64Array(N * N * N), ev = new Int32Array(12);
  const off = 1 << 12, key = (x, y, z, ax) => (((x + off) * (1 << 13) + (y + off)) * (1 << 13) + (z + off)) * 3 + ax;
  for (const block of [...blocks.values()].sort((a, b) => a.i - b.i || a.j - b.j || a.k - b.k)) {
    const bx = block.i * BLOCK, by = block.j * BLOCK, bz = block.k * BLOCK;
    const centre = field(block.lists, (bx + BLOCK / 2) * CELL, (by + BLOCK / 2) * CELL, (bz + BLOCK / 2) * CELL);
    if (Math.abs(centre) > size * 1.6 + 0.2) continue;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0, v = 0; x < N; x++) {
      // beside a point far from the surface the next one is as far (no surface can lie between them)
      v = x && Math.abs(v) > FAR && x % 2 ? v : field(block.lists, (bx + x) * CELL, (by + y) * CELL, (bz + z) * CELL);
      F[x + y * N + z * N * N] = Math.abs(v) < 1e-6 ? 1e-6 : v;
    }
    const vertex = (cx, cy, cz, e) => {
      const [ox, oy, oz, ax] = EB[e], x = cx + ox, y = cy + oy, z = cz + oz, id = key(bx + x, by + y, bz + z, ax);
      let got = cache.get(id);
      if (got !== undefined) return got;
      const x2 = x + (ax === 0 ? 1 : 0), y2 = y + (ax === 1 ? 1 : 0), z2 = z + (ax === 2 ? 1 : 0);
      const f1 = F[x + y * N + z * N * N], f2 = F[x2 + y2 * N + z2 * N * N];
      const t = Math.abs(f2 - f1) < 1e-12 ? 0.5 : clamp(f1 / (f1 - f2), 0.02, 0.98);
      got = P.length / 3;
      P.push((bx + x + (x2 - x) * t) * CELL, (by + y + (y2 - y) * t) * CELL, (bz + z + (z2 - z) * t) * CELL);
      cache.set(id, got);
      return got;
    };
    for (let cz = 0; cz < BLOCK; cz++) for (let cy = 0; cy < BLOCK; cy++) for (let cx = 0; cx < BLOCK; cx++) {
      let ci = 0;
      for (let k = 0; k < 8; k++) if (F[cx + CO[k][0] + (cy + CO[k][1]) * N + (cz + CO[k][2]) * N * N] < 0) ci |= 1 << k;
      if (edgeTable[ci] === 0) continue;
      for (let e = 0; e < 12; e++) if (edgeTable[ci] & (1 << e)) ev[e] = vertex(cx, cy, cz, e);
      for (let t = 0; triTable[ci * 16 + t] !== -1; t += 3) IDX.push(ev[triTable[ci * 16 + t]], ev[triTable[ci * 16 + t + 1]], ev[triTable[ci * 16 + t + 2]]);
    }
  }
  // the table winds every triangle the same way: turn all of them if that way is inward
  let vol = 0;
  for (let t = 0; t < IDX.length; t += 3) {
    const a = IDX[t] * 3, b = IDX[t + 1] * 3, c = IDX[t + 2] * 3;
    vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  if (vol < 0) for (let t = 0; t < IDX.length; t += 3) { const s = IDX[t + 1]; IDX[t + 1] = IDX[t + 2]; IDX[t + 2] = s; }
  return { P: new Float32Array(P), IDX: new Uint32Array(IDX), blocks };
}

// Two triangles on the same three vertices facing opposite ways (a sliver folded onto itself) both go, and so do specks: pieces of a few
// triangles that the grid leaves where a surface is thinner than a cell.
function tidy(index, nv) {
  const seen = new Map(), drop = new Set();
  for (let t = 0; t < index.length; t += 3) {
    const k = [index[t], index[t + 1], index[t + 2]].sort((a, b) => a - b).join(',');
    if (seen.has(k)) { drop.add(seen.get(k)); drop.add(t); } else seen.set(k, t);
  }
  const kept = index.filter((_, i) => !drop.has(i - (i % 3)));
  const par = Array.from({ length: nv }, (_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let t = 0; t < kept.length; t += 3) { par[find(kept[t])] = find(kept[t + 1]); par[find(kept[t + 1])] = find(kept[t + 2]); }
  const size = new Map();
  for (let t = 0; t < kept.length; t += 3) size.set(find(kept[t]), (size.get(find(kept[t])) || 0) + 1);
  return kept.filter((_, i) => size.get(find(kept[i - (i % 3)])) >= SPECK);
}
// is every edge used once each way?
function closed(index) {
  const uses = new Map();
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = index[t + k], b = index[t + (k + 1) % 3], key = a < b ? a * 1e7 + b : b * 1e7 + a;
    uses.set(key, (uses.get(key) || 0) + (a < b ? 1 : 1000));
  }
  for (const u of uses.values()) if (u !== 1001) return false;
  return true;
}

// The simplifier can pinch a thin part into an edge shared by four triangles, two sheets touching along it. Each sheet then gets its own
// middle point on that edge, a little toward itself, so that every edge is again shared by two. P and NA are plain arrays and grow.
function unpinch(index, P, NA) {
  const uses = new Map(), tri = Array.from(index);
  for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = tri[t + k], b = tri[t + (k + 1) % 3], key = a < b ? a * 1e7 + b : b * 1e7 + a;
    (uses.get(key) || uses.set(key, []).get(key)).push(t);
  }
  const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], split = new Set();
  for (const [key, list] of uses) {
    if (list.length === 2) continue;
    const a = Math.floor(key / 1e7), b = key % 1e7, A = at(a), axis = unit(sub(at(b), A));
    const third = t => [0, 1, 2].map(k => tri[t + k]).find(v => v !== a && v !== b);
    const live = list.filter(t => !split.has(t));
    if (live.length !== list.length || live.length % 2) continue;
    const away = t => { const q = sub(at(third(t)), A); return unit(sub(q, scl(axis, dot(q, axis)))); };
    const e1 = away(live[0]), e2 = cross(axis, e1);
    const order = live.map(t => ({ t, angle: Math.atan2(dot(away(t), e2), dot(away(t), e1)), way: [0, 1, 2].some(k => tri[t + k] === a && tri[t + (k + 1) % 3] === b) }))
      .sort((x, y) => x.angle - y.angle);
    if (order[0].way === order[1].way) order.push(order.shift());
    for (let i = 0; i < order.length; i += 2) {
      const pair = [order[i].t, order[i + 1].t], mid = P.length / 3;
      const lean = scl(add(away(pair[0]), away(pair[1])), 0.008), M = add(mix(A, at(b), 0.5), lean);
      P.push(...M);
      NA.push(...unit([NA[a * 3] + NA[b * 3], NA[a * 3 + 1] + NA[b * 3 + 1], NA[a * 3 + 2] + NA[b * 3 + 2]]));
      for (const t of pair) {
        const v = [tri[t], tri[t + 1], tri[t + 2]], k = [0, 1, 2].find(k => (v[k] === a && v[(k + 1) % 3] === b) || (v[k] === b && v[(k + 1) % 3] === a));
        const x = v[k], y = v[(k + 1) % 3], z = v[(k + 2) % 3];
        tri[t] = x; tri[t + 1] = mid; tri[t + 2] = z;
        tri.push(mid, y, z);
        split.add(t);
      }
    }
  }
  return tri;
}

// ----- one tree -----
// tree: { tubes, root?: { at, sd, dir, radius, colour(x, y, z) } }; sd is the muscle's field (gridField; it gives its direction in `dir`);
// samples(end) -> the leaflet's face round an end (faceMember)
// -> { position, normal, color, index, limbs }
export function treeMesh(tree, { samples, index: ti }) {
  const limbs = tree.tubes.map((t, i) => limbOf(t, ((ti * 7 + i) * 2.399) % 6.283));
  const segs = limbs.map(segmentsOf);
  const root = tree.root || null;
  const faces = limbs.filter(L => L.ins).map(L => (L.face = faceMember(L, samples(L.end))));
  const field = fieldOf(limbs, root);
  const mesh = surface(field, limbs, segs, root, faces);

  // the field's direction at every point of the marched surface, for the simplifier and the shading
  const size = BLOCK * CELL, out = { gx: 0, gy: 0, gz: 0 };
  const blockAt = (x, y, z) => mesh.blocks.get(Math.floor(x / size) + ',' + Math.floor(y / size) + ',' + Math.floor(z / size));
  const nv = mesh.P.length / 3, NA = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const x = mesh.P[v * 3], y = mesh.P[v * 3 + 1], z = mesh.P[v * 3 + 2], b = blockAt(x, y, z);
    if (!b) continue;
    field(b.lists, x, y, z, out);
    NA[v * 3] = out.gx; NA[v * 3 + 1] = out.gy; NA[v * 3 + 2] = out.gz;
  }
  const [out1] = MeshoptSimplifier.simplifyWithAttributes(mesh.IDX, mesh.P, 3, NA, 3, [NORMALS, NORMALS, NORMALS], null, 0, ERROR, ['ErrorAbsolute']);
  const P = Array.from(mesh.P), NN = Array.from(NA);
  let simple = unpinch(tidy(out1, nv), P, NN);
  for (let i = 0; i < 3 && !closed(simple); i++) simple = unpinch(simple, P, NN);
  const ids = new Map(), position = [], normal = [], index = [];
  for (const v of simple) {
    let id = ids.get(v);
    if (id === undefined) {
      id = ids.size; ids.set(v, id);
      position.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      normal.push(NN[v * 3], NN[v * 3 + 1], NN[v * 3 + 2]);
    }
    index.push(id);
  }

  // the paint: the streaks are a smooth function of the place along and round the cord, not of the mesh
  const tone = 1 + 0.08 * noise(ti * 7.7, 0.4, 0.9);
  const hit = { seg: null, t: 0, vm: 0, vn: 0, gx: 0, gy: 0, gz: 0, r: 0, d: 0 };
  const paint = (L, p, s, th) => {
    const seed = L.seed;
    const streak = noise(Math.cos(th) * 1.5 + seed, Math.sin(th) * 1.5, s * 0.09) + 0.45 * noise(Math.cos(th) * 2.6, Math.sin(th) * 2.6 + seed, s * 0.2);
    let c = mulc(C.cord, tone * (1 + 0.14 * streak + 0.06 * noise(p[0] * 0.7, p[1] * 0.7, p[2] * 0.7)));
    c = mixc(c, C.cordTip, clamp(noise.fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3, 2) * 1.6));
    // the first of it, at the muscle, is pinker and whiter
    if (L.muscle) c = mixc(c, mixc(C.cord, C.tip, 0.6), Math.exp(-((Math.hypot(...sub(p, L.pts[0])) / 3.0) ** 2)));
    return c;
  };
  const color = [], where = [];   // where: for each vertex, the limb it is nearest and how far along it (step mv-3a moves it by these)
  for (let v = 0; v < position.length / 3; v++) {
    const p = [position[v * 3], position[v * 3 + 1], position[v * 3 + 2]];
    const near = limbs.map((L, i) => {
      limbAt(segs[i], p[0], p[1], p[2], hit);
      const g = hit.seg, s = L.s[g.i] + (L.s[g.i + 1] - L.s[g.i]) * hit.t;
      // the angle round the cord, measured from a frame carried along it (not from the flat side, which turns)
      const F = L.frame[g.i], e1 = F.n, e2 = cross(F.t, F.n), vx = g.m[0] * hit.vm + g.n[0] * hit.vn, vy = g.m[1] * hit.vm + g.n[1] * hit.vn, vz = g.m[2] * hit.vm + g.n[2] * hit.vn;
      return { L, d: hit.d, s, th: Math.atan2(vx * e2[0] + vy * e2[1] + vz * e2[2], vx * e1[0] + vy * e1[1] + vz * e1[2]) };
    });
    const dmin = Math.min(...near.map(n => n.d)), best = near.findIndex(n => n.d < dmin + 0.05);
    where.push(best, near[best].s);
    let sum = 0, c = [0, 0, 0];
    for (const n of near) {
      const w = Math.exp(-(n.d - dmin) / 0.1);
      if (w < 0.02) continue;
      const k = paint(n.L, p, n.s, n.th);
      c = add(c, scl(k, w)); sum += w;
    }
    c = scl(c, 1 / sum);
    // at the root the muscle's own colour, going over into the cord's up the fillet
    if (root && Math.hypot(...sub(p, root.at)) < root.radius + 0.3) {
      const w = 1 - smooth(0.0, 0.55, root.sd(p[0], p[1], p[2]));
      if (w > 0) c = mixc(c, root.colour(p[0], p[1], p[2]), w);
    }
    // where a cord has come down onto the leaflet it takes the face's direction and colour, so that no edge shows where it goes in
    for (const n of near) {
      if (!n.L.ins || n.d - dmin > 0.3) continue;
      const along = smooth(n.L.total - 3.0, n.L.total - 1.2, n.s);
      if (along <= 0) continue;
      const f = n.L.face.look(p), k = f ? along * (1 - smooth(0.05, 1.0, f.above)) : 0;
      if (k <= 0) continue;
      const m = unit(add(scl([normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]], 1 - k), scl(f.n, k)));
      normal[v * 3] = m[0]; normal[v * 3 + 1] = m[1]; normal[v * 3 + 2] = m[2];
      c = mixc(c, f.colour, k * 0.95);
      break;
    }
    color.push(...c);
  }
  return { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), index: Uint32Array.from(index), where, limbs };
}
