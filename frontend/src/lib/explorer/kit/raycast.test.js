// The coarse layer of picking (kit/rayblocks.js, used by the sphere impostors and by InstancedMesh in kit/raycast.js) gives the same answer as
// the plain loops it stands in front of: the same instance ids, in the same order, at the same distances and points. The plain loops are kept
// here: three.js's own InstancedMesh.raycast (taken before it is replaced) and the impostor's loop over every sphere.
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';

// the levels' impostors keep their arrays on the mesh, for the reference loop
vi.mock('./impostor.js', async original => {
  const m = await original();
  return { ...m, createImpostorSpheres: o => { const r = m.createImpostorSpheres(o); r.mesh.userData.spheres = r; return r; } };
});
import { createImpostorSpheres } from './impostor.js';
import { installFastRaycast, prepareRaycast, shareTree, MIN_TRIS } from './raycast.js';
import { MeshBVH } from 'three-mesh-bvh';
import { handle, makeTree } from '../levels/treeWorker.js';
import { loadLevel, releaseLevel } from '../levels/loader.js';
import { createRayBlocks, fillRayBlocks, visitRayBlocks, BLOCK, GROUP } from './rayblocks.js';
import { InstSet } from './instances.js';
import { InstancedLod } from './instancedLod.js';
import { createRng } from '../rng.js';
import { loadLevelsForNode } from '../levels/node.js';
import * as registry from '../registry.js';
import * as kit from './index.js';

const threeInstanced = THREE.InstancedMesh.prototype.raycast;   // three.js's own, before it is replaced
const threeMesh = THREE.Mesh.prototype.raycast;
installFastRaycast();

// ---------- the references ----------
// the impostor's loop over every sphere, as it was
function plainSpheres(mesh, raycaster, hits) {
  const spheres = mesh.userData.spheres, { radii: rad, count } = spheres;
  let pos = spheres.positions;
  if (spheres.sway) {   // a swaying set holds resting places: the loop takes each sphere where it is drawn at the set's time (step mob-5)
    const at = new THREE.Vector3();
    pos = new Float64Array(3 * count);
    for (let i = 0; i < count; i++) if (rad[i] > 0) { spheres.centre(i, spheres.getTime(), at); pos.set([at.x, at.y, at.z], 3 * i); }
  }
  const inv = new THREE.Matrix4(), ray = new THREE.Ray(), P = new THREE.Vector3(), L = new THREE.Vector3();
  mesh.updateWorldMatrix(true, false);
  inv.copy(mesh.matrixWorld).invert();
  ray.copy(raycaster.ray).applyMatrix4(inv);
  const s = mesh.matrixWorld.getMaxScaleOnAxis();
  for (let i = 0; i < count; i++) {
    const r = rad[i];
    if (r <= 0) continue;
    L.set(pos[3 * i] - ray.origin.x, pos[3 * i + 1] - ray.origin.y, pos[3 * i + 2] - ray.origin.z);
    const b = L.dot(ray.direction), disc = b * b - (L.lengthSq() - r * r);
    if (disc < 0) continue;
    let t = b - Math.sqrt(disc);
    if (t < 0) t = b + Math.sqrt(disc);
    if (t < 0) continue;
    const dist = t * s;
    if (dist < raycaster.near || dist > raycaster.far) continue;
    P.copy(ray.direction).multiplyScalar(t).add(ray.origin).applyMatrix4(mesh.matrixWorld);
    hits.push({ distance: dist, point: P.clone(), object: mesh, instanceId: i, face: null });
  }
  hits.sort((a, b2) => a.distance - b2.distance);
}
const plain = (mesh, raycaster) => {
  const h = [];
  if (mesh.userData.spheres) plainSpheres(mesh, raycaster, h);
  else if (mesh.isInstancedMesh) threeInstanced.call(mesh, raycaster, h);
  else mesh.raycast(raycaster, h);
  return h;
};
const fast = (mesh, raycaster) => { const h = []; mesh.raycast(raycaster, h); return h; };
const flat = hits => hits.map(h => [h.object.name, h.instanceId ?? -1, h.faceIndex ?? -1, h.distance, h.point.x, h.point.y, h.point.z]);
const same = (mesh, raycaster, what) => { const a = flat(fast(mesh, raycaster)); expect(a, what).toEqual(flat(plain(mesh, raycaster))); return a.length; };

