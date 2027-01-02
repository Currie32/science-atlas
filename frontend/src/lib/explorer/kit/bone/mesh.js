// From a bone's field to its mesh (step sk-1): marching cubes in blocks, so that only the blocks near the surface are filled in (a femur at 1 mm
// is eight million grid points, of which the surface needs a few hundred thousand), then simplified to a triangle budget (meshoptimizer).
// Units are the field's (mm).
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

await MeshoptSimplifier.ready;

const CO = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EB = [[0, 0, 0, 0], [1, 0, 0, 1], [0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 1, 1], [0, 1, 1, 0], [0, 0, 1, 1], [0, 0, 0, 2], [1, 0, 0, 2], [1, 1, 0, 2], [0, 1, 0, 2]];
const BLOCK = 6;

// { positions, index } of the zero surface of sd in the box, grid step `cell`
export function marchBlocks(sd, [min, max], cell) {
  const n = [0, 1, 2].map(c => Math.ceil((max[c] - min[c]) / cell) + 1);
  const key = (x, y, z, axis) => ((z * n[1] + y) * n[0] + x) * 3 + axis;
  const P = [], IDX = [], made = new Map(), F = new Float64Array((BLOCK + 1) ** 3), ev = new Int32Array(12);
  const half = BLOCK * cell * Math.sqrt(3) / 2, S = BLOCK + 1;
  for (let bz = 0; bz < n[2] - 1; bz += BLOCK) for (let by = 0; by < n[1] - 1; by += BLOCK) for (let bx = 0; bx < n[0] - 1; bx += BLOCK) {
    const mid = sd(min[0] + (bx + BLOCK / 2) * cell, min[1] + (by + BLOCK / 2) * cell, min[2] + (bz + BLOCK / 2) * cell);
    if (Math.abs(mid) > half * 1.8 + 1) continue;   // (the fields here are close to true distances; 1.8 is the margin for the ones that are not)
    for (let k = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) F[i + j * S + k * S * S] = sd(min[0] + (bx + i) * cell, min[1] + (by + j) * cell, min[2] + (bz + k) * cell);
    const val = (i, j, k) => F[i + j * S + k * S * S];
    for (let cz = 0; cz < BLOCK; cz++) for (let cy = 0; cy < BLOCK; cy++) for (let cx = 0; cx < BLOCK; cx++) {
      let ci = 0;
      for (let c = 0; c < 8; c++) if (val(cx + CO[c][0], cy + CO[c][1], cz + CO[c][2]) < 0) ci |= 1 << c;
      if (edgeTable[ci] === 0) continue;
      for (let e = 0; e < 12; e++) {
        if (!(edgeTable[ci] & (1 << e))) continue;
        const [ex, ey, ez, axis] = EB[e], i = cx + ex, j = cy + ey, k = cz + ez, id = key(bx + i, by + j, bz + k, axis);
        let v = made.get(id);
        if (v === undefined) {
          const f1 = val(i, j, k), f2 = val(i + (axis === 0), j + (axis === 1), k + (axis === 2));
          const t = Math.abs(f2 - f1) < 1e-9 ? 0.5 : Math.min(0.999, Math.max(0.001, f1 / (f1 - f2)));   // (kept off the grid points: no two vertices in one place)
          v = P.length / 3;
          P.push(min[0] + (bx + i + (axis === 0 ? t : 0)) * cell, min[1] + (by + j + (axis === 1 ? t : 0)) * cell, min[2] + (bz + k + (axis === 2 ? t : 0)) * cell);
          made.set(id, v);
        }
        ev[e] = v;
      }
      for (let t = 0; triTable[ci * 16 + t] !== -1; t += 3) IDX.push(ev[triTable[ci * 16 + t]], ev[triTable[ci * 16 + t + 1]], ev[triTable[ci * 16 + t + 2]]);
    }
  }
  const positions = Float32Array.from(P), index = Uint32Array.from(IDX);
  if (volume(positions, index) < 0) for (let i = 0; i < index.length; i += 3) { const a = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = a; }
  return { positions, index };
}
// the enclosed volume (positive when the triangles face outward)
export function volume(P, I) {
  let v = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  return v / 6;
}
// at most `target` triangles, with the smallest error that gets there; vertices that are no longer used are dropped
export function simplify({ positions, index }, target, error = 0.05) {
  let out = index;
  for (let e = error; index.length / 3 > target && e < 4; e *= 1.4) {
    [out] = MeshoptSimplifier.simplify(index, positions, 3, target * 3, e, ['ErrorAbsolute']);
    if (out.length / 3 <= target) break;
  }
  const map = new Int32Array(positions.length / 3).fill(-1), P = [], I = new Uint32Array(out.length);
  for (let i = 0; i < out.length; i++) {
    const v = out[i];
    if (map[v] < 0) { map[v] = P.length / 3; P.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]); }
    I[i] = map[v];
  }
  return { positions: Float32Array.from(P), index: I };
}
// smooth normals from the field's slope at each vertex
export function fieldNormals(sd, positions, h = 0.25) {
  const N = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const a = sd(x + h, y, z) - sd(x - h, y, z), b = sd(x, y + h, z) - sd(x, y - h, z), c = sd(x, y, z + h) - sd(x, y, z - h), L = Math.hypot(a, b, c) || 1;
    N[i] = a / L; N[i + 1] = b / L; N[i + 2] = c / L;
  }
  return N;
}
