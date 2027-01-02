// Points on the surface of our own meshes and tubes (step guide-1): evenly spread, the same every run.
import { add, sub, scl, cross, len, unit } from './measure.mjs';

// the surface of an indexed or plain triangle geometry, about one point per spacing² (a fixed low-discrepancy sequence inside each triangle)
export function surfacePoints(geometry, spacing = 0.12) {
  const pos = geometry.attributes.position, index = geometry.index;
  const n = index ? index.count : pos.count, at = i => { const k = index ? index.getX(i) : i; return [pos.getX(k), pos.getY(k), pos.getZ(k)]; };
  const out = [];
  let carry = 0.5, s = 0, t = 0;
  for (let i = 0; i < n; i += 3) {
    const a = at(i), ab = sub(at(i + 1), a), ac = sub(at(i + 2), a);
    carry += len(cross(ab, ac)) / 2 / (spacing * spacing);
    for (; carry >= 1; carry -= 1) {
      s = (s + 0.7548776662) % 1; t = (t + 0.5698402909) % 1;
      const [u, v] = s + t > 1 ? [1 - s, 1 - t] : [s, t];
      const p = add(a, add(scl(ab, u), scl(ac, v)));
      out.push({ x: p[0], y: p[1], z: p[2], r: 0 });
    }
  }
  return out;
}

// the surface of a tube of radius r along a curve u -> [x, y, z] (u from 0 to 1)
export function tubePoints(curve, r, spacing = 0.12, steps = 64) {
  const out = [];
  for (let i = 0; i < steps; i++) {
    const p = curve(i / (steps - 1)), q = curve(Math.min(1, (i + 1) / (steps - 1))), o = curve(Math.max(0, (i - 1) / (steps - 1)));
    const t = unit(sub(q, o)), e1 = unit(cross(t, Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), e2 = cross(t, e1);
    const m = Math.max(6, Math.round((2 * Math.PI * r) / spacing));
    for (let k = 0; k < m; k++) {
      const a = (2 * Math.PI * k) / m, v = add(p, add(scl(e1, r * Math.cos(a)), scl(e2, r * Math.sin(a))));
      out.push({ x: v[0], y: v[1], z: v[2], r: 0 });
    }
  }
  return out;
}
