// Measuring a built bone on its mesh (step sk-1): slices, rays, fits. { positions, index } in mm. Pure; used by the row check (check.js).
import { add, sub, mul, dot, cross, unit } from './field.js';

export const vertices = ({ positions: P }) => Array.from({ length: P.length / 3 }, (_, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
// the points where the mesh's edges cross the plane through `o` with normal `n`
export function slice({ positions: P, index: I }, o, n) {
  const side = new Float64Array(P.length / 3), out = [];
  for (let i = 0; i < side.length; i++) side[i] = (P[i * 3] - o[0]) * n[0] + (P[i * 3 + 1] - o[1]) * n[1] + (P[i * 3 + 2] - o[2]) * n[2];
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = I[t + k], b = I[t + (k + 1) % 3];
    if (side[a] < 0 && side[b] >= 0 || side[b] < 0 && side[a] >= 0) {
      const f = side[a] / (side[a] - side[b]);
      out.push([0, 1, 2].map(c => P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * f));
    }
  }
  return out;
}
// the distances along the ray from `o` in direction `d` (unit) at which it crosses the surface, nearest first
export function rayHits({ positions: P, index: I }, o, d) {
  const out = [], at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  for (let t = 0; t < I.length; t += 3) {
    const a = at(I[t]), e1 = sub(at(I[t + 1]), a), e2 = sub(at(I[t + 2]), a), h = cross(d, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-9) continue;
    const s = sub(o, a), u = dot(s, h) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = dot(d, q) / det;
    if (v < 0 || u + v > 1) continue;
    const dist = dot(e2, q) / det;
    if (dist > 0) out.push(dist);
  }
  return out.sort((a, b) => a - b);
}
// the lowest and highest of the points along a direction
export const range = (points, dir) => points.reduce((r, p) => { const v = dot(p, dir); return [Math.min(r[0], v), Math.max(r[1], v)]; }, [Infinity, -Infinity]);
export const span = (points, dir) => { const [a, b] = range(points, dir); return b - a; };
export const middle = (points, dir) => { const [a, b] = range(points, dir); return (a + b) / 2; };

// least squares: solve the small square system A x = b (Gauss)
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function fit(rows, y) {
  const n = rows[0].length, A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
  rows.forEach((r, k) => { for (let i = 0; i < n; i++) { b[i] += r[i] * y[k]; for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j]; } });
  return solve(A, b);
}
export function fitSphere(points) {
  const o = points[0], q = points.map(p => sub(p, o));
  const [a, b, c, d] = fit(q.map(p => [2 * p[0], 2 * p[1], 2 * p[2], 1]), q.map(p => dot(p, p)));
  return { centre: add(o, [a, b, c]), radius: Math.sqrt(d + a * a + b * b + c * c) };
}
// the circle through points [u, v]
export function fitCircle(points) {
  const o = points[Math.floor(points.length / 2)], q = points.map(p => [p[0] - o[0], p[1] - o[1]]);
  const [a, b, c] = fit(q.map(p => [2 * p[0], 2 * p[1], 1]), q.map(p => p[0] * p[0] + p[1] * p[1]));
  return { centre: [o[0] + a, o[1] + b], radius: Math.sqrt(c + a * a + b * b) };
}
export const fitCurve = points => fit(points.map(p => [p[0] * p[0], p[0], 1]), points.map(p => p[1]));   // v = a u^2 + b u + c
export const fitLine = points => fit(points.map(p => [p[0], 1]), points.map(p => p[1]));   // [slope, intercept]
export { add, sub, mul, dot, cross, unit };
