// Lining a structure up with our molecule (step guide-1): the symmetry axis from a superposition of two copies, the frame, the turn about the
// axis that fits best, and the outlines' overlap. Rigid moves only: nothing is ever scaled.
import { add, sub, scl, dot, cross, unit, len, mean, xyz, eigen } from './measure.mjs';

const matVec = (m, p) => [dot(m[0], p), dot(m[1], p), dot(m[2], p)];

// the proper rotation (and shift) that best puts the points `from` on the points `to`, pair by pair (Horn's quaternion method)
export function superpose(from, to) {
  if (from.length !== to.length || from.length < 3) throw new Error(`superpose: ${from.length} points against ${to.length}`);
  const cf = mean(from), ct = mean(to), s = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  from.forEach((p, i) => { const a = sub(xyz(p), cf), b = sub(xyz(to[i]), ct); for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) s[j][k] += a[j] * b[k]; });
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = s;
  const n = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ];
  const [w, x, y, z] = eigen(n)[0].vector;
  const m = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
  const shift = sub(ct, matVec(m, cf));
  const rmsd = Math.sqrt(from.reduce((a, p, i) => a + len(sub(add(matVec(m, xyz(p)), shift), xyz(to[i]))) ** 2, 0) / from.length);
  const angle = (Math.acos(Math.max(-1, Math.min(1, (m[0][0] + m[1][1] + m[2][2] - 1) / 2))) * 180) / Math.PI;
  return { m, shift, rmsd, angle, axis: rotationAxis(m) };
}

// the direction a rotation leaves where it was
export function rotationAxis(m) {
  const sym = [0, 1, 2].map(i => [0, 1, 2].map(j => (m[i][j] + m[j][i]) / 2));
  return unit(eigen(sym)[0].vector);   // the symmetric part is cos(a) I + (1 - cos a) n n^T: its largest eigenvector is the axis n
}

// a proper rotation into the frame whose y is `axis` and whose x is `toX` made square to it (any direction when not given)
export function frameFor(axis, toX = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]) {
  const y = unit(axis), x = unit(sub(toX, scl(y, dot(toX, y)))), z = cross(x, y);
  return [x, y, z];
}
export const place = (points, m, origin) => points.map(p => { const q = matVec(m, sub(xyz(p), origin)); return { ...p, x: q[0], y: q[1], z: q[2] }; });

// the centre of the circle that best fits the points seen along y (least squares of x² + z² = 2ax + 2bz + c)
export function circleCentre(points) {
  const c = mean(points);
  let sxx = 0, sxz = 0, szz = 0, bx = 0, bz = 0;
  for (const p of points) {
    const x = p.x - c[0], z = p.z - c[2], q = x * x + z * z;
    sxx += x * x; sxz += x * z; szz += z * z; bx += q * x; bz += q * z;
  }
  const det = sxx * szz - sxz * sxz;
  return [c[0] + (bx * szz - bz * sxz) / (2 * det), c[2] + (bz * sxx - bx * sxz) / (2 * det)];
}

// how far the points are from one cylinder whose axis is y: the spread of their distances to the best circle's centre
function cylinderSpread(points) {
  const [cx, cz] = circleCentre(points), rho = points.map(p => Math.hypot(p.x - cx, p.z - cz)), m = rho.reduce((a, b) => a + b, 0) / rho.length;
  return rho.reduce((a, r) => a + (r - m) ** 2, 0) / rho.length;
}

// the axis of a piece of a wound cylinder (the DNA on the histones): of all directions square to `square`, the one about which the points lie
// closest to one cylinder. (The flattest direction of the cloud is not it: 1.65 turns of a helix lean it over.)
export function cylinderAxis(points, square) {
  const [u, , w] = frameFor(square), c = mean(points);   // two directions square to it
  const axisAt = deg => add(scl(u, Math.cos((deg * Math.PI) / 180)), scl(w, Math.sin((deg * Math.PI) / 180)));
  const spread = deg => cylinderSpread(place(points, frameFor(axisAt(deg), square), c));
  let best = [0, Infinity];
  for (let a = 0; a < 180; a += 2) { const s = spread(a); if (s < best[1]) best = [a, s]; }
  for (let a = best[0] - 2, end = best[0] + 2; a <= end; a += 0.1) { const s = spread(a); if (s < best[1]) best = [a, s]; }
  return axisAt(best[0]);
}

export function turnAboutY(points, deg) {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return points.map(p => ({ ...p, x: c * p.x + s * p.z, z: -s * p.x + c * p.z }));
}

// ---------- outlines ----------
const VIEW = { front: p => [p.x, p.y], side: p => [-p.z, p.y], top: p => [p.x, -p.z] };
export const VIEWS = Object.keys(VIEW);

// the pixels a view of the points covers. `min` is the least radius a point is given (our surface samples have none)
export function silhouette(points, view, pix = 0.2, min = 0.1) {
  const out = new Set(), proj = VIEW[view];
  for (const p of points) {
    const [u, v] = proj(p), r = Math.max(p.r || 0, min), i0 = Math.floor(u / pix), j0 = Math.floor(v / pix), k = Math.ceil(r / pix);
    out.add((i0 + 2048) * 4096 + j0 + 2048);
    for (let i = i0 - k; i <= i0 + k; i++) for (let j = j0 - k; j <= j0 + k; j++) {
      if (((i + 0.5) * pix - u) ** 2 + ((j + 0.5) * pix - v) ** 2 <= r * r) out.add((i + 2048) * 4096 + j + 2048);
    }
  }
  return out;
}
// shared area over joined area
export function overlap(a, b) {
  let shared = 0;
  for (const k of a) if (b.has(k)) shared++;
  return shared / (a.size + b.size - shared || 1);
}

// the turn of `ours` about y (degrees, -180 to 180) at which the domains, seen along the axis, overlap the real ones best. Among equally good
// turns (a symmetric molecule) the smallest one.
export function fitTurn(real, ours, pix = 0.4) {
  const names = [...new Set(ours.map(p => p.d))].filter(d => real.some(p => p.d === d));
  if (!names.length) throw new Error('fitTurn: ours and the structure share no domain');
  const targets = names.map(d => ({ d, set: silhouette(real.filter(p => p.d === d), 'top', pix), mine: ours.filter(p => p.d === d) }));
  const total = targets.reduce((s, t) => s + t.set.size, 0);
  const score = deg => targets.reduce((s, t) => s + overlap(t.set, silhouette(turnAboutY(t.mine, deg), 'top', pix)) * t.set.size, 0) / total;
  const tried = [];
  for (let a = -180; a < 180; a += 3) tried.push([a, score(a)]);
  const coarse = Math.max(...tried.map(t => t[1]));
  const near = tried.filter(t => t[1] >= coarse * 0.995).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0][0];
  let best = [near, score(near)];
  for (let a = near - 2.5; a <= near + 2.5; a += 0.5) { const s = score(a); if (s > best[1]) best = [a, s]; }
  return { turn: best[0], score: best[1] };
}
