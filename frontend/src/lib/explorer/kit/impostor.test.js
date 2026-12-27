// kit/impostor.js without a GPU: the per-instance data, the quad that covers the sphere, the picking, and the triangle count.
// (The look against real spheres is checked in the browser: scripts/check-impostor.mjs.)
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createImpostorSpheres, impostorMaterial, quadHalfSize, swayOffset, SWAY_REACH, QUAD_MARGIN, TRIANGLES_PER_SPHERE } from './impostor.js';
import { createRng } from '../rng.js';

const pos = new Float32Array([0, 0, 0, 3, 0, 0, 0, 4, -2, -5, -5, -5]);
const radii = new Float32Array([0.5, 1, 0.25, 2]);
const mk = (o = {}) => createImpostorSpheres({ count: 4, positions: pos, radii, colors: [0xff0000, 0x00ff00, 0x0000ff, 0xffffff], ao: new Float32Array([1, 0.5, 0.25, 0]), ...o });

describe('instance data', () => {
  it('its matrices carry no setter or method of their own (V8 would keep the level for the whole visit, mob-8)', () => {
    const { mesh } = createImpostorSpheres({ count: 2, positions: new Float32Array(6), radii: 1 }), m = mesh.instanceMatrix;
    expect(m.isInstancedBufferAttribute).toBe(true);
    for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(m))) { expect(d.set || d.get, k).toBeUndefined(); expect(typeof d.value === 'function' && k !== 'onUploadCallback', k).toBe(false); }
  });
  it('lays out position and radius in the instance matrix, colour and ao per instance', () => {
    const s = mk();
    const M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (let i = 0; i < 4; i++) {
      s.mesh.getMatrixAt(i, M); M.decompose(p, q, sc);
      expect([p.x, p.y, p.z]).toEqual([pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]);
      expect(sc.x).toBeCloseTo(radii[i], 6); expect(sc.y).toBeCloseTo(radii[i], 6); expect(sc.z).toBeCloseTo(radii[i], 6);
    }
    const c = new THREE.Color();
    s.mesh.getColorAt(1, c); expect(c.getHex()).toBe(0x00ff00);
    s.mesh.getColorAt(2, c); expect(c.getHex()).toBe(0x0000ff);
    expect(Array.from(s.mesh.geometry.getAttribute('aAo').array)).toEqual([1, 0.5, 0.25, 0]);
    expect(s.mesh.count).toBe(4);
  });
  it('accepts one radius, one colour and no ao; update() follows changed positions', () => {
    const s = createImpostorSpheres({ count: 2, positions: new Float32Array(6), radii: 0.3, colors: 0xff8800 });
    expect(Array.from(s.mesh.geometry.getAttribute('aAo').array)).toEqual([1, 1]);
    s.setSphere(1, 1, 2, 3, 0.7); s.update();
    const M = new THREE.Matrix4(), p = new THREE.Vector3(); s.mesh.getMatrixAt(1, M); p.setFromMatrixPosition(M);
    expect(p.toArray()).toEqual([1, 2, 3]);
    expect(M.getMaxScaleOnAxis()).toBeCloseTo(0.7, 6);
  });
});

describe('triangles', () => {
  it('is 2 per sphere: one quad', () => {
    const s = mk();
    expect(TRIANGLES_PER_SPHERE).toBe(2);
    expect(s.triangles).toBe(8);
    expect(s.mesh.geometry.index.count / 3).toBe(2);
  });
});

describe('the quad covers the sphere', () => {
  // build the quad as the vertex shader does and check that every ray of the silhouette passes through it
  it('at a range of distances (and sizes), the quad contains the whole silhouette circle', () => {
    for (const [r, d] of [[1, 1.0001], [1, 1.5], [1, 3], [0.2, 10], [0.002, 40], [3, 1000], [1, 1e5]]) {
      const h = quadHalfSize(r, d);
      // silhouette points on the plane perpendicular to the axis at distance d: radius d tan a, a = asin(r/d)
      const need = d * Math.tan(Math.asin(r / d));
      expect(h).toBeGreaterThanOrEqual(need * 0.9999999);
      expect(h).toBeLessThanOrEqual(need * (QUAD_MARGIN + 1e-9));
    }
  });
  it('far away it is about the sphere radius; inside the sphere it is empty', () => {
    expect(quadHalfSize(1, 1e6) / 1).toBeCloseTo(QUAD_MARGIN, 3);
    expect(quadHalfSize(1, 0.5)).toBe(0);
  });
  it('a point on the sphere seen from a range of angles projects inside the quad', () => {
    const r = 0.8, d = 2.5, h = quadHalfSize(r, d);
    for (let k = 0; k < 360; k += 15) {
      const a = Math.asin(r / d), ang = k * Math.PI / 180;
      // tangent direction at the silhouette, then its intersection with the plane at distance d
      const x = d * Math.tan(a) * Math.cos(ang), y = d * Math.tan(a) * Math.sin(ang);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(h);
    }
  });
});