// seeded rays at a ball of radius `R` round `c`: from outside, from inside (also from inside a thing), with near and far limits
function rays(rng, n, c, R, targets) {
  const v = () => new THREE.Vector3(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5);
  return Array.from({ length: n }, (_, k) => {
    const to = targets && k % 2 === 0 ? targets[Math.floor(rng.next() * targets.length)].clone() : v().multiplyScalar(R).add(c);
    const from = k % 7 === 3 && targets ? targets[Math.floor(rng.next() * targets.length)].clone() : v().normalize().multiplyScalar(R * (k % 5 === 4 ? 0.3 : 2)).add(c);
    const d = to.sub(from);
    if (d.lengthSq() === 0) d.set(0, 0, 1);
    const rc = new THREE.Raycaster(from, d.normalize());
    if (k % 4 === 1) rc.near = R * rng.next();
    if (k % 4 === 2) rc.far = R * 3 * rng.next();
    return rc;
  });
}
const box = () => new THREE.Vector3(0, 0, 0);

describe('ray blocks', () => {
  it('visits every block that holds a sphere the ray meets, in order, and no empty one', () => {
    const rng = createRng('blocks'), n = 5 * BLOCK * GROUP + 17;
    const pos = new Float32Array(n * 3), rad = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([rng.next() * 200, rng.next() * 200, rng.next() * 200], i * 3); rad[i] = Math.floor(i / BLOCK) % 3 === 0 ? 0 : 0.2 + rng.next(); }
    const B = createRayBlocks(n); fillRayBlocks(B, n, pos, rad);
    for (const rc of rays(rng, 100, new THREE.Vector3(100, 100, 100), 100)) {
      const seen = new Set(); let last = -1;
      visitRayBlocks(B, n, rc.ray, 0, (a, b) => { expect(a).toBeGreaterThan(last); last = b - 1; for (let i = a; i < b; i++) seen.add(i); });
      for (let i = 0; i < n; i++) if (rad[i] > 0 && rc.ray.intersectsSphere(new THREE.Sphere(new THREE.Vector3().fromArray(pos, i * 3), rad[i]))) expect(seen.has(i), `sphere ${i}`).toBe(true);
      for (let i = 0; i < n; i++) if (seen.has(i)) expect(Math.floor(i / BLOCK) % 3 === 0 && Math.floor(i / BLOCK) * BLOCK === i).toBe(false);
    }
  });
});

