// Turning a marched surface into the package's meshes (steps mv-2, mv-2b): simplified with its normals and colours (meshoptimizer), and
// made a geometry. Pure; 1 unit = 1 mm.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { clamp } from './mitralSurface.js';

await MeshoptSimplifier.ready;

// the triangles `tris` of the mesh (P, N, COL: flat arrays) with no vertex that they do not use, simplified to `error` mm, and coarser
// while there are more than `target` triangles
export function simplifyMesh(P, COL, N, tris, error, target, colourWeight = 0.7) {
  const map = new Int32Array(P.length / 3).fill(-1), pos = [], att = [], idx = [];
  for (const i of tris) {
    if (map[i] < 0) { map[i] = pos.length / 3; pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); att.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2], COL[i * 3], COL[i * 3 + 1], COL[i * 3 + 2]); }
    idx.push(map[i]);
  }
  const positions = Float32Array.from(pos), attrs = Float32Array.from(att);
  let out;
  for (let e = error; ; e *= 1.25) {
    [out] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx), positions, 3, attrs, 6, [0.25, 0.25, 0.25, colourWeight, colourWeight, colourWeight], null, 0, e, ['LockBorder', 'ErrorAbsolute']);
    if (out.length / 3 <= target || e > 1) break;
  }
  return { positions, attrs, index: Array.from(out) };
}

// flat: the normal to give every point, for a flat face
export function geometryOf({ positions, attrs, index }, flat) {
  const map = new Int32Array(positions.length / 3).fill(-1), P = [], N = [], COL = [], IDX = [];
  for (const i of index) {
    if (map[i] < 0) {
      map[i] = P.length / 3;
      // (rounded to 1/256 mm and 1/255 of a colour, far under what shows: the package then packs much smaller)
      for (let k = 0; k < 3; k++) P.push(Math.round(positions[i * 3 + k] * 256) / 256);
      const n = flat || attrs.subarray(i * 6, i * 6 + 3);
      for (let k = 0; k < 3; k++) N.push(n[k]);
      for (let k = 0; k < 3; k++) COL.push(Math.round(clamp(attrs[i * 6 + 3 + k]) * 255) / 255);
    }
    IDX.push(map[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(COL, 3));
  g.setIndex(IDX);
  return g;
}
