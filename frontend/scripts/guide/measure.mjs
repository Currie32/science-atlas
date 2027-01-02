// Measures on points with radii (step guide-1), pure. A point is { x, y, z, r, d, c }: nm, radius, domain, copy. The standard frame of the
// guide: y is the molecule's axis (the pore, the membrane's normal, the superhelix axis), y up is the side the row names "up".

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => scl(a, 1 / (len(a) || 1));
export const xyz = p => [p.x, p.y, p.z];

export function mean(points) {
  const s = [0, 0, 0];
  for (const p of points) { s[0] += p.x; s[1] += p.y; s[2] += p.z; }
  return scl(s, 1 / (points.length || 1));
}

// eigenvalues (largest first) and unit eigenvectors of a symmetric matrix (Jacobi rotations), any size
export function eigen(m) {
  const n = m.length, a = m.map(r => r.slice()), v = m.map((_, i) => m.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2;
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-15) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
  }
  return Array.from({ length: n }, (_, i) => ({ value: a[i][i], vector: v.map(r => r[i]) })).sort((x, y) => y.value - x.value);
}

// the direction of greatest spread
export function principalAxis(points) {
  const c = mean(points), m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of points) { const d = sub(xyz(p), c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] += d[i] * d[j]; }
  return { centre: c, axis: unit(eigen(m)[0].vector) };
}

const AXES = ['x', 'y', 'z'];
export function extent(points, k) {
  let lo = Infinity, hi = -Infinity;
  for (const p of points) { const v = p[AXES[k]], r = p.r || 0; if (v - r < lo) lo = v - r; if (v + r > hi) hi = v + r; }
  return hi - lo;
}
// size along the three axes: width (x), height (y), depth (z)
export const size = points => ({ w: extent(points, 0), h: extent(points, 1), d: extent(points, 2) });

// width and depth by height: slices `step` thick, centred on multiples of step
export function profile(points, step = 0.5) {
  const slices = new Map();
  for (const p of points) {
    const k = Math.round(p.y / step);
    (slices.get(k) || slices.set(k, []).get(k)).push(p);
  }
  return [...slices.keys()].sort((a, b) => a - b).map(k => ({ y: k * step, w: extent(slices.get(k), 0), d: extent(slices.get(k), 2) }));
}

const group = (points, key) => {
  const m = new Map();
  for (const p of points) (m.get(p[key]) || m.set(p[key], []).get(p[key])).push(p);
  return m;
};

// one domain: its size (all copies together), the height of its centre, and the mean distance of each copy's centre from the axis
export function domain(points, name) {
  const mine = points.filter(p => p.d === name);
  if (!mine.length) return null;
  const copies = [...group(mine, 'c').values()].map(mean);
  return { name, ...size(mine), y: mean(mine)[1], axis: copies.reduce((s, c) => s + Math.hypot(c[0], c[2]), 0) / copies.length, copies: copies.length };
}

// the angle (degrees, 0 to 90) between a direction and the molecule's axis
export const tiltOf = dir => (Math.acos(Math.min(1, Math.abs(unit(dir)[1]))) * 180) / Math.PI;

const ends = (centre, axis, t0, t1) => [add(centre, scl(axis, t0)), add(centre, scl(axis, t1))];
const along = (points, { centre, axis }) => points.map(p => dot(sub(xyz(p), centre), axis));

// a helix from its backbone trace (C-alpha atoms, or our beads on the helix): ends, length (one residue's rise added), tilt
export function helixFromTrace(points, rise = 0.15) {
  if (points.length < 4) return null;
  const fit = principalAxis(points), t = along(points, fit), t0 = Math.min(...t), t1 = Math.max(...t);
  return { ends: ends(fit.centre, fit.axis, t0, t1), length: t1 - t0 + rise, tilt: tiltOf(fit.axis) };
}

// a rod from samples of its surface: the ends are rounded by about its radius, which is taken off again
export function helixFromSurface(points) {
  if (points.length < 12) return null;
  const fit = principalAxis(points), t = along(points, fit), t0 = Math.min(...t), t1 = Math.max(...t);
  const radius = points.reduce((s, p, i) => s + len(sub(sub(xyz(p), fit.centre), scl(fit.axis, t[i]))), 0) / points.length;
  return { ends: ends(fit.centre, fit.axis, t0 + radius, t1 - radius), length: Math.max(0, t1 - t0 - 2 * radius), tilt: tiltOf(fit.axis), radius };
}

// a wound cylinder about y from points along it in order (the middles of the DNA's base pairs): radius, pitch (rise along y per turn) and
// the number of turns
export function winding(ordered) {
  const angle = [];
  for (const p of ordered) {
    let a = Math.atan2(p.z, p.x);
    if (angle.length) { const prev = angle[angle.length - 1]; while (a - prev > Math.PI) a -= 2 * Math.PI; while (a - prev < -Math.PI) a += 2 * Math.PI; }
    angle.push(a);
  }
  const n = ordered.length, ma = angle.reduce((s, a) => s + a, 0) / n, my = ordered.reduce((s, p) => s + p.y, 0) / n;
  let num = 0, den = 0;
  ordered.forEach((p, i) => { num += (angle[i] - ma) * (p.y - my); den += (angle[i] - ma) ** 2; });
  return { radius: ordered.reduce((s, p) => s + Math.hypot(p.x, p.z), 0) / n, pitch: Math.abs((num / den) * 2 * Math.PI), turns: Math.abs(angle[n - 1] - angle[0]) / (2 * Math.PI) };
}

// the pore: in each slice the radius of the widest cylinder about the axis that touches nothing; only slices closed all round (something in
// every quadrant within `reach` of the axis) count. -> { by: [{ y, radius }], narrowest: { y, radius } } or null
export function pore(points, [lo, hi], step = 0.5, reach = 4) {
  const by = [];
  for (let k = Math.ceil(lo / step); k * step <= hi + 1e-9; k++) {
    const y = k * step;
    let radius = Infinity, quadrants = 0;
    for (const p of points) {
      if (Math.abs(p.y - y) > step / 2) continue;
      const rho = Math.hypot(p.x, p.z), free = rho - (p.r || 0);
      if (free < radius) radius = free;
      if (rho < reach) quadrants |= 1 << ((p.x >= 0 ? 1 : 0) + (p.z >= 0 ? 2 : 0));
    }
    if (quadrants === 15) by.push({ y, radius: Math.max(0, radius) });
  }
  return by.length ? { by, narrowest: by.reduce((a, b) => (b.radius < a.radius ? b : a)) } : null;
}