describe('picking', () => {
  const ray = (o, d) => { const rc = new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize()); return rc; };
  it('hits the right instance, nearest first, with a true distance', () => {
    const s = mk();
    let h = ray([3, 0, 10], [0, 0, -1]).intersectObject(s.mesh);
    expect(h.length).toBe(1); expect(h[0].instanceId).toBe(1); expect(h[0].distance).toBeCloseTo(9, 6); expect(h[0].point.z).toBeCloseTo(1, 6);
    h = ray([0, 0, 10], [0, 0, -1]).intersectObject(s.mesh);
    expect(h.map(x => x.instanceId)).toEqual([0]);
    h = ray([-10, 0, 0], [1, 0, 0]).intersectObject(s.mesh);   // through spheres 0 and 1 in order
    expect(h.map(x => x.instanceId)).toEqual([0, 1]);
    expect(h[0].distance).toBeCloseTo(9.5, 6);
  });
  it('misses outside the sphere (not just the quad) and respects the mesh transform', () => {
    const s = mk();
    expect(ray([0.6, 0, 10], [0, 0, -1]).intersectObject(s.mesh).length).toBe(0);   // 0.1 outside sphere 0
    s.mesh.position.set(10, 0, 0); s.mesh.scale.setScalar(2); s.mesh.updateMatrixWorld(true);
    const h = ray([16, 0, 10], [0, 0, -1]).intersectObject(s.mesh);   // sphere 1 is now at x = 16, radius 2
    expect(h.map(x => x.instanceId)).toEqual([1]);
    expect(h[0].distance).toBeCloseTo(8, 6);
  });
  it('a hidden sphere (radius 0) is not picked', () => {
    const s = mk(); s.setSphere(0, 0, 0, 0, 0); s.update();
    expect(ray([0, 0, 10], [0, 0, -1]).intersectObject(s.mesh).length).toBe(0);
  });
});