describe('sphere impostors: the same hits as the loop over every sphere', () => {
  const N = 4000, R = 20;
  function set(seed) {
    const rng = createRng(seed), positions = new Float32Array(N * 3), radii = new Float32Array(N);
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < N; i++) {
      // a wandering chain, so that neighbours in the list are neighbours in space, with jumps
      if (i % 500 === 0) { x = (rng.next() - 0.5) * R; y = (rng.next() - 0.5) * R; z = (rng.next() - 0.5) * R; }
      x += (rng.next() - 0.5) * 0.8; y += (rng.next() - 0.5) * 0.8; z += (rng.next() - 0.5) * 0.8;
      positions.set([x, y, z], 3 * i); radii[i] = (i > 1000 && i < 1900) || rng.next() < 0.1 ? 0 : 0.05 + 0.5 * rng.next();
    }
    const s = createImpostorSpheres({ count: N, positions, radii, colors: 0xffffff });
    return { s, rng };
  }
  const targetsOf = s => Array.from({ length: 300 }, (_, k) => new THREE.Vector3().fromArray(s.positions, ((k * 13) % N) * 3));
  const check = (s, rng, n = 150) => {
    let hits = 0;
    for (const rc of rays(rng, n, box(), R, targetsOf(s))) hits += same(s.mesh, rc);
    expect(hits).toBeGreaterThan(20);
  };
  it('still, then moved (update, setSphere alone, direct writes), shrunk and hidden', () => {
    const { s, rng } = set('a');
    check(s, rng);
    for (let i = 0; i < N; i += 3) s.setSphere(i, s.positions[3 * i] + 4, s.positions[3 * i + 1] - 3, s.positions[3 * i + 2] + 1, 0.3);
    s.update(); check(s, rng);
    s.setSphere(5, R * 0.9, R * 0.9, R * 0.9, 3); check(s, rng, 60);
    // as the nucleosome runtime does: the arrays and the matrix, then needsUpdate
    const M = s.mesh.instanceMatrix.array;
    for (let i = 1200; i < 1400; i++) { const q = i * 16, x = -R + i * 0.01; s.positions.set([x, 2, -2], 3 * i); s.radii[i] = 0.7; M[q] = M[q + 5] = M[q + 10] = 0.7; M[q + 12] = x; M[q + 13] = 2; M[q + 14] = -2; }
    s.mesh.instanceMatrix.needsUpdate = true; check(s, rng);
    for (let i = 0; i < N; i += 2) s.radii[i] = 0;   // only hidden: no word needed
    check(s, rng);
    s.radii.fill(0); s.update();
    for (const rc of rays(rng, 30, box(), R)) expect(fast(s.mesh, rc)).toEqual([]);
  });
  it('named parts (addUpdateRange) with needsUpdate, mixed with whole changes and with many parts, overlapping', () => {
    const { s, rng } = set('c'), M = s.mesh.instanceMatrix.array;
    check(s, rng, 40);
    // as the nucleosome runtime's `put` and `range`
    const write = (first, n, at, name) => {
      for (let i = first; i < first + n; i++) { const q = i * 16, x = at + (i - first) * 0.02; s.positions.set([x, at, -at], 3 * i); s.radii[i] = 0.6; M[q] = M[q + 5] = M[q + 10] = 0.6; M[q + 12] = x; M[q + 13] = at; M[q + 14] = -at; }
      if (name) s.mesh.instanceMatrix.addUpdateRange(first * 16, n * 16);
      s.mesh.instanceMatrix.needsUpdate = true;
    };
    for (const [first, n, at] of [[10, 5, 9], [1203, 90, -9], [3990, 10, 6]]) write(first, n, at, true);
    check(s, rng);
    write(2000, 100, -7, true); write(100, 300, 7, false); write(3000, 1, 11, true); check(s, rng);
    for (let k = 0; k < 1500; k++) write((k * 7) % N, 1, 5 + (k % 9) * 0.3, true);
    write(640, 64, -13, true); write(660, 64, 13, true); write(N - 3, 3, 4, true);
    check(s, rng);
    s.mesh.instanceMatrix.clearUpdateRanges(); write(500, 40, -11, true); check(s, rng);
  });
  it('the mesh moved, turned and scaled (also by different amounts per axis)', () => {
    const { s, rng } = set('b');
    s.mesh.position.set(3, -2, 1); s.mesh.rotation.set(0.4, 1.1, -0.3); s.mesh.scale.setScalar(1.7); s.mesh.updateMatrixWorld(true);
    check(s, rng);
    s.mesh.scale.set(2, 0.5, 1); s.mesh.updateMatrixWorld(true);
    check(s, rng);
  });
});

