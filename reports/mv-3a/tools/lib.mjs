export const vertex = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function through(p, q, [a, b, c]) {
  const d = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-10) return false;
  const s = sub(p, a), u = dot(s, h) / det; if (u < 0 || u > 1) return false;
  const g = cross(s, e1), v = dot(d, g) / det; if (v < 0 || u + v > 1) return false;
  const t = dot(e2, g) / det; return t > 0 && t < 1;
}
export function collider(meshes) {
  const CELL = 3, grid = new Map(), tris = [];
  for (const { position, index } of meshes) for (let i = 0; i < index.length; i += 3) tris.push([0, 1, 2].map(k => vertex(position, index[i + k])));
  const each = (pts, fn) => {
    const lo = [0, 1, 2].map(k => Math.floor(Math.min(pts[0][k], pts[1][k], pts[pts.length - 1][k]) / CELL)), hi = [0, 1, 2].map(k => Math.floor(Math.max(pts[0][k], pts[1][k], pts[pts.length - 1][k]) / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) fn(x * 1e6 + y * 1e3 + z);
  };
  tris.forEach((t, n) => each(t, key => { let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(n); }));
  return (p, q) => { let hit = false; each([p, q], key => { if (!hit) for (const n of grid.get(key) || []) if (through(p, q, tris[n])) { hit = true; break; } }); return hit; };
}
export function crossings(A, hit, keep = () => true) {
  let n = 0;
  for (let i = 0; i < A.index.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = A.index[i + k], b = A.index[i + ((k + 1) % 3)];
    if (a < b && keep(a) && keep(b) && hit(vertex(A.position, a), vertex(A.position, b))) n++;
  }
  return n;
}
