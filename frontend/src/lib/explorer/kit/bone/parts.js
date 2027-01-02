// What the bone shapes share (step sk-1): a joint face with its cartilage, a flattened process, the roughened places, the living surface over the
// dry bone, and the tuning of a shape to its row. Millimetres; fields are negative inside. Pure functions.
import { section, roundedSlab, clamp, sub, dot, cross, unit, boxOf, firstInside } from './field.js';
import { sstep } from '../body/math.js';

// ---- a joint face: a rounded pad `thick` deep behind a curved face ----
// `centre` in the middle of the face's chord; `t` across it (width), `s` along it (length), `n` out of the joint (unit, square to each other).
// `hollow` > 0 sinks the middle by that much (a socket), < 0 raises it. Returns { sd, box, mask (0..1 where cartilage lies), point(u, v),
// clear (a carve that keeps the space before the face empty, so that no neighbouring piece's blend fills a hollow) }.
export function jointFace({ centre, t, s, n, halfWidth, halfLength, hollow = 0, thick, round = 2 }) {
  const surf = u => hollow * (clamp(u / halfWidth, -1.15, 1.15) ** 2 - 1);
  const local = (x, y, z) => { const d = [x - centre[0], y - centre[1], z - centre[2]]; return [dot(d, t), dot(d, s), dot(d, n)]; };
  const outline = (u, v) => section(u, v, halfWidth, halfLength, 2.6);
  const point = (u, v) => [0, 1, 2].map(i => centre[i] + t[i] * u + s[i] * v + n[i] * surf(u));
  const corners = [];
  for (const u of [-halfWidth, halfWidth]) for (const v of [-halfLength, halfLength]) for (const w of [-thick - Math.abs(hollow), Math.abs(hollow) + 1]) corners.push([0, 1, 2].map(i => centre[i] + t[i] * u + s[i] * v + n[i] * w));
  return {
    sd: (x, y, z) => { const [u, v, w] = local(x, y, z); return roundedSlab(outline(u, v), w - (surf(u) - thick / 2), thick / 2, round); },
    box: boxOf(corners, 3),
    mask: (x, y, z) => {
      const [u, v, w] = local(x, y, z);
      return sstep(0.5 - outline(u, v) / 2.6) * sstep((2.4 - Math.abs(w - surf(u))) / 0.8);
    },
    point,
    clear: {
      sd: (x, y, z) => { const [u, v, w] = local(x, y, z), over = w - surf(u); return Math.max(outline(u, v) + 0.8, -over, over - 7); },
      box: boxOf([-halfWidth, halfWidth].flatMap(u => [-halfLength, halfLength].flatMap(v => [-Math.abs(hollow) - 1, Math.abs(hollow) + 8].map(w => [0, 1, 2].map(i => centre[i] + t[i] * u + s[i] * v + n[i] * w)))), 2),
      cut: true,
    },
    // points of the built face: lines from outside along -n over a grid, kept where cartilage lies. [x, y, z, u]
    points(sd, step = 0.4) {
      const out = [], from = 6 + Math.abs(hollow);
      for (let u = -halfWidth - 1; u <= halfWidth + 1; u += step) for (let v = -halfLength - 1; v <= halfLength + 1; v += step) {
        const p = point(u, v).map((q, i) => q + n[i] * from), hit = firstInside(sd, p, [-n[0], -n[1], -n[2]], from + 4);
        if (hit === null) continue;
        const q = p.map((c, i) => c - n[i] * hit);
        if (this.mask(q[0], q[1], q[2]) > 0.5) out.push([...q, u]);
      }
      return out;
    },
  };
}