describe('InstancedMesh: the same hits as three.js', () => {
  const N = 1500, R = 30;
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3();
  function place(mesh, i, rng) {
    P.set((rng.next() - 0.5) * R, (rng.next() - 0.5) * R, (rng.next() - 0.5) * R);
    Q.setFromEuler(E.set(rng.next() * 6, rng.next() * 6, rng.next() * 6));
    const s = rng.next() < 0.1 ? 0 : 0.2 + rng.next();
    S.set(s, s * (i % 3 === 0 ? 3 : 1), s);
    mesh.setMatrixAt(i, M.compose(P, Q, S));
    return P.clone();
  }
  const geometries = {
    'few triangles (the plain loop)': () => new THREE.BoxGeometry(1, 1.4, 0.8),
    'many triangles (the tree)': () => new THREE.SphereGeometry(0.6, 24, 18),
    'a geometry with its own smaller sphere': () => { const g = new THREE.TorusKnotGeometry(0.5, 0.15, 64, 8); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.3, 0, 0), 0.25); return g; },
  };
  function make(geo, seed) {
    const rng = createRng(seed), mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
    const at = Array.from({ length: N }, (_, i) => place(mesh, i, rng));
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 3);
    mesh.instanceMatrix.needsUpdate = true;
    return { mesh, rng, at };
  }
  const check = ({ mesh, rng, at }, n = 120, min = 20) => {
    mesh.updateMatrixWorld(true);
    let hits = 0;
    const world = at.map(p => p.clone().applyMatrix4(mesh.matrixWorld));
    for (const rc of rays(rng, n, mesh.position.clone(), R, world)) hits += same(mesh, rc);
    expect(hits).toBeGreaterThanOrEqual(min);
  };
  for (const [name, geo] of Object.entries(geometries)) {
    it(`${name}: still, moved, count changed, the mesh moved, turned and scaled`, () => {
      const t = make(geo(), name), { mesh, rng, at } = t;
      const min = name.includes('smaller') ? 1 : 20;
      check(t, 120, min);
      for (let i = 0; i < N; i += 4) at[i] = place(mesh, i, rng);
      mesh.instanceMatrix.needsUpdate = true; check(t, 120, min);
      mesh.count = 400; check(t, 80, min);
      mesh.count = N; check(t, 80, min);
      mesh.position.set(5, -3, 2); mesh.rotation.set(0.2, 0.9, 0.4); mesh.scale.setScalar(0.6); check(t, 120, min);
      mesh.scale.set(1.5, 0.4, 1); check(t, 120, min);
      // a sheared world matrix (a turned child of a stretched parent): the plain loop answers
      const parent = new THREE.Group(); parent.scale.set(2, 1, 1); parent.add(mesh); parent.updateMatrixWorld(true);
      check(t, 60, min);
    });
  }
  it('the geometry moved (and its sphere made again), replaced, and a mesh without a sphere of its own', () => {
    const t = make(new THREE.BoxGeometry(1, 1, 1), 'geo');
    check(t);
    t.mesh.geometry.translate(3, 0, 0); t.mesh.geometry.computeBoundingSphere(); t.mesh.geometry.attributes.position.needsUpdate = true; check(t);
    t.mesh.geometry = new THREE.SphereGeometry(2, 20, 14); check(t);
    t.mesh.boundingSphere = null; check(t);
  });
  it('the ray starts inside a copy, near and far cut it', () => {
    const t = make(new THREE.BoxGeometry(2, 2, 2), 'inside'), { mesh, rng } = t;
    let hits = 0;
    for (let k = 0; k < 100; k++) {
      mesh.getMatrixAt(k, M); P.setFromMatrixPosition(M);
      const rc = new THREE.Raycaster(P.clone(), new THREE.Vector3(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5).normalize(), k % 3 === 0 ? 0.3 : 0, k % 3 === 1 ? 2 : Infinity);
      hits += same(mesh, rc);
    }
    expect(hits).toBeGreaterThan(20);
  });
  it('InstancedLod gets the new test, which asks only for the copies near the ray, with their true ids', () => {
    const lo = new THREE.BoxGeometry(1, 1, 1), hi = new THREE.SphereGeometry(0.5, 12, 8);
    lo.computeBoundingSphere(); hi.computeBoundingSphere();
    const set = new InstSet(lo, new THREE.MeshBasicMaterial(), N, 10000);
    for (let i = 0; i < N; i++) set.set(i, i * 3, 0, 0, 1);
    set.flush();
    const il = new InstancedLod(set, { lo, hi }, 0.3);
    il.apply(Uint8Array.from({ length: N }, (_, i) => (i % 3 === 0 ? 1 : 0)));
    let asked = 0;
    for (const m of [il.near, il.far]) { const get = m.getMatrixAt; m.getMatrixAt = (i, out) => { asked++; return get(i, out); }; }
    for (const i of [0, 1, 299, 1200, N - 1]) {
      const rc = new THREE.Raycaster(new THREE.Vector3(i * 3, 0, 10), new THREE.Vector3(0, 0, -1));
      const hits = rc.intersectObjects([il.near, il.far], false);
      expect([...new Set(hits.map(h => h.instanceId))]).toEqual([i]);
    }
    expect(asked).toBeLessThan(5 * 4);
    // still right after an apply moved copies between the two meshes (their slots change)
    il.apply(Uint8Array.from({ length: N }, (_, i) => (i % 2)));
    const rc = new THREE.Raycaster(new THREE.Vector3(1199 * 3, 0, 10), new THREE.Vector3(0, 0, -1));
    expect(rc.intersectObjects([il.near, il.far], false)[0].instanceId).toBe(1199);
  });
});

