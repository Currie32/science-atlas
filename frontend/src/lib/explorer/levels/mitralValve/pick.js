// Ray tests on meshes that the warp moves in their vertex shader (step mv-3a): their vertices, and so their picking trees, stay at the baked
// places. The ray is taken back into the baked heart instead: cut into short pieces, the ends of each moved back by the warp, and each piece
// tested against the baked tree. The pieces are straight, the warp is not: over PIECE they differ by a millimetre or so at most (pick.test.js).
import * as THREE from 'three';
import { warp } from '../../kit/heart/warp.js';
import { STILL } from '../../kit/heart/beat.js';

const PIECE = 4;                               // mm
const AROUND = { at: [0, -37, 0], r: 90 };     // a ball round the whole heart over the beat: only that far the ray is cut up

// the baked point that the warp takes to p: Newton's rule on the warp (a plain repeat would not settle where it squeezes hard)
export function unwarp(p, s, out = [0, 0, 0]) {
  const q = out, a = [0, 0, 0], b = [0, 0, 0], J = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  q[0] = p[0]; q[1] = p[1] + s.travel * 0.7; q[2] = p[2];
  for (let n = 0; n < 8; n++) {
    warp(q, s, a);
    const e = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    if (Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2]) < 0.02) break;
    for (let k = 0; k < 3; k++) {
      q[k] += 0.05; warp(q, s, b); q[k] -= 0.05;
      for (let c = 0; c < 3; c++) J[c * 3 + k] = (b[c] - a[c]) / 0.05;
    }
    const [A, B, C, D, E, F, G, H, I] = J, det = A * (E * I - F * H) - B * (D * I - F * G) + C * (D * H - E * G);
    if (Math.abs(det) < 0.05) { for (let k = 0; k < 3; k++) q[k] += 0.5 * e[k]; continue; }
    const step = [
      (e[0] * (E * I - F * H) - B * (e[1] * I - F * e[2]) + C * (e[1] * H - E * e[2])) / det,
      (A * (e[1] * I - F * e[2]) - e[0] * (D * I - F * G) + C * (D * e[2] - e[1] * G)) / det,
      (A * (E * e[2] - e[1] * H) - B * (D * e[2] - e[1] * G) + e[0] * (D * H - E * G)) / det,
    ];
    const long = Math.hypot(...step), k = long > 6 ? 6 / long : 1;
    for (let c = 0; c < 3; c++) q[c] += k * step[c];
  }
  return q;
}

// the ray's pieces inside the ball, moved back: the same for every mesh, so worked out once for a ray and a moment
function makePieces() {
  let key = '', list = [];
  return (ray, s) => {
    const { origin: o, direction: d } = ray, k = [o.x, o.y, o.z, d.x, d.y, d.z, s.travel, s.ap, s.side, s.squeeze, s.heads].join();
    if (k === key) return list;
    key = k; list = [];
    const m = AROUND.at.map((v, i) => [o.x, o.y, o.z][i] - v), b = m[0] * d.x + m[1] * d.y + m[2] * d.z, disc = b * b - (m[0] * m[0] + m[1] * m[1] + m[2] * m[2] - AROUND.r ** 2);
    if (disc <= 0) return list;
    const from = Math.max(0, -b - Math.sqrt(disc)), to = -b + Math.sqrt(disc);
    if (to <= from) return list;
    const n = Math.ceil((to - from) / PIECE), point = t => unwarp([o.x + d.x * t, o.y + d.y * t, o.z + d.z * t], s);
    let a = point(from);
    for (let i = 0; i < n; i++) {
      const t0 = from + (to - from) * i / n, t1 = from + (to - from) * (i + 1) / n, c = point(t1);
      const start = new THREE.Vector3(...a), along = new THREE.Vector3(...c).sub(start), length = along.length();
      if (length > 1e-6) list.push({ t0, t1, length, ray: new THREE.Ray(start, along.divideScalar(length)) });
      a = c;
    }
    return list;
  };
}

// A mesh that the warp moves: its raycast gives the nearest hit where it is drawn. now(): the beat's state at this moment (STILL: as baked).
// A class of its own, so that the engine still makes its picking tree ahead of time (kit/raycast.js leaves out meshes given a raycast).
const pieces = makePieces(), caster = new THREE.Raycaster(), found = [];
export class MovedMesh extends THREE.Mesh {
  constructor(geometry, material, now) { super(geometry, material); this.now = now; }
  raycast(raycaster, hits) {
    const s = this.now();
    if (s === STILL) return THREE.Mesh.prototype.raycast.call(this, raycaster, hits);
    caster.deferTrees = raycaster.deferTrees; caster.firstHitOnly = true;
    for (const piece of pieces(raycaster.ray, s)) {
      caster.ray.copy(piece.ray); caster.near = 0; caster.far = piece.length; caster.deferred = false;
      found.length = 0;
      THREE.Mesh.prototype.raycast.call(this, caster, found);
      if (caster.deferred) { raycaster.deferred = true; return; }
      if (!found.length) continue;
      found.sort((a, b) => a.distance - b.distance);
      const h = found[0], distance = piece.t0 + (piece.t1 - piece.t0) * h.distance / piece.length;
      if (distance >= raycaster.near && distance <= raycaster.far) hits.push({ ...h, distance, point: raycaster.ray.at(distance, new THREE.Vector3()) });
      return;
    }
  }
}