describe('sway (step mob-5)', () => {
  // copies: a rotation and a place each; spheres in the copies' own axes, each with an amplitude and a phase
  const COPIES = 4, PER = 40, N = COPIES * PER, R = 1.9;
  const make = () => {
    const rng = createRng('sway'), r = () => rng.next();
    const poses = Array.from({ length: COPIES }, () => ({ m: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), t: new THREE.Vector3(r() * 60 - 30, r() * 60 - 30, r() * 60 - 30) }));
    const own = Array.from({ length: N }, () => ({ p: new THREE.Vector3(r() * 30 - 15, r() * 30 - 15, r() * 30 - 15), amp: r() * 6, ph: r() * 6 }));
    const set = createImpostorSpheres({ count: N, positions: new Float32Array(N * 3), radii: 0, colors: 0xffffff, sway: true });
    const write = (i, pose, radius = R) => {
      const o = own[i], e = pose.m.elements, w = o.p.clone().applyMatrix4(pose.m).add(pose.t), q = i * 16, a = set.mesh.instanceMatrix.array;
      for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) a[q + c * 4 + k] = e[c * 4 + k] * radius;
      a[q + 12] = w.x; a[q + 13] = w.y; a[q + 14] = w.z; a[q + 15] = 1;
      set.positions.set([w.x, w.y, w.z], i * 3); set.radii[i] = radius; set.sway[2 * i] = o.amp; set.sway[2 * i + 1] = o.ph;
      set.mesh.instanceMatrix.addUpdateRange(q, 16); set.mesh.instanceMatrix.needsUpdate = true;
      set.swayAttr.addUpdateRange(2 * i, 2); set.swayAttr.needsUpdate = true;
    };
    for (let i = 0; i < N; i++) write(i, poses[Math.floor(i / PER)]);
    // the old way: each place worked out on the processor, in the copy's axes, then turned into the scene (nucleosome updateTails)
    const oldPlace = (i, t, poseList = poses) => {
      const o = own[i], p = poseList[Math.floor(i / PER)];
      return new THREE.Vector3(o.p.x + o.amp * Math.sin(0.9 * t + o.ph), o.p.y + o.amp * Math.sin(0.7 * t + o.ph * 1.7 + 1), o.p.z + o.amp * Math.sin(0.8 * t + o.ph * 0.6 + 2)).applyMatrix4(p.m).add(p.t);
    };
    return { set, own, poses, write, oldPlace, r };
  };

  it('the formula written in JavaScript next to the shader gives what moving the spheres on the processor gave, to 1e-3 units', () => {
    const { set, oldPlace } = make(), v = new THREE.Vector3();
    let worst = 0;
    for (const t of [0, 0.37, 2, 5.5, 31.2, 140]) for (let i = 0; i < N; i++) worst = Math.max(worst, set.centre(i, t, v).distanceTo(oldPlace(i, t)));
    expect(worst).toBeLessThan(1e-3);
    // the offset is never longer than its reach
    for (let k = 0; k < 500; k++) expect(swayOffset(3, k * 0.7, k * 0.31, v).length()).toBeLessThanOrEqual(3 * SWAY_REACH + 1e-9);
  });

  it('a set without sway keeps its shader and program key; a set with sway has its own, with the same formula', () => {
    const fake = () => ({ uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'varying vec3 vViewPosition;\nvoid main() {\n}' });
    const plain = createImpostorSpheres({ count: 1, positions: new Float32Array(3), radii: 1 }), swaying = createImpostorSpheres({ count: 1, positions: new Float32Array(3), radii: 1, sway: true });
    const a = fake(), b = fake();
    plain.material.onBeforeCompile(a); swaying.material.onBeforeCompile(b);
    expect(plain.material.customProgramCacheKey()).toBe('impostor-sphere');
    expect(impostorMaterial().customProgramCacheKey()).toBe('impostor-sphere');
    expect(swaying.material.customProgramCacheKey()).toBe('impostor-sphere-sway');
    expect(a.vertexShader).not.toMatch(/aSway|uSwayT/);
    expect(a.uniforms.uSwayT).toBeUndefined();
    expect(plain.mesh.geometry.getAttribute('aSway')).toBeUndefined();
    for (const term of ['sin(0.9 * uSwayT + aSway.y)', 'sin(0.7 * uSwayT + aSway.y * 1.7 + 1.0)', 'sin(0.8 * uSwayT + aSway.y * 0.6 + 2.0)']) expect(b.vertexShader).toContain(term);
    expect(b.fragmentShader).toBe(a.fragmentShader);
    swaying.setTime(4.5); expect(b.uniforms.uSwayT.value).toBe(4.5);
  });

  it('picking hits a swaying sphere where it is drawn: the same ids and distances as a set moved on the processor (200 seeded rays), also after a copy is rewritten', () => {
    const { set, own, poses, write, oldPlace, r } = make();
    const rc = new THREE.Raycaster(), v = new THREE.Vector3();
    let hits = 0, rays = 0;
    const check = (poseList, radius, hidden = -1) => {
      for (const t of [0, 1.7, 40.3]) {
        set.setTime(t);
        // the same spheres at the same places, moved on the processor
        const moved = new Float32Array(N * 3), rad = new Float32Array(N);
        for (let i = 0; i < N; i++) { moved.set(oldPlace(i, t, poseList).toArray(), 3 * i); rad[i] = Math.floor(i / PER) === hidden ? 0 : radius; }
        const plain = createImpostorSpheres({ count: N, positions: moved, radii: rad });
        for (let k = 0; k < 200; k++) {
          const i = Math.floor(r() * N), target = oldPlace(i, t, poseList).add(v.set(r() * 3 - 1.5, r() * 3 - 1.5, r() * 3 - 1.5));
          const from = new THREE.Vector3(r() * 300 - 150, r() * 300 - 150, r() * 300 - 150);
          rc.set(from, target.sub(from).normalize());
          const got = rc.intersectObject(set.mesh), want = rc.intersectObject(plain.mesh);
          expect(got.map(h => h.instanceId)).toEqual(want.map(h => h.instanceId));
          got.forEach((h, n) => expect(Math.abs(h.distance - want[n].distance)).toBeLessThan(1e-2));
          hits += got.length; rays++;
        }
      }
    };
    check(poses, R);
    // copy 2 gets a new pose, copy 3 is cleared: only their parts are written again
    const poses2 = poses.map((p, c) => (c === 2 ? { m: new THREE.Matrix4().makeRotationZ(1.1), t: new THREE.Vector3(5, -9, 20) } : p));
    for (let i = 2 * PER; i < 3 * PER; i++) write(i, poses2[2]);
    for (let i = 3 * PER; i < N; i++) { set.radii[i] = 0; set.mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 12); set.mesh.instanceMatrix.addUpdateRange(i * 16, 16); set.mesh.instanceMatrix.needsUpdate = true; }
    check(poses2, R, 3);
    expect(rays).toBe(1200); expect(hits).toBeGreaterThan(600);
    expect(own.length).toBe(N);
  });
});