describe('made ahead of the first ray (step perf-13)', () => {
  const rc = (x, y) => new THREE.Raycaster(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
  const aim = () => [rc(0, 0), rc(0.3, -0.4), rc(-0.7, 0.2), rc(0.1, 0.9), rc(5, 5)];
  const hits = m => aim().map(r => flat(fast(m, r)));
  it('a mesh: the tree is there, a second call has nothing to do, and the hits are the same, also after its vertices move', () => {
    const make = () => new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ahead = make(), byRay = make();
    expect(prepareRaycast(ahead)).toBe(true);
    expect(ahead.geometry.boundsTree).toBeDefined();
    expect(prepareRaycast(ahead)).toBe(false);
    expect(hits(ahead)).toEqual(hits(byRay));
    for (const m of [ahead, byRay]) { m.geometry.scale(1.3, 0.8, 1); m.geometry.computeBoundingSphere(); m.geometry.attributes.position.needsUpdate = true; }
    expect(hits(ahead)).toEqual(hits(byRay));
  });
  it('copies: the geometry\'s tree and the blocks, and the same hits', () => {
    const geo = new THREE.SphereGeometry(0.1, 16, 12), make = () => {
      const m = new THREE.InstancedMesh(geo.clone(), new THREE.MeshBasicMaterial(), 100), M = new THREE.Matrix4();
      for (let i = 0; i < 100; i++) m.setMatrixAt(i, M.makeTranslation((i % 10) * 0.2 - 1, Math.floor(i / 10) * 0.2 - 1, 0));
      return m;
    };
    const ahead = make(), byRay = make();
    expect(prepareRaycast(ahead)).toBe(true);
    expect(ahead.geometry.boundsTree).toBeDefined();
    expect(prepareRaycast(ahead)).toBe(false);
    expect(hits(ahead)).toEqual(hits(byRay));
    expect(hits(ahead).flat().length).toBeGreaterThan(0);
  });
  it('leaves to the ray what is not ready to be read: a small mesh, a test of its own, a draw range, an index that is rewritten', () => {
    const mat = new THREE.MeshBasicMaterial();
    expect(prepareRaycast(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat))).toBe(false);
    expect(prepareRaycast(new THREE.Sprite())).toBe(false);
    const own = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat); own.raycast = () => {};
    const range = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat); range.geometry.setDrawRange(0, 30);
    const rewritten = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat); rewritten.geometry.index.setUsage(THREE.DynamicDrawUsage);
    for (const m of [own, range, rewritten]) { expect(prepareRaycast(m)).toBe(false); expect(m.geometry.boundsTree).toBeUndefined(); }
  });
});