// ---- a process: a flattened bar along points, at each [half height (toward `up`), half thickness] ----
export function flatBar(points, radii, up = [0, 1, 0]) {
  const seg = points.slice(1).map((B, i) => {
    const A = points[i], ab = sub(B, A), L = Math.hypot(...ab), d = unit(ab), v = unit(sub(up, [d[0] * dot(up, d), d[1] * dot(up, d), d[2] * dot(up, d)]));
    return { A, L, d, v, w: cross(d, v), r0: radii[i], r1: radii[i + 1] };
  });
  const sd = (x, y, z) => {
    let best = 1e9;
    for (const q of seg) {
      const dx = x - q.A[0], dy = y - q.A[1], dz = z - q.A[2];
      const along = dx * q.d[0] + dy * q.d[1] + dz * q.d[2], f = clamp(along / q.L, 0, 1), over = along - f * q.L;
      const ru = q.r0[0] + (q.r1[0] - q.r0[0]) * f, rv = q.r0[1] + (q.r1[1] - q.r0[1]) * f, rc = Math.min(ru, rv);
      const a = dx * q.v[0] + dy * q.v[1] + dz * q.v[2], b = dx * q.w[0] + dy * q.w[1] + dz * q.w[2];
      const k0 = Math.hypot(a / ru, b / rv, over / rc);
      const e = k0 < 1 ? (k0 - 1) * rc : k0 * (k0 - 1) / Math.hypot(a / (ru * ru), b / (rv * rv), over / (rc * rc));
      if (e < best) best = e;
    }
    return best;
  };
  return { sd, box: boxOf(points, Math.max(...radii.flat()) + 2) };
}

// ---- roughened places, where muscles and ligaments hold: [middle, radii, height] -> a small irregular offset ----
export function roughPlaces(places, noise) {
  return (x, y, z) => {
    let amp = 0;
    for (const [c, r, a] of places) {
      const q = ((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2;
      if (q < 1) amp = Math.max(amp, a * sstep((1 - q) * 1.5));
    }
    return amp ? amp * (noise(x * 0.38, y * 0.17, z * 0.38) + 0.5 * noise(x * 0.8, y * 0.4, z * 0.8)) : 0;
  };
}
// the bare bone with its rough places, and the living one: cartilage of `thickness(x, y, z)` mm over it (both fade out away from the surface)
export function surfaces(boneSd, roughen, thickness) {
  const dry = (x, y, z) => { const d = boneSd(x, y, z); return d > 3 ? d : d + roughen(x, y, z) * sstep((3 - d) / 1.5); };
  const living = (x, y, z) => { const d = dry(x, y, z); return d > 6 || d < -6 ? d : d - thickness(x, y, z) * sstep((6 - Math.abs(d)) / 2.5); };
  return { dry, living };
}

// ---- the tuning of a shape to its row: blends and curves move what the finished bone measures, so each input is corrected by what is missing ----
export function tuner(row) {
  const v = Object.fromEntries(Object.entries(row.numbers).map(([k, n]) => [k, n.v])), fix = {};
  return {
    v,
    use: key => v[key] + (fix[key] || 0),   // what to draw with
    got: (key, measured) => { fix[key] = (fix[key] || 0) + (v[key] - measured); },   // what the drawing measured
  };
}
// the distance from a point inside the shape to its surface along `dir` (unit)
export function exitAt(sd, from, dir, max = 60) {
  let t = 0, last = 0;
  while (t <= max) {
    const d = sd(from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t);
    if (d > 0) break;
    last = t;
    t += Math.max(-d * 0.6, 0.15);
  }
  for (let i = 0; i < 14; i++) { const m = (last + t) / 2; if (sd(from[0] + dir[0] * m, from[1] + dir[1] * m, from[2] + dir[2] * m) > 0) t = m; else last = m; }
  return last;
}
// the coordinate `axis` of the first surface met coming from `from` along that axis toward `sign` (-1 or 1), or null
export function hitAlong(sd, from, axis, sign, max = 120) {
  const dir = [0, 0, 0];
  dir[axis] = sign;
  const t = firstInside(sd, from, dir, max);
  return t === null ? null : from[axis] + sign * t;
}