describe('the real scenes, trees made ahead: the same hits as three.js alone', () => {
  beforeAll(async () => { await loadLevelsForNode(); }, 600000);
  for (const p of registry.all()) {
    it(`${p.id}: every mesh readied right after its build, then moved and seen; 60 seeded rays`, async () => {
      const built = p.build({ THREE, rng: createRng(p.id), kit, layer: null });
      const meshes = [];
      for (const part of built.parts) for (const o of part.objects) o.traverse(m => { if (m.isMesh) meshes.push(m); });
      let made = 0;
      for (const m of meshes) if (prepareRaycast(m)) made++;
      const cam = new THREE.PerspectiveCamera(35, 0.45, 0.1, 1e6);
      cam.position.set(...p.camera.pos); cam.lookAt(new THREE.Vector3(...p.camera.target)); cam.updateMatrixWorld();
      built.update(1.3); built.view?.(cam);
      built.root.updateMatrixWorld(true);
      await built.info?.near?.ready;
      const target = new THREE.Vector3(...p.camera.target), R = cam.position.distanceTo(target);
      // a mesh with a test of its own answers the same either way: only the ones the trees answer for are compared
      const read = meshes.filter(m => !Object.hasOwn(m, 'raycast'));
      const rng = createRng(`ahead-${p.id}`), targets = [];   // points of those meshes to aim at, so that thin things are hit too
      for (const m of read) for (let k = 0; k < 6; k++) {
        const at = new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position, Math.floor(rng.next() * m.geometry.attributes.position.count));
        if (m.isInstancedMesh) { if (!m.count) continue; const M = new THREE.Matrix4(); M.fromArray(m.instanceMatrix.array, Math.floor(rng.next() * m.count) * 16); at.applyMatrix4(M); }
        targets.push(at.applyMatrix4(m.matrixWorld));
      }
      const list = rays(rng, 55, target, R, targets.length ? targets : undefined);
      for (const [x, y] of [[0, 0], [-0.15, 0], [0.15, 0], [0, -0.3], [0, 0.3]]) { const c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2(x, y), cam); list.push(c); }
      const key = h => [read.indexOf(h.object), h.instanceId ?? -1, h.faceIndex ?? -1, +h.distance.toPrecision(9)];
      const sorted = hits => hits.map(key).sort((a, b) => a[3] - b[3] || a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      let found = 0;
      for (const c of list) {
        const ahead = sorted(c.intersectObjects(read, false));
        const fastProto = THREE.Mesh.prototype.raycast;
        THREE.Mesh.prototype.raycast = threeMesh;   // three.js alone: every triangle
        const plainHits = [];
        try { for (const m of read) (m.isInstancedMesh ? threeInstanced : threeMesh).call(m, c, plainHits); }
        finally { THREE.Mesh.prototype.raycast = fastProto; }
        expect(ahead).toEqual(sorted(plainHits));
        found += ahead.length;
      }
      if (read.length) expect(found).toBeGreaterThan(0);
      if (p.id === 'brain' || p.id === 'neuronCell') expect(made).toBeGreaterThan(5);
      built.dispose?.();
    }, 600000);
  }
});

describe('the real scenes: the same hits', () => {
  beforeAll(async () => { await loadLevelsForNode(); }, 600000);
  for (const id of ['nucleosome', 'neuronCell']) {
    it(`${id}: 200 seeded rays over all pickables`, async () => {
      const p = registry.get(id), built = p.build({ THREE, rng: createRng(id), kit, layer: null });
      const cam = new THREE.PerspectiveCamera(35, 0.45, 0.1, 1e6);
      cam.position.set(...p.camera.pos); cam.lookAt(new THREE.Vector3(...p.camera.target)); cam.updateMatrixWorld();
      built.update(0); built.view?.(cam);
      built.root.updateMatrixWorld(true);
      const meshes = [];
      for (const part of built.parts) for (const o of part.objects) o.traverse(m => { if (m.isMesh) { meshes.push(m); if (!m.name) m.name = `mesh${meshes.length}`; } });
      const target = new THREE.Vector3(...p.camera.target), R = cam.position.distanceTo(target), rng = createRng(`rays-${id}`);
      const reference = rc => { const h = []; for (const m of meshes) for (const x of plain(m, rc)) h.push(x); return h.sort((a, b) => a.distance - b.distance); };
      // places of copies and spheres, to aim at
      const targets = [];
      for (const m of meshes.filter(x => x.isInstancedMesh)) {
        for (let k = 0; k < 6; k++) {
          const i = Math.floor(rng.next() * m.count), a = m.instanceMatrix.array;
          if (m.count) targets.push(new THREE.Vector3(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]).applyMatrix4(m.matrixWorld));
        }
      }
      const list = rays(rng, 200, target, R, targets);
      for (const [x, y] of [[0, 0], [-0.15, 0], [0.15, 0], [0, -0.3], [0, 0.3]]) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x, y), cam); list.push(rc); }
      let hits = 0;
      for (const rc of list) { const a = flat(rc.intersectObjects(meshes, false)); expect(a).toEqual(flat(reference(rc))); hits += a.length; }
      expect(meshes.some(m => m.isInstancedMesh && m.count > 1000)).toBe(true);
      expect(hits).toBeGreaterThan(100);
      // the scene moves (tails, carriers) and the camera goes round it, which changes what is drawn in full (the nucleosome's atom slots):
      // still the same, after each change
      await built.info?.near?.ready;
      for (const [k, t] of [[1, 3.7], [2, 5.1], [3, 9.4]]) {
        cam.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 2).multiplyScalar(k === 2 ? 0.6 : 1); cam.lookAt(target); cam.updateMatrixWorld();
        built.update(t); built.view?.(cam); built.root.updateMatrixWorld(true);
        for (const rc of list.slice(-25)) expect(flat(rc.intersectObjects(meshes, false))).toEqual(flat(reference(rc)));
        const at = cam.position.clone(), rc = new THREE.Raycaster(at, target.clone().sub(at).normalize());
        expect(flat(rc.intersectObjects(meshes, false))).toEqual(flat(reference(rc)));
      }
    }, 600000);
  }
});

/* global Buffer */
// the nodes and the triangle order of a geometry's tree, as bytes
const treeBytes = tree => { const d = MeshBVH.serialize(tree, { cloneBuffers: false }); return { roots: d.roots, bytes: [...d.roots.map(r => Buffer.from(r)), Buffer.from(d.indirectBuffer.buffer)] }; };

describe('trees made off the page (step perf-14)', () => {
  // the tree worker, in this thread: the message is copied both ways, as a real worker's is
  let silent = false;
  const answered = [], asked = [];
  class FakeWorker {
    postMessage(message, transfer) {
      const copy = structuredClone(message);
      asked.push({ message: copy, transfer });
      if (silent) return;
      answered.push(new Promise(done => setTimeout(() => { handle(copy, data => this.onmessage({ data: structuredClone(data) })); done(); }, 0)));
    }
    terminate() {}
  }
  const meshMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const load = async id => {
    releaseLevel(id); await loadLevel(id); await Promise.all(answered.splice(0));
    return registry.get(id).build({ THREE, rng: createRng(id), kit, layer: null });
  };
  const bigGeometries = built => {
    const out = new Set();
    for (const part of built.parts) for (const o of part.objects) o.traverse(m => {
      const g = m.isMesh && m.geometry;
      if (g && g.attributes.position && (g.index ? g.index.count : g.attributes.position.count) / 3 >= MIN_TRIS) out.add(g);
    });
    return [...out];
  };
  const local = (g, rng, n) => { g.computeBoundingSphere(); const s = g.boundingSphere, at = g.attributes.position;
    return rays(rng, n, s.center, s.radius, Array.from({ length: 30 }, () => new THREE.Vector3().fromBufferAttribute(at, Math.floor(rng.next() * at.count)))); };
  const cast = (g, list) => { const m = new THREE.Mesh(g, meshMat); m.updateMatrixWorld(true); return list.flatMap(rc => flat(fast(m, rc))); };

  beforeAll(async () => { await loadLevelsForNode(); vi.stubGlobal('Worker', FakeWorker); }, 600000);
  afterAll(() => vi.unstubAllGlobals());

  for (const id of ['brain', 'neuronCell']) {
    it(`${id}: the worker's tree is the page's, byte for byte; rays through it give the same faces and distances; every build shares it`, async () => {
      const built = await load(id), again = registry.get(id).build({ THREE, rng: createRng(id), kit, layer: null });
      const list = bigGeometries(built), other = bigGeometries(again);
      expect(list.length).toBeGreaterThan(5);
      const rng = createRng(`shared-${id}`);
      let hits = 0, taken = 0;
      for (const [k, g] of list.entries()) {
        const page = g.clone();   // no slot: its tree is made here
        const r = local(g, rng, 12);
        const a = cast(g, r), b = cast(page, r);
        expect(a).toEqual(b);
        hits += a.length;
        if (!g.boundsTree) continue;   // (no ray met its sphere)
        const got = treeBytes(g.boundsTree), own = treeBytes(page.boundsTree);
        expect(got.bytes.length).toBe(own.bytes.length);
        got.bytes.forEach((x, i) => expect(x.equals(own.bytes[i])).toBe(true));
        cast(other[k], r);
        expect(treeBytes(other[k].boundsTree).roots).toBe(got.roots);   // the same nodes, not a second copy
        taken++;
      }
      expect(hits).toBeGreaterThan(100);
      expect(taken).toBeGreaterThan(5);
      // the message took copies of the arrays, never the page's own (no transfer list)
      expect(asked.at(-1).transfer).toBeUndefined();
      expect(asked.at(-1).message.meshes.length).toBeGreaterThan(5);
      built.dispose?.(); again.dispose?.();
    }, 600000);
  }

  it('a tree that never comes: a caller that waits is told, nothing is made ahead, and a ray still gives every hit', async () => {
    silent = true;
    const built = await load('brain');
    silent = false;
    const g = bigGeometries(built)[0], m = new THREE.Mesh(g, meshMat);
    m.updateMatrixWorld(true);
    expect(prepareRaycast(m)).toBe(false);
    expect(g.boundsTree).toBeUndefined();
    const r = local(g, createRng('never'), 20);
    // the camera's probe (engine/freecam.js)
    let told = 0, found = 0;
    for (const rc of r) { rc.deferTrees = true; rc.deferred = false; found += fast(m, rc).length; told += rc.deferred ? 1 : 0; rc.deferTrees = false; }
    expect(found).toBe(0);
    expect(told).toBeGreaterThan(5);
    expect(g.boundsTree).toBeUndefined();
    // a click or a label: the tree is made on the spot
    const a = cast(g, r), plainHits = [];
    for (const rc of r) { const h = []; const p = THREE.Mesh.prototype.raycast; THREE.Mesh.prototype.raycast = threeMesh; try { threeMesh.call(m, rc, h); } finally { THREE.Mesh.prototype.raycast = p; } plainHits.push(...flat(h)); }
    const key = x => x.map(v => (typeof v === 'number' ? +v.toPrecision(9) : v)).join(' ');
    expect(a.map(key).sort()).toEqual(plainHits.map(key).sort());
    expect(a.length).toBeGreaterThan(5);
    // now it is the slot's: the probe is answered
    const rc = r.find(x => fast(m, x).length);
    rc.deferTrees = true; rc.deferred = false;
    expect(fast(m, rc).length).toBeGreaterThan(0);
    expect(rc.deferred).toBe(false);
    built.dispose?.();
  }, 600000);

  describe('one slot, two geometries', () => {
    const make = () => {
      const src = new THREE.SphereGeometry(1, 24, 18), position = src.attributes.position.array, index = src.index.array;
      const slot = { position, index, coming: false, tree: makeTree(position, index) };
      const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); shareTree(g, slot); return g; };
      return { slot, geo };
    };
    const aim = () => [0, 0.3, -0.6].map(x => new THREE.Raycaster(new THREE.Vector3(x, 0.1, 5), new THREE.Vector3(0, 0, -1)));

    it('a geometry whose vertices move refits a copy; the slot and the other geometry keep theirs', () => {
      const { slot, geo } = make(), a = geo(), b = geo(), before = slot.tree.roots.map(r => Buffer.from(r.slice(0)));
      cast(a, aim()); cast(b, aim());
      expect(treeBytes(a.boundsTree).roots).toBe(slot.tree.roots);
      a.scale(1.3, 0.8, 1); a.computeBoundingSphere();   // writes the vertices and marks them
      const m = cast(a, aim()), own = a.clone(); own.computeBoundingSphere();
      expect(m).toEqual(cast(own, aim()));
      expect(treeBytes(a.boundsTree).roots).not.toBe(slot.tree.roots);
      expect(treeBytes(b.boundsTree).roots).toBe(slot.tree.roots);
      slot.tree.roots.forEach((r, i) => expect(Buffer.from(r).equals(before[i])).toBe(true));
    });

    it('a geometry that is not the mesh any more (moved, or drawn in part) gets a tree of its own', () => {
      const { slot, geo } = make(), moved = geo(), part = geo();
      moved.setAttribute('position', moved.attributes.position.clone());
      part.setDrawRange(0, 300);
      for (const g of [moved, part]) { cast(g, aim()); expect(treeBytes(g.boundsTree).roots).not.toBe(slot.tree.roots); }
    });
  });
});
